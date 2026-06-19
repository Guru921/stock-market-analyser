from flask import Blueprint, jsonify, request
from database import get_connection
from app_services.price_fetcher import fetch_price

watchlist_bp = Blueprint("watchlist", __name__)


@watchlist_bp.get("/api/watchlist")
def list_watchlist():
    conn = get_connection()
    rows = conn.execute(
        "SELECT w.*, pc.current_price, pc.change_pct, pc.last_fetched "
        "FROM watchlist w "
        "LEFT JOIN price_cache pc ON w.ticker = pc.ticker "
        "ORDER BY w.created_at DESC"
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@watchlist_bp.post("/api/watchlist")
def add_to_watchlist():
    data = request.get_json(force=True)
    ticker = data.get("ticker", "").strip().upper()
    if not ticker:
        return jsonify({"error": "ticker required"}), 400
    exchange = data.get("exchange", "NSE").upper()
    target_price = data.get("target_price")
    notes = data.get("notes", "")

    conn = get_connection()
    existing = conn.execute(
        "SELECT id FROM watchlist WHERE ticker=? AND exchange=?", (ticker, exchange)
    ).fetchone()
    if existing:
        conn.close()
        return jsonify({"error": "Already in watchlist"}), 409

    conn.execute(
        "INSERT INTO watchlist (ticker, exchange, target_price, notes) VALUES (?,?,?,?)",
        (ticker, exchange, target_price, notes),
    )
    conn.commit()
    conn.close()
    return jsonify({"status": "added", "ticker": ticker}), 201


@watchlist_bp.delete("/api/watchlist/<int:item_id>")
def remove_from_watchlist(item_id):
    conn = get_connection()
    conn.execute("DELETE FROM watchlist WHERE id=?", (item_id,))
    conn.commit()
    conn.close()
    return jsonify({"status": "removed"})


@watchlist_bp.post("/api/watchlist/refresh")
def refresh_watchlist_prices():
    conn = get_connection()
    rows = conn.execute("SELECT ticker, exchange FROM watchlist").fetchall()
    conn.close()
    updated = 0
    for row in rows:
        data = fetch_price(row["ticker"], row["exchange"])
        if data:
            conn = get_connection()
            conn.execute(
                """INSERT INTO price_cache (ticker, exchange, current_price, prev_close, change_pct, last_fetched)
                   VALUES (:ticker, :exchange, :current_price, :prev_close, :change_pct, :last_fetched)
                   ON CONFLICT(ticker) DO UPDATE SET
                     current_price=excluded.current_price,
                     change_pct=excluded.change_pct,
                     last_fetched=excluded.last_fetched""",
                data,
            )
            conn.commit()
            conn.close()
            updated += 1
    return jsonify({"updated": updated})
