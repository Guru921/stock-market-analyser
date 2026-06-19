import yfinance as yf
import requests
from flask import Blueprint, jsonify, request
from datetime import date, timedelta, datetime, timezone

from database import get_connection
from app_services.xirr import xirr
from app_services.tax import tax_type

analytics_bp = Blueprint("analytics", __name__)


def _yt(ticker: str, exchange: str) -> str:
    return f"{ticker}.NS" if (exchange or "NSE").upper() == "NSE" else f"{ticker}.BO"


# ── Portfolio history (snapshots) ────────────────────────────────────────────

@analytics_bp.get("/api/analytics/portfolio/history")
def portfolio_history():
    conn = get_connection()

    # Real snapshots from price refreshes
    snap_rows = conn.execute(
        "SELECT snapshot_date, total_invested, total_current, total_pnl "
        "FROM snapshots ORDER BY snapshot_date"
    ).fetchall()
    real_snaps = {r["snapshot_date"]: dict(r) for r in snap_rows}

    # Synthesize history from transaction dates (cost-basis growth)
    # Each transaction date gets a cumulative invested / current value snapshot
    txns = conn.execute(
        "SELECT date, type, quantity, price, brokerage FROM transactions ORDER BY date"
    ).fetchall()
    conn.close()

    if not txns and not real_snaps:
        return jsonify([])

    # Build running totals by date
    from collections import defaultdict
    running_invested = 0.0
    events_by_date = defaultdict(list)
    for t in txns:
        events_by_date[t["date"]].append(t)

    synthetic = []
    for txn_date in sorted(events_by_date):
        for t in events_by_date[txn_date]:
            qty = float(t["quantity"])
            price = float(t["price"])
            brok = float(t["brokerage"] or 0)
            if t["type"] == "BUY":
                running_invested += qty * price + brok
            elif t["type"] == "SELL":
                running_invested -= qty * price  # reduce basis on sell
                running_invested = max(0, running_invested)
        # Only add synthetic point if no real snapshot for this date
        if txn_date not in real_snaps:
            synthetic.append({
                "snapshot_date": txn_date,
                "total_invested": round(running_invested, 2),
                "total_current": round(running_invested, 2),  # cost basis = proxy value
                "total_pnl": 0.0,
                "synthetic": True,
            })

    # Merge: synthetic first, then override with real snapshots
    merged = {s["snapshot_date"]: s for s in synthetic}
    merged.update(real_snaps)

    result = sorted(merged.values(), key=lambda x: x["snapshot_date"])
    return jsonify(result)


# ── Portfolio XIRR ───────────────────────────────────────────────────────────

@analytics_bp.get("/api/analytics/portfolio/xirr")
def portfolio_xirr():
    conn = get_connection()
    txns = conn.execute(
        "SELECT date, type, quantity, price FROM transactions ORDER BY date"
    ).fetchall()
    holdings = conn.execute(
        "SELECT ticker, quantity FROM holdings WHERE quantity > 0"
    ).fetchall()
    prices = conn.execute(
        "SELECT ticker, current_price FROM price_cache"
    ).fetchall()
    conn.close()

    price_map = {r["ticker"]: r["current_price"] for r in prices}
    cashflows = []

    for t in txns:
        amt = float(t["quantity"]) * float(t["price"])
        if t["type"] == "BUY":
            cashflows.append((t["date"], -amt))
        elif t["type"] == "SELL":
            cashflows.append((t["date"], amt))

    today = date.today().isoformat()
    for h in holdings:
        cp = price_map.get(h["ticker"])
        if cp:
            cashflows.append((today, float(h["quantity"]) * float(cp)))

    return jsonify({"xirr_pct": xirr(cashflows)})


# ── Per-stock XIRR ───────────────────────────────────────────────────────────

@analytics_bp.get("/api/analytics/stock/<string:ticker>/xirr")
def stock_xirr(ticker):
    ticker = ticker.upper()
    conn = get_connection()
    txns = conn.execute(
        "SELECT date, type, quantity, price FROM transactions WHERE ticker=? ORDER BY date",
        (ticker,),
    ).fetchall()
    holding = conn.execute(
        "SELECT quantity FROM holdings WHERE ticker=?", (ticker,)
    ).fetchone()
    cached = conn.execute(
        "SELECT current_price FROM price_cache WHERE ticker=?", (ticker,)
    ).fetchone()
    conn.close()

    cashflows = []
    for t in txns:
        amt = float(t["quantity"]) * float(t["price"])
        if t["type"] == "BUY":
            cashflows.append((t["date"], -amt))
        elif t["type"] == "SELL":
            cashflows.append((t["date"], amt))

    today = date.today().isoformat()
    if holding and cached and cached["current_price"]:
        cashflows.append((today, float(holding["quantity"]) * float(cached["current_price"])))

    return jsonify({"ticker": ticker, "xirr_pct": xirr(cashflows)})


