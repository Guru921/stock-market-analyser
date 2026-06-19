export default function PriceRefreshButton({ loading, lastUpdated, onClick }) {
  return (
    <div className="flex items-center gap-3">
      {lastUpdated && (
        <span className="text-[10px] text-muted font-mono uppercase tracking-widest">{lastUpdated}</span>
      )}
      <button
        onClick={onClick}
        disabled={loading}
        className="font-mono text-[11px] px-3 py-1.5 border border-border text-muted hover:border-accent hover:text-accent transition-colors disabled:opacity-40 uppercase tracking-widest"
      >
        {loading ? '[ FETCHING… ]' : '[ ↻ REFRESH ]'}
      </button>
    </div>
  )
}
