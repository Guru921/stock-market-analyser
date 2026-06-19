import { formatINR, formatPct, pnlClass } from '../utils/formatters'

function StatPanel({ label, value, valueClass, sub }) {
  return (
    <div className="border border-border bg-surface p-4 flex flex-col gap-1 min-w-0">
      <span className="text-[9px] text-accent uppercase tracking-[0.22em] font-medium">{label}</span>
      <span className={`font-display tracking-wider text-2xl leading-none truncate ${valueClass || 'text-dim'}`}>{value}</span>
      {sub && <span className="text-[11px] text-muted font-mono">{sub}</span>}
    </div>
  )
}

export default function Dashboard({ data }) {
  if (!data) return null
  const { total_invested, total_current, total_pnl, total_pnl_pct, holdings, dividend_income } = data
  const isGain = (total_pnl ?? 0) >= 0
  const dayChange = holdings?.reduce((sum, h) => {
    const qty = h.quantity || 0
    const chg = h.change_pct || 0
    const cmp = h.current_price || h.avg_buy_price || 0
    const prev = cmp / (1 + chg / 100)
    return sum + qty * (cmp - prev)
  }, 0)

  return (
    <div className="mb-1">
      {/* Top headline bar */}
      <div className="border border-border bg-surface px-4 py-3 mb-1 flex items-center justify-between">
        <div className="flex items-baseline gap-4">
          <span className="text-[10px] text-accent uppercase tracking-[0.22em] font-medium">PORTFOLIO VALUE</span>
          <span className="font-display tracking-wider text-3xl text-dim leading-none">{formatINR(total_current)}</span>
          <span className={`font-mono text-sm font-bold tabular-nums ${isGain ? 'text-gain' : 'text-loss'}`}>
            {isGain ? '▲' : '▼'} {formatINR(Math.abs(total_pnl ?? 0))} ({formatPct(total_pnl_pct)})
          </span>
        </div>
        <div className="text-[10px] text-muted font-mono uppercase tracking-[0.15em]">
          {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}
        </div>
      </div>

      {/* Stat panels grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-1 mb-1">
        <StatPanel
          label="INVESTED"
          value={formatINR(total_invested)}
        />
        <StatPanel
          label="UNREALISED P&L"
          value={formatPct(total_pnl_pct)}
          valueClass={isGain ? 'text-gain' : 'text-loss'}
          sub={formatINR(total_pnl)}
        />
        <StatPanel
          label="TODAY'S CHANGE"
          value={dayChange != null ? formatINR(dayChange) : '—'}
          valueClass={dayChange >= 0 ? 'text-gain' : 'text-loss'}
        />
        <StatPanel
          label="POSITIONS"
          value={holdings?.length ?? 0}
          sub={`${holdings?.filter(h => h.tax?.tax_type === 'LTCG').length ?? 0} LTCG · ${holdings?.filter(h => h.tax?.tax_type === 'STCG').length ?? 0} STCG`}
        />
        <StatPanel
          label="DIVIDEND INCOME"
          value={formatINR(dividend_income || 0)}
          valueClass="text-gain"
          sub="RECORDED CASH FLOW"
        />
      </div>
    </div>
  )
}