# ── Stock price history ──────────────────────────────────────────────────────

PERIOD_DAYS = {"1mo": 35, "3mo": 100, "6mo": 190, "1y": 370, "2y": 740}

_YF_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


def _fetch_history_direct(yt: str, start_dt: date, end_dt: date) -> list:
    """Call Yahoo Finance chart API directly — bypasses yfinance 0.2.x parsing bugs."""
    p1 = int(datetime.combine(start_dt, datetime.min.time(), tzinfo=timezone.utc).timestamp())
    p2 = int(datetime.combine(end_dt + timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc).timestamp())
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{yt}"
    params = {"period1": p1, "period2": p2, "interval": "1d",
              "includePrePost": "false", "events": ""}
    try:
        resp = requests.get(url, params=params, headers=_YF_HEADERS, timeout=15)
        resp.raise_for_status()
        result = resp.json().get("chart", {}).get("result") or []
        if not result:
            return []
        r = result[0]
        timestamps = r.get("timestamp", [])
        q = r.get("indicators", {}).get("quote", [{}])[0]
        closes = q.get("close", [])
        opens = q.get("open", [])
        highs = q.get("high", [])
        lows = q.get("low", [])
        vols = q.get("volume", [])
        rows = []
        for i, ts in enumerate(timestamps):
            c = closes[i] if i < len(closes) else None
            if c is None:
                continue
            o = opens[i] if i < len(opens) and opens[i] is not None else c
            rows.append({
                "date": datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d"),
                "open": round(float(o), 2),
                "close": round(float(c), 2),
                "high": round(float(highs[i] or c), 2) if i < len(highs) else round(float(c), 2),
                "low": round(float(lows[i] or c), 2) if i < len(lows) else round(float(c), 2),
                "volume": int(vols[i] or 0) if i < len(vols) else 0,
            })
        return rows
    except Exception:
        return []


@analytics_bp.get("/api/analytics/stock/<string:ticker>/history")
def stock_history(ticker):
    period = request.args.get("period", "6mo")
    exchange = request.args.get("exchange", "NSE")
    if period not in PERIOD_DAYS:
        period = "6mo"
    yt = _yt(ticker.upper(), exchange)
    end_dt = date.today()
    start_dt = end_dt - timedelta(days=PERIOD_DAYS[period])
    try:
        data = _fetch_history_direct(yt, start_dt, end_dt)
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── Debug endpoint ────────────────────────────────────────────────────────────

@analytics_bp.get("/api/analytics/stock/<string:ticker>/debug")
def stock_debug(ticker):
    exchange = request.args.get("exchange", "NSE")
    yt = _yt(ticker.upper(), exchange)
    end_dt = date.today()
    start_dt = end_dt - timedelta(days=10)
    rows = _fetch_history_direct(yt, start_dt, end_dt)
    return jsonify({"symbol": yt, "rows": len(rows), "sample": rows[-2:] if rows else []})


# ── Stock fundamentals ───────────────────────────────────────────────────────

_QUOTESUMMARY_MODULES = "summaryDetail,price,defaultKeyStatistics,assetProfile,financialData"


@analytics_bp.get("/api/analytics/stock/<string:ticker>/detail")
def stock_detail(ticker):
    exchange = request.args.get("exchange", "NSE")
    yt = _yt(ticker.upper(), exchange)

    name = sector = industry = description = None
    market_cap = pe = pb = div_yield = roe = w52h = w52l = None

    # 1) Try Yahoo quoteSummary (rich fundamentals, often blocked / 401)
    try:
        url = f"https://query2.finance.yahoo.com/v10/finance/quoteSummary/{yt}"
        r = requests.get(
            url,
            params={"modules": _QUOTESUMMARY_MODULES},
            headers=_YF_HEADERS,
            timeout=10,
        )
        if r.status_code == 200:
            qs = (r.json().get("quoteSummary") or {}).get("result") or []
            if qs:
                blk = qs[0]
                price_b = blk.get("price") or {}
                detail_b = blk.get("summaryDetail") or {}
                stats_b = blk.get("defaultKeyStatistics") or {}
                profile_b = blk.get("assetProfile") or {}
                fin_b = blk.get("financialData") or {}
                name = price_b.get("longName") or price_b.get("shortName")
                sector = profile_b.get("sector")
                industry = profile_b.get("industry")
                description = profile_b.get("longBusinessSummary")
                market_cap = (price_b.get("marketCap") or {}).get("raw")
                pe = (detail_b.get("trailingPE") or {}).get("raw")
                pb = (stats_b.get("priceToBook") or {}).get("raw")
                div_yield = (detail_b.get("dividendYield") or {}).get("raw")
                roe = (fin_b.get("returnOnEquity") or {}).get("raw")
                w52h = (detail_b.get("fiftyTwoWeekHigh") or {}).get("raw")
                w52l = (detail_b.get("fiftyTwoWeekLow") or {}).get("raw")
    except Exception:
        pass

    # 2) Always pull chart-meta (very reliable) for 52w + price
    try:
        chart_url = f"https://query2.finance.yahoo.com/v8/finance/chart/{yt}"
        r = requests.get(
            chart_url,
            params={"interval": "1d", "range": "1y"},
            headers=_YF_HEADERS,
            timeout=10,
        )
        if r.status_code == 200:
            res = (r.json().get("chart") or {}).get("result") or []
            if res:
                meta = res[0].get("meta") or {}
                w52h = w52h or meta.get("fiftyTwoWeekHigh")
                w52l = w52l or meta.get("fiftyTwoWeekLow")
                if not name:
                    name = meta.get("shortName") or meta.get("longName")
    except Exception:
        pass

    return jsonify({
        "ticker": ticker.upper(),
        "name": name or ticker.upper(),
        "sector": sector,
        "industry": industry,
        "market_cap": market_cap,
        "pe_ratio": pe,
        "pb_ratio": pb,
        "dividend_yield": div_yield,
        "roe": roe,
        "52w_high": float(w52h) if w52h else None,
        "52w_low": float(w52l) if w52l else None,
        "description": description,
    })


