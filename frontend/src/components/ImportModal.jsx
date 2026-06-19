import { useState } from 'react'
import axios from 'axios'

/**
 * Zerodha Tradebook CSV importer.
 *
 * Two-step flow: PREVIEW → COMMIT.
 * Preview shows what will be imported, what will be skipped as duplicate
 * (matched on Zerodha's trade_id), and what was rejected during parse.
 * The DB is only touched after the user clicks COMMIT.
 */
export default function ImportModal({ onClose, onImported }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [committing, setCommitting] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const handleFile = (e) => {
    setFile(e.target.files?.[0] || null)
    setPreview(null)
    setError('')
    setResult(null)
  }

  const runPreview = async () => {
    if (!file) return
    setPreviewing(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await axios.post('/api/import/zerodha/preview', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setPreview(res.data)
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Preview failed.')
    } finally {
      setPreviewing(false)
    }
  }

  const runCommit = async () => {
    if (!file) return
    setCommitting(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await axios.post('/api/import/zerodha/commit', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setResult(res.data)
      if (onImported) await onImported()
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Import failed.')
    } finally {
      setCommitting(false)
    }
  }

  const close = () => {
    if (committing || previewing) return
    onClose?.()
  }

  return (
    <div
      className="fixed inset-0 bg-black/80 z-50 flex items-start justify-center pt-12 px-4 overflow-y-auto"
      onClick={close}
    >
      <div
        className="bg-surface border border-border w-full max-w-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-elevated border-b border-border px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-display text-xl tracking-wider text-dim">IMPORT FROM ZERODHA</span>
            <span className="text-[9px] text-muted font-mono uppercase tracking-widest">CSV TRADEBOOK</span>
          </div>
          <button
            onClick={close}
            disabled={committing || previewing}
            className="text-muted hover:text-text font-mono text-sm disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          {/* Instructions */}
          {!result && (
            <div className="border border-accent/40 bg-accent/5 p-3">
              <div className="text-[10px] text-accent font-mono uppercase tracking-widest font-bold mb-1">
                USE THE TRADEBOOK · NOT THE HOLDINGS CSV
              </div>
              <div className="text-[11px] text-dim font-mono leading-relaxed">
                In Zerodha Console: <span className="text-accent">Reports → Tradebook → Download CSV</span>.
                The Holdings CSV has no trade dates and cannot calculate LTCG/STCG.
              </div>
              <div className="text-[10px] text-muted font-mono mt-2">
                Charges (brokerage, STT) are NOT in this export. They are set to 0 — you can edit per-transaction later.
                Only equity (EQ) trades are imported in V1; F&O / currency / commodity rows are skipped.
              </div>
            </div>
          )}

          {/* File picker */}
          {!result && (
            <div className="flex items-center gap-3">
              <label className="border border-border bg-bg text-[11px] font-mono uppercase tracking-widest px-3 py-2 cursor-pointer hover:border-accent text-dim">
                [ CHOOSE CSV ]
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
              </label>
              <span className="text-[11px] font-mono text-muted truncate flex-1">
                {file ? file.name : 'No file selected.'}
              </span>
              <button
                onClick={runPreview}
                disabled={!file || previewing}
                className="border border-accent text-accent text-[11px] font-mono uppercase tracking-widest px-3 py-2 hover:bg-accent hover:text-bg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {previewing ? '[ PARSING… ]' : '[ PREVIEW ]'}
              </button>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="border border-loss bg-loss/10 p-3 text-[11px] font-mono text-loss leading-relaxed">
              ✕ {error}
            </div>
          )}

          {/* Preview */}
          {preview && !result && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <Stat label="NEW TRADES" value={preview.totals.new} color="gain" />
                <Stat label="DUPLICATES" value={preview.totals.duplicates} color="muted" />
                <Stat label="SKIPPED" value={preview.totals.skipped} color={preview.totals.skipped ? 'loss' : 'muted'} />
              </div>

              {/* Per-ticker rollup */}
              {preview.summary?.length > 0 && (
                <div className="border border-border">
                  <div className="bg-elevated border-b border-border px-3 py-1.5 text-[9px] text-accent font-mono uppercase tracking-widest font-bold">
                    NET POSITION CHANGES ({preview.summary.length} TICKER{preview.summary.length !== 1 ? 'S' : ''})
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-[11px] font-mono">
                      <thead className="bg-bg sticky top-0">
                        <tr className="text-[9px] text-muted uppercase tracking-widest">
                          <th className="text-left px-3 py-1 font-normal">TICKER</th>
                          <th className="text-right px-3 py-1 font-normal">BUY QTY</th>
                          <th className="text-right px-3 py-1 font-normal">SELL QTY</th>
                          <th className="text-right px-3 py-1 font-normal">NET</th>
                          <th className="text-right px-3 py-1 font-normal">AVG BUY ₹</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.summary.map((s) => (
                          <tr key={`${s.ticker}-${s.exchange}`} className="border-t border-border/40">
                            <td className="px-3 py-1 text-dim">{s.ticker} <span className="text-muted">·{s.exchange}</span></td>
                            <td className="px-3 py-1 text-right text-gain">{s.buy_qty}</td>
                            <td className="px-3 py-1 text-right text-loss">{s.sell_qty || '—'}</td>
                            <td className="px-3 py-1 text-right text-dim">{s.net_qty}</td>
                            <td className="px-3 py-1 text-right tabular-nums text-dim">
                              {s.avg_buy_price ? s.avg_buy_price.toFixed(2) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Warnings list */}
              {preview.warnings?.length > 0 && (
                <div className="border border-loss/40">
                  <div className="bg-elevated border-b border-loss/40 px-3 py-1.5 text-[9px] text-loss font-mono uppercase tracking-widest font-bold">
                    SKIPPED ROWS ({preview.warnings.length})
                  </div>
                  <div className="max-h-32 overflow-y-auto p-2 text-[10px] font-mono text-muted">
                    {preview.warnings.slice(0, 50).map((w, i) => (
                      <div key={i}>row {w.row}: {w.reason}</div>
                    ))}
                    {preview.warnings.length > 50 && (
                      <div className="italic">…{preview.warnings.length - 50} more</div>
                    )}
                  </div>
                </div>
              )}

              {/* Commit */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
                <div className="text-[10px] text-muted font-mono">
                  This will insert {preview.totals.new} transaction{preview.totals.new !== 1 ? 's' : ''} and rebuild the affected holdings.
                </div>
                <button
                  onClick={runCommit}
                  disabled={committing || preview.totals.new === 0}
                  className="bg-accent text-bg text-[11px] font-mono font-bold uppercase tracking-widest px-4 py-2 hover:bg-orange-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {committing ? '[ IMPORTING… ]' : `[ COMMIT ${preview.totals.new} TRADE${preview.totals.new !== 1 ? 'S' : ''} ]`}
                </button>
              </div>
            </div>
          )}

          {/* Result */}
          {result && (
            <div className="flex flex-col gap-3">
              <div className="border border-gain bg-gain/10 p-4">
                <div className="font-display text-2xl tracking-wider text-gain mb-1">
                  ✓ IMPORTED {result.imported}
                </div>
                <div className="text-[11px] font-mono text-dim">{result.message}</div>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <Stat label="IMPORTED" value={result.imported} color="gain" />
                <Stat label="DUPLICATES" value={result.duplicates} color="muted" />
                <Stat label="SKIPPED" value={result.skipped} color={result.skipped ? 'loss' : 'muted'} />
              </div>

              {/* Orphan SELL warnings — sells imported without matching buys in DB */}
              {result.orphan_warnings?.length > 0 && (
                <div className="border border-accent bg-accent/10 p-3">
                  <div className="text-[10px] text-accent font-mono uppercase tracking-widest font-bold mb-2">
                    ⚠ {result.orphan_warnings.length} TICKER{result.orphan_warnings.length !== 1 ? 'S' : ''} NEED ATTENTION
                  </div>
                  <ul className="text-[11px] font-mono text-dim leading-relaxed space-y-1">
                    {result.orphan_warnings.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Per-ticker net positions */}
              {result.holdings_rebuilt?.length > 0 && (
                <div className="border border-border">
                  <div className="bg-elevated border-b border-border px-3 py-1.5 text-[9px] text-accent font-mono uppercase tracking-widest font-bold">
                    POSITIONS REBUILT
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-[11px] font-mono">
                      <thead className="bg-bg sticky top-0">
                        <tr className="text-[9px] text-muted uppercase tracking-widest">
                          <th className="text-left px-3 py-1 font-normal">TICKER</th>
                          <th className="text-right px-3 py-1 font-normal">BUY</th>
                          <th className="text-right px-3 py-1 font-normal">SELL</th>
                          <th className="text-right px-3 py-1 font-normal">NET</th>
                          <th className="text-right px-3 py-1 font-normal">AVG ₹</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.holdings_rebuilt.map((h) => {
                          const flagged = h.warning || h.net_qty < 0
                          return (
                            <tr key={h.ticker} className={`border-t border-border/40 ${flagged ? 'bg-accent/5' : ''}`}>
                              <td className="px-3 py-1 text-dim">
                                {h.ticker} <span className="text-muted">·{h.exchange}</span>
                              </td>
                              <td className="px-3 py-1 text-right text-gain">{h.buy_qty || '—'}</td>
                              <td className="px-3 py-1 text-right text-loss">{h.sell_qty || '—'}</td>
                              <td className={`px-3 py-1 text-right ${h.net_qty < 0 ? 'text-loss' : h.net_qty === 0 ? 'text-muted' : 'text-dim'}`}>
                                {h.net_qty}
                              </td>
                              <td className="px-3 py-1 text-right tabular-nums text-dim">
                                {h.avg_buy_price ? h.avg_buy_price.toFixed(2) : '—'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <button
                onClick={close}
                className="self-end border border-border text-dim text-[11px] font-mono uppercase tracking-widest px-3 py-1.5 hover:border-accent hover:text-accent"
              >
                [ DONE ]
              </button>
            </div>
          )}

          {/* Coming next */}
          {!result && (
            <div className="text-[9px] font-mono text-muted uppercase tracking-widest pt-2 border-t border-border">
              COMING NEXT: GROWW · UPSTOX · CAS PDF
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, color }) {
  const colorClass = {
    gain: 'text-gain',
    loss: 'text-loss',
    muted: 'text-muted',
  }[color] || 'text-dim'
  return (
    <div className="border border-border bg-bg px-3 py-2">
      <div className="text-[9px] text-muted uppercase tracking-widest">{label}</div>
      <div className={`font-display text-xl tracking-wider ${colorClass}`}>{value}</div>
    </div>
  )
}
