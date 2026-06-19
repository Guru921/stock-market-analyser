import { useState, useEffect } from 'react'
import TickerAutocomplete from './TickerAutocomplete'

const TODAY = new Date().toISOString().split('T')[0]
const field = 'w-full bg-bg border border-border px-3 py-2 text-sm font-mono text-text focus:outline-none focus:border-accent'

export default function AddStockModal({ onClose, onAdd }) {
  const [form, setForm] = useState({
    ticker: '', exchange: 'NSE', type: 'BUY',
    quantity: '', price: '', date: TODAY,
    broker: '', brokerage: '', stt: '', notes: '',
    asset_type: 'STOCK', sector: 'Unclassified',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.ticker) return setError('TICKER IS REQUIRED')
    if (!form.quantity || parseFloat(form.quantity) <= 0) return setError('QUANTITY MUST BE > 0')
    if (!form.price || parseFloat(form.price) <= 0) return setError('PRICE MUST BE > 0')
    if (form.date > TODAY) return setError('DATE CANNOT BE IN THE FUTURE')
    setSubmitting(true)
    try {
      await onAdd({
        ...form,
        quantity: parseFloat(form.quantity),
        price: parseFloat(form.price),
        brokerage: parseFloat(form.brokerage || 0),
        stt: parseFloat(form.stt || 0),
      })
      onClose()
    } catch (err) {
      setError(err.response?.data?.error || 'SERVER ERROR — CHECK BACKEND')
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-bg border border-border w-full max-w-md">
        {/* Header */}
        <div className="border-b border-border px-4 py-2 flex items-center justify-between bg-elevated">
          <span className="text-[10px] text-accent font-mono uppercase tracking-[0.2em] font-bold">ADD TRANSACTION</span>
          <button onClick={onClose} className="text-muted hover:text-text font-mono text-sm">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-3">
          {/* Ticker */}
          <div>
            <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">SECURITY *</label>
            <TickerAutocomplete
              value={form.ticker}
              onChange={(v) => setForm((f) => ({ ...f, ticker: v }))}
              onSelect={(t) => setForm((f) => ({ ...f, ticker: t.symbol, exchange: t.exchange || 'NSE' }))}
              className="w-full"
            />
          </div>

          {/* Exchange + Type */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">EXCHANGE</label>
              <select value={form.exchange} onChange={set('exchange')} className={field}>
                <option>NSE</option>
                <option>BSE</option>
              </select>
            </div>
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">TYPE</label>
              <select value={form.type} onChange={set('type')} className={field}>
                <option>BUY</option>
                <option>SELL</option>
                <option>DIVIDEND</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">ASSET TYPE</label>
              <select value={form.asset_type} onChange={set('asset_type')} className={field}>
                <option value="STOCK">STOCK</option><option value="ETF">ETF</option><option value="MUTUAL_FUND">MUTUAL FUND</option>
              </select>
            </div>
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">SECTOR</label>
              <input value={form.sector} onChange={set('sector')} placeholder="Banking, IT, Index…" className={field} />
            </div>
          </div>

          {/* Qty + Price */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">QUANTITY *</label>
              <input type="number" min="0.001" step="0.001" value={form.quantity} onChange={set('quantity')} placeholder="10" className={field} />
            </div>
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">{form.type === 'DIVIDEND' ? 'DIVIDEND / UNIT (₹) *' : 'PRICE (₹) *'}</label>
              <input type="number" min="0.01" step="0.01" value={form.price} onChange={set('price')} placeholder="2500.00" className={field} />
            </div>
          </div>

          {/* Date + Broker */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">DATE *</label>
              <input type="date" max={TODAY} value={form.date} onChange={set('date')} className={field} />
            </div>
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">BROKER</label>
              <input value={form.broker} onChange={set('broker')} placeholder="Zerodha, Groww…" className={field} />
            </div>
          </div>

          {/* Brokerage + STT */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">BROKERAGE (₹)</label>
              <input type="number" min="0" step="0.01" value={form.brokerage} onChange={set('brokerage')} placeholder="0" className={field} />
            </div>
            <div>
              <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">STT (₹)</label>
              <input type="number" min="0" step="0.01" value={form.stt} onChange={set('stt')} placeholder="0" className={field} />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[9px] text-accent uppercase tracking-widest block mb-1">NOTES</label>
            <input value={form.notes} onChange={set('notes')} placeholder="Optional" className={field} />
          </div>

          {error && (
            <div className="border border-loss px-3 py-1.5 text-[11px] font-mono text-loss uppercase">
              ✕ {error}
            </div>
          )}

          <div className="flex gap-2 mt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 border border-border text-[11px] font-mono uppercase tracking-widest text-muted hover:text-text hover:border-text transition-colors"
            >
              [ CANCEL ]
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2 bg-accent text-bg text-[11px] font-mono font-bold uppercase tracking-widest hover:bg-orange-500 transition-colors disabled:opacity-40"
            >
              {submitting ? '[ SAVING… ]' : '[ ADD TRANSACTION ]'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
