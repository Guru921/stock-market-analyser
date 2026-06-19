import { useState } from 'react'
import TickerAutocomplete from './TickerAutocomplete'

const TODAY = () => new Date().toISOString().split('T')[0]
const field =
  'w-full bg-bg border border-[#1A1A1A] px-2 py-1.5 text-[12px] font-mono text-text tabular-nums focus:outline-none focus:border-accent transition-colors'

const TYPES = [
  { key: 'BUY', label: 'BUY', cls: 'border-gain text-gain' },
  { key: 'SELL', label: 'SELL', cls: 'border-loss text-loss' },
  { key: 'DIVIDEND', label: 'DIV', cls: 'border-bluekey text-bluekey' },
]

/**
 * Quick Add — compact horizontal transaction entry strip.
 * Reuses POST /api/holdings/transaction via the addTransaction prop.
 * Fast path for BUY/SELL/DIVIDEND. For BONUS/SPLIT or charges, use the full modal.
 */
export default function QuickAdd({ onAdd }) {
  const [type, setType] = useState('BUY')
  const [ticker, setTicker] = useState('')
  const [exchange, setExchange] = useState('NSE')
  const [qty, setQty] = useState('')
  const [price, setPrice] = useState('')
  const [date, setDate] = useState(TODAY())
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' }) // kind: ok | err

  const reset = () => {
    setTicker('')
    setQty('')
    setPrice('')
    setDate(TODAY())
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg({ kind: '', text: '' })
    if (!ticker.trim()) return setMsg({ kind: 'err', text: 'TICKER REQUIRED' })
    const q = parseFloat(qty)
    const p = parseFloat(price)
    if (!q || q <= 0) return setMsg({ kind: 'err', text: 'QTY > 0' })
    if (!p || p <= 0) return setMsg({ kind: 'err', text: 'PRICE > 0' })
    if (date > TODAY()) return setMsg({ kind: 'err', text: 'NO FUTURE DATE' })

    setSubmitting(true)
    try {
      await onAdd({
        ticker: ticker.trim().toUpperCase(),
        exchange,
        type,
        quantity: q,
        price: p,
        date,
        broker: '',
        brokerage: 0,
        stt: 0,
        notes: '',
      })
      setMsg({ kind: 'ok', text: `${type} ${q} ${ticker.toUpperCase()} @ ${p} LOGGED` })
      reset()
      // Auto-clear the success line after a moment
      setTimeout(() => setMsg({ kind: '', text: '' }), 3500)
    } catch (err) {
      setMsg({
        kind: 'err',
        text: (err.response?.data?.error || 'SERVER ERROR').toUpperCase(),
      })
    } finally {
      setSubmitting(false)
    }
  }

  const activeType = TYPES.find((t) => t.key === type)

  return (
    <div className="border border-border bg-surface mb-1">
      {/* Header strip */}
      <div className="px-3 py-1.5 border-b border-[#1A1A1A] bg-elevated flex items-center justify-between">
        <span className="text-[10px] text-accent uppercase tracking-[0.22em] font-medium">
          QUICK ADD
        </span>
        <span className="text-[9px] text-muted font-mono uppercase tracking-[0.18em]">
          ENTER ▸ SUBMIT · TAB ▸ NEXT
        </span>
      </div>

      <form onSubmit={submit} className="px-3 py-2 grid grid-cols-12 gap-2 items-end">
        {/* Type segmented control */}
        <div className="col-span-12 md:col-span-3">
          <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">TYPE</label>
          <div className="flex border border-[#1A1A1A]">
            {TYPES.map((t) => {
              const on = t.key === type
              return (
                <button
                  type="button"
                  key={t.key}
                  onClick={() => setType(t.key)}
                  className={`flex-1 py-1.5 text-[11px] font-mono font-bold tracking-widest transition-colors ${
                    on
                      ? `bg-bg ${t.cls} border-b-2`
                      : 'text-muted hover:text-text border-b-2 border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Ticker */}
        <div className="col-span-7 md:col-span-3">
          <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">SECURITY</label>
          <TickerAutocomplete
            value={ticker}
            onChange={setTicker}
            onSelect={(t) => {
              setTicker(t.symbol)
              if (t.exchange) setExchange(t.exchange)
            }}
            className="w-full"
          />
        </div>

        {/* Exchange */}
        <div className="col-span-5 md:col-span-1">
          <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">EXCH</label>
          <select value={exchange} onChange={(e) => setExchange(e.target.value)} className={field}>
            <option>NSE</option>
            <option>BSE</option>
          </select>
        </div>

        {/* Qty */}
        <div className="col-span-4 md:col-span-1">
          <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">QTY</label>
          <input
            type="number"
            step="any"
            min="0"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className={field}
            placeholder="0"
          />
        </div>

        {/* Price */}
        <div className="col-span-4 md:col-span-2">
          <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">PRICE ₹</label>
          <input
            type="number"
            step="any"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={field}
            placeholder="0.00"
          />
        </div>

        {/* Date */}
        <div className="col-span-4 md:col-span-2">
          <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">DATE</label>
          <input
            type="date"
            value={date}
            max={TODAY()}
            onChange={(e) => setDate(e.target.value)}
            className={field}
          />
        </div>

        {/* Submit */}
        <div className="col-span-12">
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 text-[11px] font-mono font-bold uppercase tracking-[0.2em] border-2 transition-colors disabled:opacity-50 ${activeType.cls} hover:bg-elevated`}
            >
              {submitting ? 'LOGGING…' : `[ LOG ${activeType.label} ]`}
            </button>
            <span className="text-[9px] text-muted font-mono uppercase tracking-[0.18em]">
              CHARGES & NOTES → USE FULL [ + ADD STOCK ]
            </span>
            <span className="ml-auto">
              {msg.text && (
                <span
                  className={`text-[10px] font-mono font-bold uppercase tracking-[0.18em] ${
                    msg.kind === 'ok' ? 'text-gain' : 'text-loss'
                  }`}
                >
                  {msg.kind === 'ok' ? '✓' : '✕'} {msg.text}
                </span>
              )}
            </span>
          </div>
        </div>
      </form>
    </div>
  )
}
