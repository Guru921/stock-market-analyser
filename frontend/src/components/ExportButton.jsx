import { useState, useRef } from 'react'

export default function ExportButton() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm hover:bg-surface transition-colors"
      >
        ↓ Export
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-surface border border-border rounded-lg shadow-xl z-10 min-w-36">
          <a
            href="/api/export/csv"
            download
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-bg transition-colors"
          >
            CSV
          </a>
          <a
            href="/api/export/json"
            download
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-bg transition-colors"
          >
            JSON
          </a>
          <a href="/api/export/pdf" download onClick={() => setOpen(false)} className="block px-4 py-2.5 text-sm hover:bg-bg transition-colors">PDF Report</a>
        </div>
      )}
    </div>
  )
}
