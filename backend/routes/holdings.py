from flask import Blueprint, jsonify, request
from database import get_connection
from app_services.pnl import compute_pnl, portfolio_allocation
from app_services.tax import tax_type, estimate_tax

holdings_bp = Blueprint("holdings", __name__)


def _get_cached_prices(conn, tickers):
    prices = {}
    if not tickers:
        return prices
    placeholders = ",".join("?" * len(tickers))
    rows = conn.execute(
        f"SELECT ticker, current_price, prev_close, change_pct FROM price_cache WHERE ticker IN ({placeholders})",
        tickers,
    ).fetchall()
    for row in rows:
        prices[row["ticker"]] = dict(row)
    return prices


@holdings_bp.get("/api/holdings")
def list_holdings():
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM holdings WHERE quantity > 0 ORDER BY ticker"
    ).fetchall()
    holdings = [dict(r) for r in rows]
    tickers = [h["ticker"] for h in holdings]
    prices = _get_cached_prices(conn, tickers)
    dividend_income = conn.execute(
        "SELECT COALESCE(SUM(quantity * price), 0) AS total FROM transactions WHERE type='DIVIDEND'"
    ).fetchone()["total"]
    conn.close()

    summary = compute_pnl(holdings, prices)
    allocation = portfolio_allocation(holdings, prices)

    # Attach tax info to each holding
    for h in summary["holdings"]:
        # Get earliest buy date from transactions
        conn2 = get_connection()
        row = conn2.execute(
            "SELECT MIN(date) as first_date FROM transactions WHERE ticker=? AND type='BUY'",
            (h["ticker"],),
        ).fetchone()
        conn2.close()
        first_date = row["first_date"] if row and row["first_date"] else None
        h["first_buy_date"] = first_date
        if first_date and h["unrealised_pnl"] > 0:
            h["tax"] = estimate_tax(h["unrealised_pnl"], first_date)
        else:
            h["tax"] = {"tax_type": tax_type(first_date) if first_date else "STCG", "taxable_amount": 0, "estimated_tax": 0}

    sector_values = {}
    for h in summary["holdings"]:
        sector = h.get("sector") or "Unclassified"
        sector_values[sector] = sector_values.get(sector, 0) + h["current_value"]
    sector_total = sum(sector_values.values())
    sector_allocation = [
        {"sector": sector, "value": round(value, 2),
         "pct": round(value / sector_total * 100, 2) if sector_total else 0}
        for sector, value in sorted(sector_values.items(), key=lambda item: item[1], reverse=True)
    ]
    return jsonify({**summary, "allocation": allocation, "sector_allocation": sector_allocation,
                    "dividend_income": round(float(dividend_income or 0), 2)})


@holdings_bp.post("/api/holdings/transaction")
def add_transaction():
    data = request.get_json(force=True)
    required = ("ticker", "type", "quantity", "price", "date")
    for field in required:
        if field not in data:
            return jsonify({"error": f"Missing field: {field}"}), 400

    ticker = data["ticker"].strip().upper()
    exchange = data.get("exchange", "NSE").upper()
    t_type = data["type"].upper()
    qty = float(data["quantity"])
    price = float(data["price"])
    brokerage = float(data.get("brokerage", 0))
    stt = float(data.get("stt", 0))
    other_charges = float(data.get("other_charges", 0))
    total_cost = (qty * price) + brokerage + stt + other_charges
    t_date = data["date"]
    notes = data.get("notes", "")
    broker = data.get("broker", "")
    asset_type = data.get("asset_type", "STOCK").upper()
    sector = data.get("sector", "Unclassified").strip() or "Unclassified"

    if t_type not in ("BUY", "SELL", "DIVIDEND"):
        return jsonify({"error": "type must be BUY, SELL or DIVIDEND"}), 400
    if asset_type not in ("STOCK", "ETF", "MUTUAL_FUND"):
        return jsonify({"error": "asset_type must be STOCK, ETF or MUTUAL_FUND"}), 400

    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO transactions
               (ticker, exchange, type, quantity, price, brokerage, stt, other_charges, total_cost, date, notes)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (ticker, exchange, t_type, qty, price, brokerage, stt, other_charges, total_cost, t_date, notes),
        )

        if t_type == "DIVIDEND":
            conn.commit()
            return jsonify({"status": "ok", "ticker": ticker,
                            "dividend_income": round(qty * price, 2)}), 201

        # Recalculate holding
        buys = conn.execute(
            "SELECT SUM(quantity) as qty, SUM(quantity*price) as cost FROM transactions WHERE ticker=? AND exchange=? AND type='BUY'",
            (ticker, exchange),
        ).fetchone()
        sells = conn.execute(
            "SELECT SUM(quantity) as qty FROM transactions WHERE ticker=? AND exchange=? AND type='SELL'",
            (ticker, exchange),
        ).fetchone()

        buy_qty = float(buys["qty"] or 0)
        buy_cost = float(buys["cost"] or 0)
        sell_qty = float(sells["qty"] or 0)
        net_qty = buy_qty - sell_qty
        avg_price = (buy_cost / buy_qty) if buy_qty > 0 else 0

        existing = conn.execute(
            "SELECT id FROM holdings WHERE ticker=? AND exchange=?", (ticker, exchange)
        ).fetchone()

        if existing:
            conn.execute(
                "UPDATE holdings SET quantity=?, avg_buy_price=?, broker=?, notes=?, asset_type=?, sector=?, updated_at=datetime('now') WHERE id=?",
                (net_qty, avg_price, broker, notes, asset_type, sector, existing["id"]),
            )
        else:
            conn.execute(
                "INSERT INTO holdings (ticker, exchange, broker, quantity, avg_buy_price, notes, asset_type, sector) VALUES (?,?,?,?,?,?,?,?)",
                (ticker, exchange, broker, net_qty, avg_price, notes, asset_type, sector),
            )

        conn.commit()
    finally:
        conn.close()

    return jsonify({"status": "ok", "ticker": ticker, "net_quantity": net_qty}), 201


