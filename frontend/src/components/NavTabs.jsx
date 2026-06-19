const TABS = [
  { id: 'portfolio',    label: 'PORTFOLIO',    fkey: 'F1' },
  { id: 'watchlist',    label: 'WATCHLIST',    fkey: 'F2' },
  { id: 'transactions', label: 'TRANSACTIONS', fkey: 'F3' },
  { id: 'tax',         label: 'TAX REPORT',   fkey: 'F4' },
  { id: 'analyst',     label: 'AI ANALYST',   fkey: 'F5' },
  { id: 'settings',    label: 'SETTINGS',     fkey: 'F6' },
]

export default function NavTabs({ active, onChange }) {
  return (
    <div className="bg-elevated border-b border-border">
      <div className="max-w-screen-xl mx-auto flex overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`relative flex items-center gap-1.5 px-4 py-2 text-[11px] font-mono font-medium transition-colors whitespace-nowrap border-r border-border ${
              active === t.id
                ? 'bg-accent text-bg'
                : 'text-muted hover:text-text hover:bg-surface'
            }`}
          >
            <span className={`text-[9px] font-bold ${
              active === t.id ? 'text-bg/70' : 'text-muted'
            }`}>{t.fkey}</span>
            {t.label}
          </button>
        ))}
        <div className="flex-1" />
      </div>
    </div>
  )
}
