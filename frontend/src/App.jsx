import { useEffect, useState } from 'react'
import Dashboard from './components/Dashboard'
import HoldingsTable from './components/HoldingsTable'
import AddStockModal from './components/AddStockModal'
import PriceRefreshButton from './components/PriceRefreshButton'
import ExportButton from './components/ExportButton'
import AllocationChart from './components/AllocationChart'
import MarketPulse from './components/MarketPulse'
import NavTabs from './components/NavTabs'
import Watchlist from './components/Watchlist'
import StockDetailPanel from './components/StockDetailPanel'
import PortfolioChart from './components/PortfolioChart'
import TaxReport from './components/TaxReport'
import Settings from './components/Settings'
import TransactionHistory from './components/TransactionHistory'
import StatusBar from './components/StatusBar'
import QuickAdd from './components/QuickAdd'
import ImportModal from './components/ImportModal'
import AIAnalyst from './components/AIAnalyst'
import { useHoldings } from './hooks/useHoldings'
import { usePrices } from './hooks/usePrices'

export default function App() {
  const { data, loading, error, fetch, addTransaction, deleteHolding } = useHoldings()
  const { loading: priceLoading, lastUpdated, refreshAll } = usePrices()
  const [showModal, setShowModal] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [activeTab, setActiveTab] = useState('portfolio')
  const [selectedStock, setSelectedStock] = useState(null) // { ticker, exchange }

  useEffect(() => { fetch() }, [fetch])

  const handleRefresh = () => refreshAll(() => fetch())

  const handleDelete = (id) => setDeleteConfirm(id)
  const confirmDelete = async () => {
    if (deleteConfirm) {
      await deleteHolding(deleteConfirm)
      setDeleteConfirm(null)
    }
  }

  const handleRowClick = (holding) => {
    setSelectedStock({ ticker: holding.ticker, exchange: holding.exchange || 'NSE' })
  }

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-bg px-4 py-2 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-accent flex items-center justify-center text-bg font-bold font-mono text-base">
            ₹
          </div>
          <div className="leading-none">
            <h1 className="font-display tracking-[0.16em] text-[22px] text-text leading-none">
              STOCK ANALYSER
            </h1>
            <p className="text-[10px] text-muted font-mono uppercase tracking-[0.18em] mt-1">
              LOCAL-FIRST · PRIVATE · NSE/BSE
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PriceRefreshButton
            loading={priceLoading}
            lastUpdated={lastUpdated}
            onClick={handleRefresh}
          />
          <ExportButton />
          <button
            onClick={() => setShowImport(true)}
            className="font-mono text-[11px] px-3 py-1.5 border border-accent text-accent uppercase tracking-widest hover:bg-accent hover:text-bg transition-colors"
            title="Import Zerodha Tradebook CSV"
          >
            ↑ IMPORT
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="font-mono text-[11px] px-3 py-1.5 bg-accent text-bg font-bold uppercase tracking-widest hover:bg-orange-500 transition-colors"
          >
            + ADD ASSET
          </button>
        </div>
      </header>

      {/* Market Pulse bar */}
      <MarketPulse />

      {/* Nav Tabs */}
      <NavTabs active={activeTab} onChange={setActiveTab} />

      {/* Main */}
      <main className="flex-1 px-6 py-6 max-w-screen-xl mx-auto w-full">
        {error && (
          <div className="mb-4 p-3 bg-red-900/20 border border-loss text-[11px] font-mono text-loss uppercase tracking-wider">
            ✕ {error} — ENSURE BACKEND IS RUNNING ON PORT 5000
          </div>
        )}

        {/* ── Portfolio tab ── */}
        {activeTab === 'portfolio' && (
          loading && !data ? (
            <div className="text-center py-20 text-muted text-sm">Loading portfolio…</div>
          ) : (
            <>
              <Dashboard data={data} />

              <QuickAdd onAdd={async (payload) => { await addTransaction(payload); await fetch() }} />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                <div className="lg:col-span-1">
                  <AllocationChart allocation={data?.allocation} />
                </div>
                <div className="lg:col-span-2 bg-surface border border-border p-4">
                  <div className="text-[10px] text-accent uppercase tracking-[0.2em] mb-3 font-medium">QUICK STATS</div>
                  {data?.holdings?.length ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="border border-border p-2">
                        <p className="text-muted text-[10px] uppercase tracking-widest">POSITIONS</p>
                        <p className="font-mono font-bold text-text">{data.holdings.length}</p>
                      </div>
                      <div className="border border-border p-2">
                        <p className="text-muted text-[10px] uppercase tracking-widest">LTCG ELIGIBLE</p>
                        <p className="font-mono font-bold text-gain">{data.holdings.filter((h) => h.tax?.tax_type === 'LTCG').length}</p>
                      </div>
                      <div className="border border-border p-2">
                        <p className="text-muted text-[10px] uppercase tracking-widest">TOP GAINER</p>
                        <p className="font-mono font-bold text-gain">
                          {data.holdings.reduce(
                            (a, b) => ((a.pnl_pct ?? -Infinity) > (b.pnl_pct ?? -Infinity) ? a : b),
                            data.holdings[0]
                          )?.ticker || '—'}
                        </p>
                      </div>
                      <div className="border border-border p-2">
                        <p className="text-muted text-[10px] uppercase tracking-widest">LAGGARD</p>
                        <p className="font-mono font-bold text-loss">
                          {data.holdings.reduce(
                            (a, b) => ((a.pnl_pct ?? Infinity) < (b.pnl_pct ?? Infinity) ? a : b),
                            data.holdings[0]
                          )?.ticker || '—'}
                        </p>
                      </div>
                      <div className="border border-border p-2 col-span-2">
                        <p className="text-muted text-[10px] uppercase tracking-widest">TOP SECTOR</p>
                        <p className="font-mono font-bold text-text">
                          {data.sector_allocation?.[0] ? `${data.sector_allocation[0].sector} · ${data.sector_allocation[0].pct}%` : 'UNCLASSIFIED'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-muted text-xs font-mono">NO DATA YET.</p>
                  )}
                </div>
              </div>

              {/* Portfolio value chart */}
              <div className="mb-6">
                <PortfolioChart />
              </div>

              <div className="flex items-center justify-between mb-1 border-b border-border pb-1">
                <span className="text-[10px] text-accent font-mono uppercase tracking-[0.2em]">EQUITY POSITIONS</span>
                <span className="text-[10px] text-muted font-mono">CLICK ROW FOR DETAIL</span>
              </div>

              <HoldingsTable
                holdings={data?.holdings}
                onDelete={handleDelete}
                onRowClick={handleRowClick}
              />
            </>
          )
        )}

        {/* ── Watchlist tab ── */}
        {activeTab === 'watchlist' && <Watchlist />}

        {/* ── Transactions tab ── */}
        {activeTab === 'transactions' && <TransactionHistory />}

        {/* ── Tax Report tab ── */}
        {activeTab === 'tax' && <TaxReport />}

        {/* ── Local AI Analyst tab ── */}
        {activeTab === 'analyst' && <AIAnalyst />}

        {/* ── Settings tab ── */}
        {activeTab === 'settings' && <Settings />}
      </main>

      {/* Stock Detail Panel (slide-over) */}
      {selectedStock && (
        <StockDetailPanel
          ticker={selectedStock.ticker}
          exchange={selectedStock.exchange}
          onClose={() => setSelectedStock(null)}
        />
      )}

      {/* Add Stock Modal */}
      {showModal && (
        <AddStockModal
          onClose={() => setShowModal(false)}
          onAdd={addTransaction}
        />
      )}

      {/* Import (Zerodha CSV) */}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={fetch}
        />
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-bg border border-border p-6 max-w-sm w-full">
            <div className="text-[10px] text-accent font-mono uppercase tracking-[0.2em] mb-3">CONFIRM DELETE</div>
            <p className="text-sm font-mono text-muted mb-6">This will remove the holding and all its transactions. This cannot be undone.</p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2 border border-border text-[11px] font-mono uppercase tracking-widest text-muted hover:text-text hover:border-text transition-colors"
              >
                [ CANCEL ]
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-2 bg-loss text-white text-[11px] font-mono uppercase tracking-widest font-bold hover:bg-red-700 transition-colors"
              >
                [ DELETE ]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status bar (footer) */}
      <StatusBar lastUpdated={lastUpdated} />
    </div>
  )
}
