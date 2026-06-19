import { useState } from 'react'
import { formatINR, formatPct, pnlClass, holdingPeriod } from '../utils/formatters'

const COL = [
  { key: 'ticker', label: 'SECURITY' },
  { key: 'quantity', label: 'QTY' },
  { key: 'avg_buy_price', label: 'AVG COST' },
  { key: 'current_price', label: 'LAST PX' },
  { key: 'invested_value', label: 'COST BASIS' },
  { key: 'current_value', label: 'MKT VALUE' },
  { key: 'unrealised_pnl', label: 'UNRL PNL' },
  { key: 'pnl_pct', label: 'RET%' },
  { key: 'change_pct', label: 'DAY%' },
  { key: 'first_buy_date', label: 'HELD' },
  { key: 'tax', label: 'CLASS' },
]

export default function HoldingsTable({ holdings, onDelete, onRowClick }) {
  const [sort, setSort] = useState({ key: 'current_value', dir: 'desc' })
  const [hover, setHover] = useState(null)
  const [search, setSearch] = useState('')

  if (!holdings?.length) {
    return (
      <div className="border border-border bg-surface p-8 text-center">
        <div className="text-accent text-xs uppercase tracking-[0.2em] mb-2">NO POSITIONS</div>
        <div className="text-muted text-xs">Add your first stock to begin tracking.</div>
      </div>
    )
  }

  const filtered = search
    ? holdings.filter((h) => h.ticker.includes(search.toUpperCase()))
    : holdings

  const sorted = [...filtered].sort((a, b) => {
    const av = a[sort.key]
    const bv = b[sort.key]
    if (av == null) return 1
    if (bv == null) return -1
    return sort.dir === 'asc' ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1)
  })

  const toggle = (key) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))

  return (
    <div className="border border-border overflow-x-auto">
      {/* Table header bar */}
      <div className="bg-elevated border-b border-border px-3 py-1 flex items-center justify-between gap-3">
        <span className="text-[10px] text-accent uppercase tracking-[0.2em] font-medium shrink-0">EQUITY HOLDINGS</span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="FILTER TICKER…"
          className="bg-bg border border-border px-2 py-0.5 text-[11px] font-mono text-text focus:outline-none focus:border-accent w-32 uppercase placeholder:text-muted"
        />
        <span className="text-[10px] text-muted shrink-0">{sorted.length}/{holdings.length} POSITIONS</span>
      </div>
      <table className="w-full text-xs font-mono">
        <thead>
          <tr className="bg-elevated border-b border-border">
            {COL.map((c) => (
              <th
                key={c.key}
                onClick={() => toggle(c.key)}
                className="px-3 py-2 text-left text-[10px] text-accent uppercase tracking-[0.15em] font-medium cursor-pointer select-none hover:text-text transition-colors whitespace-nowrap"
              >
                {c.label}
                {sort.key === c.key && (
                  <span className="ml-1 text-accent">{sort.dir === 'asc' ? '▲' : '▼'}</span>
                )}
              </th>
            ))}
            <th className="px-3 py-2 w-6" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((h, i) => (
            <tr
              key={h.id}
              className={`border-b border-border cursor-pointer transition-colors ${
                hover === h.id ? 'bg-elevated' : i % 2 === 0 ? 'bg-surface' : 'bg-bg'
              }`}
              onMouseEnter={() => setHover(h.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onRowClick?.(h)}
            >
              <td className="px-3 py-2">
                <span className="text-text font-bold">{h.ticker}</span>
                <span className="text-muted ml-2 text-[10px]">{h.exchange}{h.broker ? ` · ${h.broker}` : ''}</span>
              </td>
              <td className="px-3 py-2 text-dim">{h.quantity}</td>
              <td className="px-3 py-2 text-dim">{formatINR(h.avg_buy_price)}</td>
              <td className="px-3 py-2 text-text font-medium">{formatINR(h.current_price)}</td>
              <td className="px-3 py-2 text-muted">{formatINR(h.invested_value)}</td>
              <td className="px-3 py-2 text-text">{formatINR(h.current_value)}</td>
              <td className={`px-3 py-2 font-bold ${pnlClass(h.unrealised_pnl)}`}>
                {formatINR(h.unrealised_pnl)}
              </td>
              <td className={`px-3 py-2 font-bold ${pnlClass(h.pnl_pct)}`}>
                {formatPct(h.pnl_pct)}
              </td>
              <td className={`px-3 py-2 ${pnlClass(h.change_pct)}`}>
                {formatPct(h.change_pct)}
              </td>
              <td className="px-3 py-2 text-muted text-[10px]">{holdingPeriod(h.first_buy_date)}</td>
              <td className="px-3 py-2">
                <span
                  className={`px-1.5 py-0.5 text-[9px] font-bold tracking-widest border ${
                    h.tax?.tax_type === 'LTCG'
                      ? 'border-gain text-gain'
                      : 'border-accent text-accent'
                  }`}
                >
                  {h.tax?.tax_type || '—'}
                </span>
              </td>
              <td className="px-3 py-2">
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(h.id) }}
                  className="text-muted hover:text-loss transition-colors text-[10px] px-1"
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
