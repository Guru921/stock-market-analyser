def compute_pnl(holdings: list, prices: dict) -> dict:
    """
    Given a list of holding dicts and a prices dict keyed by ticker,
    return portfolio-level P&L summary and enriched holdings.
    """
    total_invested = 0.0
    total_current = 0.0
    enriched = []

    for h in holdings:
        ticker = h["ticker"]
        qty = float(h["quantity"])
        avg = float(h["avg_buy_price"])
        invested = qty * avg

        price_info = prices.get(ticker, {})
        cmp = price_info.get("current_price") or avg
        current_val = qty * cmp
        pnl = current_val - invested
        pnl_pct = (pnl / invested * 100) if invested else 0.0

        total_invested += invested
        total_current += current_val

        enriched.append({
            **dict(h),
            "invested_value": round(invested, 2),
            "current_value": round(current_val, 2),
            "unrealised_pnl": round(pnl, 2),
            "pnl_pct": round(pnl_pct, 2),
            "current_price": cmp,
            "change_pct": price_info.get("change_pct", 0),
        })

    total_pnl = total_current - total_invested
    total_pnl_pct = (total_pnl / total_invested * 100) if total_invested else 0.0

    return {
        "total_invested": round(total_invested, 2),
        "total_current": round(total_current, 2),
        "total_pnl": round(total_pnl, 2),
        "total_pnl_pct": round(total_pnl_pct, 2),
        "holdings": enriched,
    }


def portfolio_allocation(holdings: list, prices: dict) -> list:
    """Return allocation percentages for pie chart.

    Merges by ticker so cross-exchange holdings (same company, different exchange row)
    don't produce duplicate keys in the frontend chart.
    """
    # Merge values by ticker first (defensive against duplicate-exchange DB rows)
    merged: dict[str, float] = {}
    for h in holdings:
        cmp = prices.get(h["ticker"], {}).get("current_price") or float(h["avg_buy_price"])
        val = float(h["quantity"]) * cmp
        merged[h["ticker"]] = merged.get(h["ticker"], 0) + val

    total = sum(merged.values())
    if total == 0:
        return []

    return sorted(
        [
            {"ticker": t, "value": round(v, 2), "pct": round(v / total * 100, 2)}
            for t, v in merged.items()
        ],
        key=lambda x: x["pct"],
        reverse=True,
    )
