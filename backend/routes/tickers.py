import json
from pathlib import Path
import requests
from flask import Blueprint, jsonify, request

tickers_bp = Blueprint("tickers", __name__)

_TICKERS_FILE = Path(__file__).parent.parent / "data" / "tickers.json"
_CACHE: list | None = None

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


def _load_tickers():
    global _CACHE
    if _CACHE is None:
        try:
            with open(_TICKERS_FILE, encoding="utf-8") as f:
                _CACHE = json.load(f)
        except Exception:
            _CACHE = []
    return _CACHE


def _rank(item, q):
    """Lower score = better match. Prefix on symbol beats prefix on name beats contains."""
    sym = (item.get("symbol") or "").upper()
    nm = (item.get("name") or "").upper()
    if sym == q:
        return 0
    if sym.startswith(q):
        return 1
    if nm.startswith(q):
        return 2
    if q in sym:
        return 3
    if q in nm:
        return 4
    return 9


def _local_search(q):
    matches = [t for t in _load_tickers() if q in (t["symbol"] or "").upper() or q in (t["name"] or "").upper()]
    matches.sort(key=lambda t: (_rank(t, q), len(t["symbol"]), t["symbol"]))
    return matches


def _yahoo_search(q, limit=20):
    """Live Yahoo Finance search — covers all NSE/BSE listings."""
    try:
        r = requests.get(
            "https://query2.finance.yahoo.com/v1/finance/search",
            params={"q": q, "quotesCount": limit, "newsCount": 0, "lang": "en-IN", "region": "IN"},
            headers=_HEADERS,
            timeout=6,
        )
        r.raise_for_status()
        quotes = r.json().get("quotes") or []
    except Exception:
        return []

    out = []
    for it in quotes:
        sym_raw = (it.get("symbol") or "").upper()
        # Only Indian listings (NSE = .NS, BSE = .BO)
        if sym_raw.endswith(".NS"):
            exchange = "NSE"
            symbol = sym_raw[:-3]
        elif sym_raw.endswith(".BO"):
            exchange = "BSE"
            symbol = sym_raw[:-3]
        else:
            continue
        name = it.get("longname") or it.get("shortname") or symbol
        out.append({
            "symbol": symbol,
            "name": name,
            "exchange": exchange,
            "type": it.get("quoteType", "EQUITY"),
        })
    return out


@tickers_bp.get("/api/tickers/search")
def search_tickers():
    q = request.args.get("q", "").strip().upper()
    if len(q) < 1:
        return jsonify([])

    # Live Yahoo search first (covers ~7000 Indian listings)
    results = _yahoo_search(q, limit=25)

    # Fallback / supplement with local list (e.g. when offline)
    if not results:
        results = _local_search(q)
    else:
        # Merge in any local matches not already returned (preserves bundled aliases)
        seen = {(r["symbol"], r["exchange"]) for r in results}
        for t in _local_search(q):
            key = (t["symbol"], t.get("exchange", "NSE"))
            if key not in seen:
                results.append(t)
                seen.add(key)

    # Final relevance sort
    results.sort(key=lambda t: (_rank(t, q), len(t["symbol"]), t["symbol"]))
    return jsonify(results[:25])