# ── Tax report ───────────────────────────────────────────────────────────────

@analytics_bp.get("/api/analytics/tax/report")
def tax_report():
    conn = get_connection()
    holdings = conn.execute("SELECT * FROM holdings WHERE quantity > 0").fetchall()
    prices = conn.execute("SELECT ticker, current_price FROM price_cache").fetchall()
    sells = conn.execute(
        "SELECT * FROM transactions WHERE type='SELL' ORDER BY date DESC"
    ).fetchall()
    conn.close()

    price_map = {r["ticker"]: r["current_price"] for r in prices}

    today = date.today()
    fy_start_year = today.year if today.month >= 4 else today.year - 1

    # Unrealised gains
    unrealised = []
    total_ltcg = 0.0
    total_stcg = 0.0

    for h in holdings:
        cp = price_map.get(h["ticker"])
        if cp is None:
            continue
        invested = float(h["quantity"]) * float(h["avg_buy_price"])
        current = float(h["quantity"]) * float(cp)
        gain = current - invested

        conn2 = get_connection()
        row = conn2.execute(
            "SELECT MIN(date) as d FROM transactions WHERE ticker=? AND type='BUY'",
            (h["ticker"],),
        ).fetchone()
        conn2.close()

        first_date = row["d"] if row and row["d"] else None
        t_type = tax_type(first_date) if first_date else "STCG"

        if gain > 0:
            if t_type == "LTCG":
                total_ltcg += gain
            else:
                total_stcg += gain

        unrealised.append({
            "ticker": h["ticker"],
            "exchange": h["exchange"],
            "quantity": h["quantity"],
            "avg_buy_price": h["avg_buy_price"],
            "current_price": cp,
            "gain": round(gain, 2),
            "tax_type": t_type,
            "first_buy_date": first_date,
        })

    # Realised gains from SELL transactions
    realised = []
    for s in sells:
        conn3 = get_connection()
        buys = conn3.execute(
            "SELECT SUM(quantity*price)/SUM(quantity) as avg_cost "
            "FROM transactions WHERE ticker=? AND type='BUY' AND date<=?",
            (s["ticker"], s["date"]),
        ).fetchone()
        conn3.close()
        avg_cost = float(buys["avg_cost"] or s["price"])
        gain = (float(s["price"]) - avg_cost) * float(s["quantity"])
        first_date = s["date"]  # approximation
        t_type = tax_type(first_date)
        realised.append({
            "date": s["date"],
            "ticker": s["ticker"],
            "quantity": s["quantity"],
            "sell_price": s["price"],
            "avg_cost": round(avg_cost, 2),
            "gain": round(gain, 2),
            "tax_type": t_type,
        })

    ltcg_exemption = 125000.0
    ltcg_taxable = max(0, total_ltcg - ltcg_exemption)

    return jsonify({
        "fy": f"FY{fy_start_year}-{str(fy_start_year + 1)[-2:]}",
        "unrealised": unrealised,
        "realised": realised,
        "summary": {
            "total_ltcg": round(total_ltcg, 2),
            "total_stcg": round(total_stcg, 2),
            "ltcg_exemption": ltcg_exemption,
            "ltcg_exemption_used": round(min(total_ltcg, ltcg_exemption), 2),
            "ltcg_taxable": round(ltcg_taxable, 2),
            "ltcg_tax_estimate": round(ltcg_taxable * 0.125, 2),
            "stcg_tax_estimate": round(total_stcg * 0.20, 2),
            "total_tax_estimate": round(ltcg_taxable * 0.125 + total_stcg * 0.20, 2),
        },
    })
