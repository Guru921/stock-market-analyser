from datetime import date


LTCG_THRESHOLD_DAYS = 365
LTCG_EXEMPTION = 125000.0    # ₹1,25,000 per FY (post Budget 2024)
LTCG_RATE = 0.125            # 12.5% (post Budget 2024)
STCG_RATE = 0.20             # 20%


def holding_period_days(buy_date_str: str) -> int:
    try:
        buy = date.fromisoformat(buy_date_str)
        return (date.today() - buy).days
    except Exception:
        return 0


def tax_type(buy_date_str: str) -> str:
    return "LTCG" if holding_period_days(buy_date_str) >= LTCG_THRESHOLD_DAYS else "STCG"


def estimate_tax(gain: float, buy_date_str: str, ltcg_used_so_far: float = 0.0) -> dict:
    """
    Estimate tax on an unrealised gain.
    Returns dict with tax_type, taxable_amount, estimated_tax.
    This is an ESTIMATE — not tax advice.
    """
    t = tax_type(buy_date_str)
    if gain <= 0:
        return {"tax_type": t, "taxable_amount": 0, "estimated_tax": 0}

    if t == "LTCG":
        remaining_exemption = max(0, LTCG_EXEMPTION - ltcg_used_so_far)
        taxable = max(0, gain - remaining_exemption)
        estimated_tax = taxable * LTCG_RATE
    else:
        taxable = gain
        estimated_tax = gain * STCG_RATE

    return {
        "tax_type": t,
        "taxable_amount": round(taxable, 2),
        "estimated_tax": round(estimated_tax, 2),
    }
