import requests
from flask import Blueprint, jsonify

market_bp = Blueprint("market", __name__)

INDICES = {
    "Nifty 50": "^NSEI",
    "Sensex": "^BSESN",
    "Bank Nifty": "^NSEBANK",
    "Nifty IT": "^CNXIT",
    "Nifty Midcap": "^NSEMDCP50",
}

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


def _fetch_index(symbol: str):
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{symbol}"
    try:
        r = requests.get(url, params={"interval": "1d", "range": "5d"},
                         headers=_HEADERS, timeout=8)
        r.raise_for_status()
        result = (r.json().get("chart") or {}).get("result") or []
        if not result:
            return None
        meta = result[0].get("meta") or {}
        price = meta.get("regularMarketPrice")
        prev = meta.get("chartPreviousClose") or meta.get("previousClose")
        if price is None:
            return None
        change_pct = ((price - prev) / prev * 100) if prev else 0.0
        return {
            "price": round(float(price), 2),
            "prev_close": round(float(prev), 2) if prev else None,
            "change_pct": round(float(change_pct), 2),
        }
    except Exception:
        return None


@market_bp.get("/api/market/indices")
def get_indices():
    result = []
    for name, symbol in INDICES.items():
        data = _fetch_index(symbol)
        if data:
            result.append({"name": name, "symbol": symbol, **data})
    return jsonify(result)
