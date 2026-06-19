import { useState, useEffect, useMemo } from 'react'
import axios from 'axios'
import { formatINR, formatDate } from '../utils/formatters'

export default function TransactionHistory() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [brokerFilter, setBrokerFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sortCol, setSortCol] = useState('date')
  const [sortDir, setSortDir] = useState('desc')
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await axios.get('/api/transactions')
      // Returns all transactions regardless of whether the position is still open.
      setTransactions(Array.isArray(res.data) ? res.data : [])
    } catch {
      setTransactions([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const brokers = useMemo(() => {
    const all = [...new Set(transactions.map((t) => t.broker).filter(Boolean))]
    return all.sort()
  }, [transactions])

  const sorted = useMemo(() => {
    let rows = [...transactions]
    if (filter) rows = rows.filter((r) => r.ticker.includes(filter.toUpperCase()))
    if (typeFilter !== 'ALL') rows = rows.filter((r) => r.type === typeFilter)
    if (brokerFilter) rows = rows.filter((r) => r.broker === brokerFilter)
    if (dateFrom) rows = rows.filter((r) => r.date >= dateFrom)
    if (dateTo) rows = rows.filter((r) => r.date <= dateTo)
    rows.sort((a, b) => {
      let av = a[sortCol], bv = b[sortCol]
      if (typeof av === 'string') { av = av.toLowerCase(); bv = bv.toLowerCase() }
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return rows
  }, [transactions, filter, typeFilter, brokerFilter, dateFrom, dateTo, sortCol, sortDir])

  const sort = (col) => {
    if (col === sortCol) setSortDir((d) => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('asc') }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`/api/transactions/${id}`)
      setTransactions((prev) => prev.filter((t) => t.id !== id))
    } catch {
      alert('Failed to delete transaction.')
    }
    setDeleteConfirm(null)
  }

  const inputCls = 'bg-bg border border-border px-2 py-1 text-[11px] font-mono text-text focus:outline-none focus:border-accent placeholder:text-muted uppercase'

  if (loading) return (
    <div className="border border-border bg-surface p-8 text-center text-[11px] text-muted font-mono uppercase tracking-widest">
      LOADING TRANSACTIONS…
    </div>
  )

  return (
    <div>
      {/* Filter bar */}
      <div className="border border-border bg-elevated px-3 py-2 flex flex-wrap gap-2 items-center mb-1">
        <span className="text-[10px] text-accent uppercase tracking-[0.2em] font-bold shrink-0">FILTERS</span>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="TICKER…"
          className={`${inputCls} w-24`}
        />
        <div className="flex gap-1">
          {['ALL', 'BUY', 'SELL'].map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase transition-colors border ${
                typeFilter === t
                  ? 'border-accent bg-accent text-bg'
                  : 'border-border text-muted hover:text-text'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        {brokers.length > 0 && (
          <select
            value={brokerFilter}
            onChange={(e) => setBrokerFilter(e.target.value)}
            className={`${inputCls} w-28`}
          >
            <option value="">ALL BROKERS</option>
            {brokers.map((b) => <option key={b}>{b}</option>)}
          </select>
        )}
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={`${inputCls} w-32 normal-case`} />
        <span className="text-muted text-[10px]">→</span>
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={`${inputCls} w-32 normal-case`} />
        <span className="text-[10px] text-muted ml-auto">{sorted.length} RECORDS</span>
      </div>

      {sorted.length === 0 ? (
        <div className="border border-border bg-surface p-8 text-center text-[11px] text-muted font-mono uppercase tracking-widest">
          NO TRANSACTIONS FOUND
        </div>
      ) : (
        <div className="border border-border overflow-x-auto">
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="border-b border-border bg-elevated">
                {[
                  ['date', 'DATE'],
                  ['ticker', 'TICKER'],
                  ['type', 'TYPE'],
                  ['quantity', 'QTY'],
                  ['price', 'PRICE'],
                  [null, 'GROSS'],
                  ['brokerage', 'BROK'],
                  ['stt', 'STT'],
                  [null, 'BROKER'],
                  [null, 'NOTES'],
                ].map(([col, label]) => (
                  <th
                    key={label}
                    onClick={col ? () => sort(col) : undefined}
                    className={`px-3 py-2 text-left text-[10px] text-accent uppercase tracking-[0.15em] font-medium whitespace-nowrap ${col ? 'cursor-pointer hover:text-text' : ''}`}
                  >
                    {label}
                    {col && sortCol === col && <span className="ml-1">{sortDir === 'asc' ? '▲' : '▼'}</span>}
                  </th>
                ))}
                <th className="px-3 py-2 w-6" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((t, i) => (
                <tr
                  key={t.id}
                  className={`border-b border-border ${i % 2 === 0 ? 'bg-surface' : 'bg-bg'} hover:bg-elevated transition-colors`}
                >
                  <td className="px-3 py-2 text-muted">{formatDate(t.date)}</td>
                  <td className="px-3 py-2 font-bold text-text">{t.ticker}</td>
                  <td className="px-3 py-2">
                    <span className={`px-1.5 py-0.5 text-[9px] font-bold tracking-widest border ${
                      t.type === 'BUY' ? 'border-gain text-gain' : 'border-loss text-loss'
                    }`}>{t.type}</span>
                  </td>
                  <td className="px-3 py-2 text-dim">{t.quantity}</td>
                  <td className="px-3 py-2 text-text">{formatINR(t.price)}</td>
                  <td className="px-3 py-2 text-text">{formatINR(t.quantity * t.price)}</td>
                  <td className="px-3 py-2 text-muted">{t.brokerage ? formatINR(t.brokerage) : '—'}</td>
                  <td className="px-3 py-2 text-muted">{t.stt ? formatINR(t.stt) : '—'}</td>
                  <td className="px-3 py-2 text-muted">{t.broker || '—'}</td>
                  <td className="px-3 py-2 text-muted max-w-36 truncate">{t.notes || '—'}</td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => setDeleteConfirm(t.id)}
                      className="text-muted hover:text-loss transition-colors"
                    >✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-bg border border-border p-5 max-w-xs w-full">
            <div className="text-[10px] text-accent font-mono uppercase tracking-[0.2em] mb-2">CONFIRM DELETE</div>
            <p className="text-[11px] font-mono text-muted mb-4">This transaction will be deleted and the holding will be recalculated. Cannot be undone.</p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-1.5 border border-border text-[11px] font-mono uppercase text-muted hover:text-text"
              >[ CANCEL ]</button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 py-1.5 bg-loss text-white text-[11px] font-mono font-bold uppercase"
              >[ DELETE ]</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
