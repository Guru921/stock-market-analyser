"""
Broker import endpoints.

V1: Zerodha Tradebook CSV only.
- POST /api/import/zerodha/preview   (multipart file)  → parsed rows + warnings
- POST /api/import/zerodha/commit    (multipart file)  → idempotent insert via trade_id

The two-step flow lets the UI show what will happen *before* it touches the DB.
"""
from flask import Blueprint, jsonify, request
from database import get_connection
from app_services.zerodha_import import parse_zerodha_tradebook, ImportError_


imports_bp = Blueprint("imports", __name__)


def _read_uploaded_csv():
    if "file" not in request.files:
        return None, (jsonify({"error": "No file uploaded (field name must be 'file')."}), 400)
    f = request.files["file"]
    if not f.filename:
        return None, (jsonify({"error": "Empty filename."}), 400)
    data = f.read()
    if not data:
        return None, (jsonify({"error": "File is empty."}), 400)
    if len(data) > 10 * 1024 * 1024:  # 10MB ceiling for a CSV is generous
        return None, (jsonify({"error": "File too large (>10MB)."}), 413)
    return data, None


@imports_bp.post("/api/import/zerodha/preview")
def zerodha_preview():
    data, err = _read_uploaded_csv()
    if err:
        return err
    try:
        parsed, warnings = parse_zerodha_tradebook(data)
    except ImportError_ as e:
        return jsonify({"error": str(e)}), 400

    # Identify which rows would be skipped as duplicates (trade_id already in DB)
    conn = get_connection()
    try:
        existing_ids = {
            r["trade_id"]
            for r in conn.execute(
                "SELECT trade_id FROM transactions WHERE trade_id IS NOT NULL"
            ).fetchall()
        }
    finally:
        conn.close()

    new_rows = []
    duplicate_rows = []
    for row in parsed:
        if row["trade_id"] and row["trade_id"] in existing_ids:
            duplicate_rows.append(row)
        else:
            new_rows.append(row)

    by_ticker = {}
    for r in new_rows:
        # Cross-exchange merged: demat is fungible across NSE/BSE.
        key = r["ticker"]
        by_ticker.setdefault(key, {"buy_qty": 0, "buy_value": 0, "sell_qty": 0, "exchanges": set()})
        by_ticker[key]["exchanges"].add(r["exchange"])
        if r["type"] == "BUY":
            by_ticker[key]["buy_qty"] += r["quantity"]
            by_ticker[key]["buy_value"] += r["quantity"] * r["price"]
        else:
            by_ticker[key]["sell_qty"] += r["quantity"]
    summary = [
        {
            "ticker": ticker,
            "exchange": "+".join(sorted(v["exchanges"])),  # e.g. "BSE+NSE"
            "buy_qty": v["buy_qty"],
            "sell_qty": v["sell_qty"],
            "net_qty": v["buy_qty"] - v["sell_qty"],
            "avg_buy_price": (v["buy_value"] / v["buy_qty"]) if v["buy_qty"] > 0 else 0,
        }
        for ticker, v in sorted(by_ticker.items())
    ]

    return jsonify({
        "broker": "Zerodha",
        "rows": new_rows,                    # what will be inserted
        "duplicates": len(duplicate_rows),   # trade_ids already imported
        "warnings": warnings,                # rows skipped during parse
        "summary": summary,                  # per-ticker rollup of new rows
        "totals": {
            "new": len(new_rows),
            "duplicates": len(duplicate_rows),
            "skipped": len(warnings),
        },
    })


