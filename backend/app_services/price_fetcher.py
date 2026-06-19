"""Price fetcher — uses Yahoo's chart API directly (bypasses yfinance 0.2.x bugs on Indian stocks)."""
import requests
from datetime import datetime, timezone

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


def _yahoo_ticker(ticker: str, exchange: str) -> str:
    exchange = (exchange or "NSE").upper()
    if exchange == "BSE":
        return f"{ticker}.BO"
    return f"{ticker}.NS"


def fetch_price(ticker: str, exchange: str = "NSE") -> dict | None:
    yt = _yahoo_ticker(ticker, exchange)
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{yt}"
    try:
        resp = requests.get(
            url,
            params={"interval": "1d", "range": "5d"},
            headers=_HEADERS,
            timeout=10,
        )
        resp.raise_for_status()
        result = resp.json().get("chart", {}).get("result") or []
        if not result:
            return None
        meta = result[0].get("meta", {}) or {}
        current = meta.get("regularMarketPrice")
        prev = meta.get("chartPreviousClose") or meta.get("previousClose")
        if current is None:
            return None
        change_pct = ((current - prev) / prev * 100) if prev else 0.0
        return {
            "ticker": ticker,
            "exchange": exchange,
            "yahoo_symbol": yt,
            "current_price": round(float(current), 2),
            "prev_close": round(float(prev), 2) if prev else None,
            "change_pct": round(float(change_pct), 2),
            "last_fetched": datetime.now(timezone.utc).isoformat(),
        }
    except Exception:
        return None


def fetch_prices_bulk(tickers):
    """tickers: list of (ticker, exchange) tuples. Returns dict keyed by ticker."""
    results = {}
    for ticker, exchange in tickers:
        data = fetch_price(ticker, exchange)
        if data:
            results[ticker] = data
    return results
