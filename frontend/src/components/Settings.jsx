import { useState } from 'react'
import axios from 'axios'

const DB_PATH = 'portfolio.db (in app working directory)'
const APP_VERSION = '0.1.0-beta'

export default function Settings() {
  const [clearing, setClearing] = useState(false)
  const [clearConfirm, setClearConfirm] = useState(false)
  const [cleared, setCleared] = useState(false)

  const handleClearAll = async () => {
    setClearing(true)
    try {
      await axios.delete('/api/holdings/all')
      setCleared(true)
    } catch {
      alert('Clear failed — check backend.')
    } finally {
      setClearing(false)
      setClearConfirm(false)
    }
  }

  return (
    <div className="max-w-lg">
      {/* Section: Data */}
      <div className="border border-border mb-1">
        <div className="bg-elevated border-b border-border px-4 py-2">
          <span className="text-[10px] text-accent uppercase tracking-[0.2em] font-bold">DATA STORAGE</span>
        </div>
        <div className="p-4 flex flex-col gap-3">
          <div>
            <div className="text-[9px] text-muted uppercase tracking-widest mb-1">DATABASE FILE</div>
            <div className="bg-bg border border-border px-3 py-2 font-mono text-[11px] text-text">{DB_PATH}</div>
            <div className="text-[9px] text-muted mt-1">Your data never leaves this machine. No cloud sync. No account.</div>
          </div>
        </div>
      </div>

      {/* Section: Danger Zone */}
      <div className="border border-loss mb-1">
        <div className="bg-elevated border-b border-loss px-4 py-2">
          <span className="text-[10px] text-loss uppercase tracking-[0.2em] font-bold">DANGER ZONE</span>
        </div>
        <div className="p-4 flex flex-col gap-3">
          <div>
            <div className="text-[9px] text-muted uppercase tracking-widest mb-1">CLEAR ALL DATA</div>
            <div className="text-[11px] text-muted font-mono mb-2">
              Permanently deletes all holdings, transactions, and snapshots. This cannot be undone. Export your data first.
            </div>
            {cleared ? (
              <div className="text-[11px] font-mono text-gain">✓ ALL DATA CLEARED</div>
            ) : !clearConfirm ? (
              <button
                onClick={() => setClearConfirm(true)}
                className="border border-loss text-loss text-[11px] font-mono uppercase px-3 py-1.5 hover:bg-loss hover:text-bg transition-colors"
              >
                [ CLEAR ALL DATA ]
              </button>
            ) : (
              <div className="flex gap-2 items-center">
                <span className="text-[10px] text-loss font-mono uppercase">CONFIRM?</span>
                <button
                  onClick={handleClearAll}
                  disabled={clearing}
                  className="bg-loss text-bg text-[11px] font-mono font-bold uppercase px-3 py-1.5 hover:bg-red-700 transition-colors disabled:opacity-40"
                >
                  {clearing ? '[ CLEARING… ]' : '[ YES, DELETE EVERYTHING ]'}
                </button>
                <button
                  onClick={() => setClearConfirm(false)}
                  className="border border-border text-muted text-[11px] font-mono uppercase px-3 py-1.5 hover:text-text"
                >
                  [ CANCEL ]
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section: About */}
      <div className="border border-border">
        <div className="bg-elevated border-b border-border px-4 py-2">
          <span className="text-[10px] text-accent uppercase tracking-[0.2em] font-bold">ABOUT</span>
        </div>
        <div className="p-4 flex flex-col gap-2">
          <div className="flex justify-between text-[11px] font-mono">
            <span className="text-muted uppercase tracking-widest">VERSION</span>
            <span className="text-text">{APP_VERSION}</span>
          </div>
          <div className="flex justify-between text-[11px] font-mono">
            <span className="text-muted uppercase tracking-widest">PRICE DATA</span>
            <span className="text-text">Yahoo Finance (NSE/BSE)</span>
          </div>
          <div className="flex justify-between text-[11px] font-mono">
            <span className="text-muted uppercase tracking-widest">TAX RATES</span>
            <span className="text-text">LTCG 12.5% · STCG 20% (Budget 2024)</span>
          </div>
          <div className="border-t border-border mt-2 pt-2 text-[10px] text-muted font-mono leading-relaxed">
            DISCLAIMER: This is a personal tracking tool, not investment advice. All calculations
            are estimates. Consult a qualified tax advisor for ITR filing.
          </div>
        </div>
      </div>
    </div>
  )
}
