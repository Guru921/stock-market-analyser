import sqlite3
import os
from pathlib import Path

DB_PATH = Path(__file__).parent.parent / "portfolio.db"


def get_connection():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    conn = get_connection()
    c = conn.cursor()

    c.executescript("""
        CREATE TABLE IF NOT EXISTS holdings (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            ticker          TEXT NOT NULL,
            exchange        TEXT NOT NULL DEFAULT 'NSE',
            broker          TEXT,
            quantity        REAL NOT NULL DEFAULT 0,
            avg_buy_price   REAL NOT NULL DEFAULT 0,
            notes           TEXT,
            tags            TEXT,
            created_at      TEXT DEFAULT (datetime('now')),
            updated_at      TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS transactions (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            ticker          TEXT NOT NULL,
            exchange        TEXT NOT NULL DEFAULT 'NSE',
            type            TEXT NOT NULL,
            quantity        REAL NOT NULL,
            price           REAL NOT NULL,
            brokerage       REAL DEFAULT 0,
            stt             REAL DEFAULT 0,
            other_charges   REAL DEFAULT 0,
            total_cost      REAL,
            date            TEXT NOT NULL,
            notes           TEXT,
            created_at      TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS price_cache (
            ticker          TEXT PRIMARY KEY,
            exchange        TEXT,
            current_price   REAL,
            prev_close      REAL,
            change_pct      REAL,
            last_fetched    TEXT
        );

        CREATE TABLE IF NOT EXISTS snapshots (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            snapshot_date   TEXT NOT NULL UNIQUE,
            total_invested  REAL,
            total_current   REAL,
            total_pnl       REAL,
            created_at      TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS settings (
            key     TEXT PRIMARY KEY,
            value   TEXT
        );

        CREATE TABLE IF NOT EXISTS watchlist (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            ticker          TEXT NOT NULL,
            exchange        TEXT NOT NULL DEFAULT 'NSE',
            target_price    REAL,
            notes           TEXT,
            created_at      TEXT DEFAULT (datetime('now'))
        );

        INSERT OR IGNORE INTO settings (key, value) VALUES ('currency', 'INR');
        INSERT OR IGNORE INTO settings (key, value) VALUES ('default_exchange', 'NSE');
        INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', 'dark');
        INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_provider', 'ollama');
        INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_base_url', 'http://127.0.0.1:11434');
        INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_model', 'llama3.2');
    """)

    # Migration: ensure snapshots.snapshot_date is UNIQUE (older DBs lack it)
    try:
        idx = c.execute(
            "SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='snapshots' AND name='idx_snap_date'"
        ).fetchone()
        if not idx:
            c.execute(
                "DELETE FROM snapshots WHERE id NOT IN "
                "(SELECT MIN(id) FROM snapshots GROUP BY snapshot_date)"
            )
            c.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_snap_date ON snapshots(snapshot_date)")
    except sqlite3.Error:
        pass

    # Migration: asset classes and sector allocation. Existing rows remain stocks.
    try:
        holding_cols = [r["name"] for r in c.execute("PRAGMA table_info(holdings)").fetchall()]
        if "asset_type" not in holding_cols:
            c.execute("ALTER TABLE holdings ADD COLUMN asset_type TEXT NOT NULL DEFAULT 'STOCK'")
        if "sector" not in holding_cols:
            c.execute("ALTER TABLE holdings ADD COLUMN sector TEXT NOT NULL DEFAULT 'Unclassified'")
    except sqlite3.Error:
        pass

    # Migration: transactions.trade_id (broker-issued idempotency key, e.g. Zerodha Trade ID)
    try:
        cols = [r["name"] for r in c.execute("PRAGMA table_info(transactions)").fetchall()]
        if "trade_id" not in cols:
            c.execute("ALTER TABLE transactions ADD COLUMN trade_id TEXT")
        if "broker" not in cols:
            c.execute("ALTER TABLE transactions ADD COLUMN broker TEXT")
        # Partial unique index: enforce uniqueness only when trade_id is set
        c.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_txn_trade_id "
            "ON transactions(trade_id) WHERE trade_id IS NOT NULL"
        )
    except sqlite3.Error:
        pass

    # Housekeeping: remove zero/negative-qty holdings, collapse same-ticker cross-exchange rows
    try:
        c.execute("DELETE FROM holdings WHERE quantity <= 0")
        dup_tickers = [
            r[0]
            for r in c.execute(
                "SELECT ticker FROM holdings GROUP BY ticker HAVING COUNT(*) > 1"
            ).fetchall()
        ]
        for ticker in dup_tickers:
            rows = c.execute(
                "SELECT id, quantity, avg_buy_price, exchange, broker FROM holdings WHERE ticker=?",
                (ticker,),
            ).fetchall()
            total_qty = sum(float(r[1]) for r in rows)
            total_cost = sum(float(r[1]) * float(r[2]) for r in rows)
            avg_price = total_cost / total_qty if total_qty > 0 else 0
            exchanges = [r[3] for r in rows]
            canonical_exchange = "NSE" if "NSE" in exchanges else exchanges[0]
            broker = rows[0][4]
            keep_id = min(r[0] for r in rows)
            for row in rows:
                if row[0] != keep_id:
                    c.execute("DELETE FROM holdings WHERE id=?", (row[0],))
            c.execute(
                "UPDATE holdings SET quantity=?, avg_buy_price=?, exchange=?, broker=? WHERE id=?",
                (total_qty, avg_price, canonical_exchange, broker, keep_id),
            )
    except Exception:
        pass

    conn.commit()
    conn.close()
