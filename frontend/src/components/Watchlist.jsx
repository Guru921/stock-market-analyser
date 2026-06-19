import { useState, useEffect } from 'react'
import axios from 'axios'
import { formatINR, formatPct, pnlClass } from '../utils/formatters'
import TickerAutocomplete from './TickerAutocomplete'

export default function Watchlist() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [form, setForm] = useState({ ticker: '', exchange: 'NSE', target_price: '', notes: '' })
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const res = await axios.get('/api/watchlist')
      setItems(res.data)
    } finally {
      setLoading(false)
    }
  }

  const refresh = async () => {
    setRefreshing(true)
    try {
      await axios.post('/api/watchlist/refresh')
      await load()
    } finally {
      setRefreshing(false)
    }
  }

  const add = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.ticker) return
    setAdding(true)
    try {
      await axios.post('/api/watchlist', {
        ...form,
        target_price: form.target_price ? parseFloat(form.target_price) : null,
      })
      setForm({ ticker: '', exchange: 'NSE', target_price: '', notes: '' })
      await load()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add')
    } finally {
      setAdding(false)
    }
  }

  const remove = async (id) => {
    await axios.delete(`/api/watchlist/${id}`)
    await load()
  }

  useEffect(() => { load() }, [])

  return (
    <div>
      {/* Add form */}
      <div className="bg-surface border border-border rounded-2xl p-5 mb-6">
        <h3 className="text-sm font-medium mb-4">Add to Watchlist</h3>
        <form onSubmit={add} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-64">
            <label className="text-xs text-muted block mb-1">Stock Symbol or Name *</label>
            <TickerAutocomplete
              value={form.ticker}
              onChange={(v) => setForm((f) => ({ ...f, ticker: v }))}
              onSelect={(t) => setForm((f) => ({ ...f, ticker: t.symbol, exchange: t.exchange || 'NSE' }))}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Exchange</label>
            <select
              value={form.exchange}
              onChange={(e) => setForm((f) => ({ ...f, exchange: e.target.value }))}
              className="bg-bg border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
            >
              <option>NSE</option>
              <option>BSE</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Target Price (₹)</label>
            <input
              type="number"
              value={form.target_price}
              onChange={(e) => setForm((f) => ({ ...f, target_price: e.target.value }))}
              placeholder="3000"
              className="bg-bg border border-border rounded-lg px-3 py-2 text-sm w-32 focus:outline-none focus:border-accent"
            />
          </div>
          <div className="flex-1 min-w-48">
            <label className="text-xs text-muted block mb-1">Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Why watching this stock"
              className="w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="px-4 py-2 bg-accent text-bg text-sm font-semibold uppercase tracking-widest hover:bg-accent2 disabled:opacity-50"
          >
            {adding ? 'Adding…' : '+ Add'}
          </button>
          {error && <p className="text-loss text-xs w-full">{error}</p>}
        </form>
      </div>

      {/* Refresh + table */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-muted">{items.length} stock{items.length !== 1 ? 's' : ''} on watchlist</span>
        <button
          onClick={refresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border text-xs hover:bg-surface transition-colors disabled:opacity-50"
        >
          <span className={refreshing ? 'animate-spin' : ''}>⟳</span>
          {refreshing ? 'Refreshing…' : 'Refresh Prices'}
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted text-sm">Loading…</div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-muted text-sm">
          No stocks on watchlist yet. Add stocks you're researching above.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface">
                {['Ticker', 'Exchange', 'Price', 'Day %', 'Target', 'Notes', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const near = item.target_price && item.current_price
                  ? Math.abs(item.current_price - item.target_price) / item.target_price < 0.05
                  : false
                return (
                  <tr key={item.id} className="border-b border-border hover:bg-surface transition-colors">
                    <td className="px-4 py-3 font-medium">{item.ticker}</td>
                    <td className="px-4 py-3 text-muted text-xs">{item.exchange}</td>
                    <td className="px-4 py-3">
                      {item.current_price ? formatINR(item.current_price) : '—'}
                    </td>
                    <td className={`px-4 py-3 ${item.change_pct != null ? pnlClass(item.change_pct) : 'text-muted'}`}>
                      {item.change_pct != null ? formatPct(item.change_pct) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {item.target_price ? (
                        <span className={near ? 'text-gain font-medium' : ''}>
                          {formatINR(item.target_price)}
                          {near && ' ⚡'}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-muted text-xs max-w-xs truncate">
                      {item.notes || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => remove(item.id)}
                        className="text-muted hover:text-loss transition-colors text-xs px-2 py-1 rounded hover:bg-red-900/20"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
