"""
Zerodha tradebook CSV parser.

The Zerodha Console exports two CSVs that look superficially similar:

  1. **Holdings** (Console → Holdings → Download)
     Columns: Symbol, ISIN, Quantity, Average Price, LTP, Pnl, ...
     ❌ Has NO trade dates. Useless for LTCG/STCG classification — REJECT.

  2. **Tradebook** (Console → Reports → Tradebook → Download)
     Columns: symbol, isin, trade_date, exchange, segment, series, trade_type,
              auction, quantity, price, trade_id, order_id, order_execution_time
     ✅ Per-trade ledger with dates and trade_id (idempotency key) — ACCEPT.

This module parses the Tradebook variant and refuses the Holdings variant
with a clear message instead of silently dropping the LTCG signal.
"""
from __future__ import annotations

import csv
import io
from typing import List, Dict, Tuple


# Tradebook headers (Zerodha exports lowercase with underscores)
TRADEBOOK_REQUIRED = {"symbol", "trade_date", "exchange", "trade_type", "quantity", "price", "trade_id"}
HOLDINGS_HEADERS = {"symbol", "quantity", "average price", "ltp"}  # rough signature

# Segments we accept in V1. F&O / currency / commodity skipped.
ACCEPTED_SEGMENTS = {"EQ", ""}  # Tradebook leaves segment blank for some equity rows


class ImportError_(Exception):
    """Domain-level import error with a user-facing message."""


def _normalize_headers(row: Dict[str, str]) -> Dict[str, str]:
    return {(k or "").strip().lower().replace(" ", "_"): (v if v is not None else "") for k, v in row.items()}


def detect_csv_type(headers: List[str]) -> str:
    """Return 'tradebook' | 'holdings' | 'unknown'."""
    norm = {(h or "").strip().lower() for h in headers}
    norm_us = {h.replace(" ", "_") for h in norm}
    if TRADEBOOK_REQUIRED.issubset(norm_us):
        return "tradebook"
    if HOLDINGS_HEADERS.issubset(norm):
        return "holdings"
    return "unknown"


def parse_zerodha_tradebook(file_bytes: bytes) -> Tuple[List[dict], List[dict]]:
    """
    Parse Zerodha tradebook CSV bytes.

    Returns: (parsed_rows, warnings)
      parsed_rows: list of dicts ready for insert (one per equity BUY/SELL)
      warnings:    list of {row_no, reason, raw} for rows that were skipped

    Raises ImportError_ on structural problems (wrong file, bad encoding, etc.).
    """
    try:
        text = file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            text = file_bytes.decode("latin-1")
        except Exception as e:
            raise ImportError_(f"Could not decode CSV (try UTF-8): {e}")

    reader = csv.DictReader(io.StringIO(text))
    headers = reader.fieldnames or []
    if not headers:
        raise ImportError_("CSV is empty or has no header row.")

    csv_type = detect_csv_type(headers)
    if csv_type == "holdings":
        raise ImportError_(
            "This looks like the Zerodha HOLDINGS CSV. "
            "It has no trade dates, so LTCG/STCG cannot be calculated. "
            "Please download the TRADEBOOK instead: "
            "Console → Reports → Tradebook → Download."
        )
    if csv_type != "tradebook":
        raise ImportError_(
            "Unrecognized CSV format. Expected Zerodha Tradebook columns: "
            "symbol, trade_date, exchange, trade_type, quantity, price, trade_id."
        )

    parsed: List[dict] = []
    warnings: List[dict] = []

    for i, raw_row in enumerate(reader, start=2):  # start=2 because header is line 1
        row = _normalize_headers(raw_row)

        segment = (row.get("segment") or "").strip().upper()
        if segment and segment not in ACCEPTED_SEGMENTS:
            warnings.append({"row": i, "reason": f"Skipped: segment={segment} (V1 supports EQ only)", "raw": raw_row})
            continue

        symbol = (row.get("symbol") or "").strip().upper()
        if not symbol:
            warnings.append({"row": i, "reason": "Skipped: missing symbol", "raw": raw_row})
            continue

        t_type = (row.get("trade_type") or "").strip().upper()
        if t_type not in ("BUY", "SELL"):
            warnings.append({"row": i, "reason": f"Skipped: trade_type={t_type!r}", "raw": raw_row})
            continue

        try:
            qty = float(row.get("quantity") or 0)
            price = float(row.get("price") or 0)
        except ValueError as e:
            warnings.append({"row": i, "reason": f"Skipped: bad number ({e})", "raw": raw_row})
            continue

        if qty <= 0 or price <= 0:
            warnings.append({"row": i, "reason": "Skipped: qty or price <= 0", "raw": raw_row})
            continue

        trade_date = (row.get("trade_date") or "").strip()
        if not trade_date:
            warnings.append({"row": i, "reason": "Skipped: missing trade_date", "raw": raw_row})
            continue
        # Normalize YYYY-MM-DD (Zerodha already exports that format; defensive trim)
        trade_date = trade_date[:10]

        exchange = (row.get("exchange") or "NSE").strip().upper()
        if exchange not in ("NSE", "BSE"):
            exchange = "NSE"

        trade_id = (row.get("trade_id") or "").strip() or None
        # Zerodha auction trades have auction=true; flag them as a note but still import.
        auction_flag = (row.get("auction") or "").strip().lower()
        notes = "Auction trade" if auction_flag in ("true", "1", "yes") else ""

        parsed.append({
            "ticker": symbol,
            "exchange": exchange,
            "type": t_type,
            "quantity": qty,
            "price": price,
            "date": trade_date,
            "trade_id": trade_id,
            "broker": "Zerodha",
            "notes": notes,
            # Charges arrive on the contract note, not the tradebook export.
            # Set to 0 here; user can edit later.
            "brokerage": 0.0,
            "stt": 0.0,
            "other_charges": 0.0,
            "_row": i,
        })

    return parsed, warnings
