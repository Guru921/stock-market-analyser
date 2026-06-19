from flask import Blueprint, jsonify, request
from database import get_connection
from app_services.price_fetcher import fetch_price, fetch_prices_bulk

prices_bp = Blueprint("prices", __name__)


def _upsert_cache(conn, data: dict):
    conn.execute(
        """INSERT INTO price_cache (ticker, exchange, current_price, prev_close, change_pct, last_fetched)
           VALUES (:ticker, :exchange, :current_price, :prev_close, :change_pct, :last_fetched)
           ON CONFLICT(ticker) DO UPDATE SET
             exchange=excluded.exchange,
             current_price=excluded.current_price,
             prev_close=excluded.prev_close,
             change_pct=excluded.change_pct,
             last_fetched=excluded.last_fetched""",
        data,
    )


@prices_bp.post("/api/prices/refresh")
def refresh_all_prices():
    """Refresh prices for all holdings. Triggered manually by user."""
    conn = get_connection()
    rows = conn.execute("SELECT ticker, exchange FROM holdings WHERE quantity > 0").fetchall()
    tickers = [(r["ticker"], r["exchange"]) for r in rows]
    conn.close()

    if not tickers:
        return jsonify({"updated": 0, "prices": {}})

    results = fetch_prices_bulk(tickers)

    conn = get_connection()
    for _, data in results.items():
        _upsert_cache(conn, data)

    # Auto-snapshot: record portfolio value at this moment
    holdings = conn.execute(
        "SELECT ticker, quantity, avg_buy_price FROM holdings WHERE quantity > 0"
    ).fetchall()
    total_invested = sum(float(h["quantity"]) * float(h["avg_buy_price"]) for h in holdings)
    total_current = sum(
        float(h["quantity"]) * (results.get(h["ticker"], {}).get("current_price") or float(h["avg_buy_price"]))
        for h in holdings
    )
    if holdings:
        from datetime import date
        today = date.today().isoformat()
        conn.execute(
            "INSERT OR REPLACE INTO snapshots (snapshot_date, total_invested, total_current, total_pnl) "
            "VALUES (?, ?, ?, ?)",
            (today, round(total_invested, 2), round(total_current, 2), round(total_current - total_invested, 2)),
        )

    conn.commit()
    conn.close()

    return jsonify({"updated": len(results), "prices": results})


@prices_bp.get("/api/prices/<string:ticker>")
def get_price(ticker):
    exchange = request.args.get("exchange", "NSE")
    data = fetch_price(ticker.upper(), exchange)
    if not data:
        return jsonify({"error": "Could not fetch price"}), 404

    conn = get_connection()
    _upsert_cache(conn, data)
    conn.commit()
    conn.close()

    return jsonify(data)


@prices_bp.get("/api/prices/cache")
def get_cache():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM price_cache").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])