@imports_bp.post("/api/import/zerodha/commit")
def zerodha_commit():
    data, err = _read_uploaded_csv()
    if err:
        return err
    try:
        parsed, warnings = parse_zerodha_tradebook(data)
    except ImportError_ as e:
        return jsonify({"error": str(e)}), 400

    if not parsed:
        return jsonify({
            "imported": 0,
            "duplicates": 0,
            "skipped": len(warnings),
            "warnings": warnings,
            "tickers_touched": [],
            "holdings_rebuilt": [],
            "message": "No valid trades found in file.",
        }), 200

    conn = get_connection()
    imported = 0
    duplicates = 0
    tickers_touched: set = set()  # ticker symbols only — demat is fungible across NSE/BSE

    try:
        for r in parsed:
            total_cost = r["quantity"] * r["price"] + r["brokerage"] + r["stt"] + r["other_charges"]
            try:
                conn.execute(
                    """INSERT INTO transactions
                       (ticker, exchange, type, quantity, price, brokerage, stt,
                        other_charges, total_cost, date, notes, broker, trade_id)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (
                        r["ticker"], r["exchange"], r["type"], r["quantity"], r["price"],
                        r["brokerage"], r["stt"], r["other_charges"], total_cost,
                        r["date"], r["notes"], r["broker"], r["trade_id"],
                    ),
                )
                imported += 1
                tickers_touched.add(r["ticker"])
            except Exception:
                # Unique-index violation on trade_id → already imported.
                duplicates += 1

        # Rebuild holdings keyed by TICKER ONLY (cross-exchange merged).
        # An Indian demat account is fungible across NSE/BSE — shares bought on NSE
        # can be sold on BSE and vice-versa. Keying by (ticker, exchange) splits the
        # position artificially and makes cross-exchange SELLs appear to "do nothing".
        holdings_rebuilt = []
        for ticker in tickers_touched:
            buys = conn.execute(
                "SELECT COALESCE(SUM(quantity),0) qty, COALESCE(SUM(quantity*price),0) cost "
                "FROM transactions WHERE ticker=? AND type='BUY'",
                (ticker,),
            ).fetchone()
            sells = conn.execute(
                "SELECT COALESCE(SUM(quantity),0) qty FROM transactions WHERE ticker=? AND type='SELL'",
                (ticker,),
            ).fetchone()
            buy_qty = float(buys["qty"] or 0)
            buy_cost = float(buys["cost"] or 0)
            sell_qty = float(sells["qty"] or 0)

            # Pick canonical exchange = exchange of the most recent transaction.
            ex_row = conn.execute(
                "SELECT exchange FROM transactions WHERE ticker=? "
                "ORDER BY date DESC, id DESC LIMIT 1",
                (ticker,),
            ).fetchone()
            canonical_exchange = (ex_row["exchange"] if ex_row else "NSE") or "NSE"

            # Existing holding(s) for this ticker — there may be one per exchange
            # from the legacy (ticker, exchange) keying. Collapse them.
            existing_rows = conn.execute(
                "SELECT id, quantity, avg_buy_price, exchange FROM holdings WHERE ticker=?",
                (ticker,),
            ).fetchall()

            warning_note = None
            if buy_qty > 0:
                net_qty = buy_qty - sell_qty
                avg_price = buy_cost / buy_qty
                if net_qty < 0:
                    # More sold than bought across full transaction history.
                    # Likely the original buys are pre-export and not in the DB.
                    warning_note = (
                        f"{ticker}: SELLs exceed BUYs by {abs(net_qty):.0f} share(s). "
                        "Original purchase(s) are likely older than the imported tradebook. "
                        "Add the missing BUY transaction(s) so LTCG/STCG can be calculated."
                    )
            elif existing_rows:
                # No BUY transactions for this ticker, but a manually-entered holding
                # exists. Preserve its avg_buy_price; subtract imported sells from qty.
                existing_qty = sum(float(r["quantity"] or 0) for r in existing_rows)
                # Weighted avg if multiple legacy rows exist
                total_cost = sum(
                    float(r["quantity"] or 0) * float(r["avg_buy_price"] or 0)
                    for r in existing_rows
                )
                avg_price = (total_cost / existing_qty) if existing_qty > 0 else 0
                net_qty = existing_qty - sell_qty
                if net_qty < 0:
                    warning_note = (
                        f"{ticker}: SELL quantity exceeds your manual holding. "
                        "Add the original BUY transaction(s) before importing more sells."
                    )
            else:
                # No BUYs in transactions and no existing holding — orphan SELLs.
                net_qty = -sell_qty
                avg_price = 0
                warning_note = (
                    f"{ticker}: imported {sell_qty:.0f} SELL share(s) with no matching BUY. "
                    "Original purchase is missing — add it manually for accurate P&L and tax."
                )

            # Collapse to a single holdings row per ticker.
            keep_id = existing_rows[0]["id"] if existing_rows else None
            if len(existing_rows) > 1:
                for extra in existing_rows[1:]:
                    conn.execute("DELETE FROM holdings WHERE id=?", (extra["id"],))

            if net_qty == 0:
                # Position fully closed — remove the holdings row entirely.
                if keep_id is not None:
                    conn.execute("DELETE FROM holdings WHERE id=?", (keep_id,))
            elif keep_id is not None:
                conn.execute(
                    "UPDATE holdings SET quantity=?, avg_buy_price=?, exchange=?, "
                    "broker=COALESCE(NULLIF(broker,''),'Zerodha'), updated_at=datetime('now') "
                    "WHERE id=?",
                    (net_qty, avg_price, canonical_exchange, keep_id),
                )
            else:
                conn.execute(
                    "INSERT INTO holdings (ticker, exchange, broker, quantity, avg_buy_price) "
                    "VALUES (?,?,?,?,?)",
                    (ticker, canonical_exchange, "Zerodha", net_qty, avg_price),
                )

            holdings_rebuilt.append({
                "ticker": ticker,
                "exchange": canonical_exchange,
                "buy_qty": buy_qty,
                "sell_qty": sell_qty,
                "net_qty": net_qty,
                "avg_buy_price": avg_price,
                "warning": warning_note,
            })

        conn.commit()
    finally:
        conn.close()

    orphan_warnings = [h["warning"] for h in holdings_rebuilt if h["warning"]]

    return jsonify({
        "imported": imported,
        "duplicates": duplicates,
        "skipped": len(warnings),
        "warnings": warnings,
        "orphan_warnings": orphan_warnings,
        "tickers_touched": sorted(tickers_touched),
        "holdings_rebuilt": holdings_rebuilt,
        "message": (
            f"Imported {imported} trade(s) across {len(tickers_touched)} ticker(s)."
            + (f" {len(orphan_warnings)} ticker(s) need attention — see warnings."
               if orphan_warnings else "")
        ),
    })
