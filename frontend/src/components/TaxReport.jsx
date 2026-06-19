import { useState, useEffect } from 'react'
import axios from 'axios'
import { formatINR, formatDate } from '../utils/formatters'

export default function TaxReport() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('unrealised')

  useEffect(() => {
    axios.get('/api/analytics/tax/report')
      .then((r) => setReport(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-16 text-muted text-sm">Loading tax data…</div>
  if (!report) return <div className="text-center py-16 text-muted text-sm">Failed to load tax report.</div>

  const s = report.summary

  return (
    <div className="space-y-6">
      {/* FY Summary */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h3 className="text-sm font-medium mb-4">
          Tax Summary — {report.fy}
          <span className="text-xs text-muted ml-2 font-normal">(unrealised gains only — no event triggered)</span>
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ['LTCG Gains', formatINR(s.total_ltcg), s.total_ltcg >= 0],
            ['STCG Gains', formatINR(s.total_stcg), s.total_stcg >= 0],
            ['LTCG Exemption Used', formatINR(s.ltcg_exemption_used), true],
            ['Est. Total Tax', formatINR(s.total_tax_estimate), null],
          ].map(([label, value, pos]) => (
            <div key={label} className="bg-bg rounded-lg p-4">
              <div className="text-xs text-muted">{label}</div>
              <div className={`text-xl font-semibold mt-1 ${
                pos === null ? 'text-white' : pos ? 'text-gain' : 'text-loss'
              }`}>{value}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-xs text-muted">
          <div>LTCG Tax @ 12.5%: <span className="text-white">{formatINR(s.ltcg_tax_estimate)}</span></div>
          <div>STCG Tax @ 20%: <span className="text-white">{formatINR(s.stcg_tax_estimate)}</span></div>
        </div>
        <p className="text-xs text-muted mt-3 border-t border-border pt-3">
          ₹1,25,000 LTCG exemption per FY. LTCG = held ≥12 months. STCG = held &lt;12 months.
          Consult a CA for actual tax liability.
        </p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 border-b border-border">
        {['unrealised', 'realised'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm capitalize border-b-2 transition-colors ${
              tab === t ? 'border-accent text-white' : 'border-transparent text-muted hover:text-white'
            }`}
          >
            {t} Gains
          </button>
        ))}
      </div>

      {/* Unrealised table */}
      {tab === 'unrealised' && (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface">
                {['Ticker', 'Qty', 'Avg Cost', 'Current Price', 'Gain/Loss', 'Type', 'First Buy'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.unrealised.map((r) => (
                <tr key={r.ticker} className="border-b border-border hover:bg-surface transition-colors">
                  <td className="px-4 py-3 font-medium">{r.ticker}</td>
                  <td className="px-4 py-3">{r.quantity}</td>
                  <td className="px-4 py-3">{formatINR(r.avg_buy_price)}</td>
                  <td className="px-4 py-3">{r.current_price ? formatINR(r.current_price) : '—'}</td>
                  <td className={`px-4 py-3 font-medium ${r.gain >= 0 ? 'text-gain' : 'text-loss'}`}>
                    {formatINR(r.gain)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      r.tax_type === 'LTCG' ? 'bg-blue-900/30 text-blue-400' : 'bg-yellow-900/30 text-yellow-400'
                    }`}>{r.tax_type}</span>
                  </td>
                  <td className="px-4 py-3 text-muted text-xs">{r.first_buy_date ? formatDate(r.first_buy_date) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Realised table */}
      {tab === 'realised' && (
        report.realised.length === 0 ? (
          <div className="text-center py-12 text-muted text-sm">No realised gains yet (no SELL transactions).</div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface">
                  {['Date', 'Ticker', 'Qty', 'Sell Price', 'Avg Cost', 'Gain/Loss', 'Type'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs text-muted uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.realised.map((r, i) => (
                  <tr key={i} className="border-b border-border hover:bg-surface transition-colors">
                    <td className="px-4 py-3 text-muted text-xs">{formatDate(r.date)}</td>
                    <td className="px-4 py-3 font-medium">{r.ticker}</td>
                    <td className="px-4 py-3">{r.quantity}</td>
                    <td className="px-4 py-3">{formatINR(r.sell_price)}</td>
                    <td className="px-4 py-3">{formatINR(r.avg_cost)}</td>
                    <td className={`px-4 py-3 font-medium ${r.gain >= 0 ? 'text-gain' : 'text-loss'}`}>
                      {formatINR(r.gain)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        r.tax_type === 'LTCG' ? 'bg-blue-900/30 text-blue-400' : 'bg-yellow-900/30 text-yellow-400'
                      }`}>{r.tax_type}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  )
}
