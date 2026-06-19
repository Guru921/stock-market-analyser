from datetime import date as _Date
from typing import List, Tuple, Optional


def xirr(cashflows: List[Tuple[str, float]], guess: float = 0.1) -> Optional[float]:
    """
    Compute XIRR via Newton-Raphson.
    cashflows: list of (iso_date_str, amount)
      - negative amount = cash out (BUY)
      - positive amount = cash in (SELL / current value)
    Returns annualised return as a percentage (e.g. 18.5) or None.
    """
    if not cashflows or len(cashflows) < 2:
        return None

    pairs = [(_Date.fromisoformat(d) if isinstance(d, str) else d, float(a))
             for d, a in cashflows]
    amounts = [a for _, a in pairs]

    if all(a <= 0 for a in amounts) or all(a >= 0 for a in amounts):
        return None

    base = pairs[0][0]

    def yrs(d):
        return (d - base).days / 365.25

    def npv(r):
        return sum(a / (1 + r) ** yrs(d) for d, a in pairs)

    def dnpv(r):
        return sum(
            -yrs(d) * a / (1 + r) ** (yrs(d) + 1)
            for d, a in pairs if yrs(d) > 0
        )

    rate = guess
    for _ in range(300):
        f = npv(rate)
        df = dnpv(rate)
        if abs(df) < 1e-14:
            break
        new_rate = rate - f / df
        if new_rate < -0.999:
            new_rate = -0.5
        if abs(new_rate - rate) < 1e-8:
            if -0.999 < new_rate < 500:
                return round(new_rate * 100, 2)
            return None
        rate = new_rate

    return None