@holdings_bp.delete("/api/holdings/all")
def clear_all():
    conn = get_connection()
    conn.execute("DELETE FROM transactions")
    conn.execute("DELETE FROM holdings")
    conn.execute("DELETE FROM price_cache")
    conn.execute("DELETE FROM snapshots")
    conn.commit()
    conn.close()
    return jsonify({"status": "cleared"})


@holdings_bp.delete("/api/holdings/<int:holding_id>")
def delete_holding(holding_id):
    conn = get_connection()
    row = conn.execute(
        "SELECT ticker, exchange FROM holdings WHERE id=?", (holding_id,)
    ).fetchone()
    if row:
        conn.execute(
            "DELETE FROM transactions WHERE ticker=? AND exchange=?",
            (row["ticker"], row["exchange"]),
        )
        conn.execute("DELETE FROM holdings WHERE id=?", (holding_id,))
        conn.commit()
    conn.close()
    return jsonify({"status": "deleted"})


@holdings_bp.get("/api/transactions")
def get_all_transactions():
    """Return every transaction in the DB — not scoped to current holdings."""
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM transactions ORDER BY date DESC, id DESC"
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@holdings_bp.get("/api/transactions/<string:ticker>")
def get_transactions(ticker):
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM transactions WHERE ticker=? ORDER BY date DESC", (ticker.upper(),)
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@holdings_bp.delete("/api/transactions/<int:txn_id>")
def delete_transaction(txn_id):
    conn = get_connection()
    row = conn.execute(
        "SELECT ticker, exchange FROM transactions WHERE id=?", (txn_id,)
    ).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Transaction not found"}), 404

    ticker = row["ticker"]
    exchange = row["exchange"] or "NSE"

    conn.execute("DELETE FROM transactions WHERE id=?", (txn_id,))
    conn.commit()

    # Recalculate holding from remaining transactions
    buys = conn.execute(
        "SELECT SUM(quantity) as qty, SUM(quantity*price + brokerage + stt + other_charges) as cost FROM transactions WHERE ticker=? AND type='BUY'",
        (ticker,),
    ).fetchone()
    sells = conn.execute(
        "SELECT SUM(quantity) as qty FROM transactions WHERE ticker=? AND type='SELL'",
        (ticker,),
    ).fetchone()

    buy_qty = float(buys["qty"] or 0)
    buy_cost = float(buys["cost"] or 0)
    sell_qty = float(sells["qty"] or 0)
    net_qty = buy_qty - sell_qty
    avg_price = (buy_cost / buy_qty) if buy_qty > 0 else 0

    if net_qty <= 0:
        conn.execute("DELETE FROM holdings WHERE ticker=? AND exchange=?", (ticker, exchange))
    else:
        existing = conn.execute(
            "SELECT id FROM holdings WHERE ticker=? AND exchange=?", (ticker, exchange)
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE holdings SET quantity=?, avg_buy_price=?, updated_at=datetime('now') WHERE id=?",
                (net_qty, avg_price, existing["id"]),
            )
        else:
            conn.execute(
                "INSERT INTO holdings (ticker, exchange, quantity, avg_buy_price) VALUES (?,?,?,?)",
                (ticker, exchange, net_qty, avg_price),
            )

    conn.commit()
    conn.close()
    return jsonify({"status": "deleted", "ticker": ticker})
