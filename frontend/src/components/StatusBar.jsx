import { useState, useEffect } from 'react'

// Indian market hours: 09:15 - 15:30 IST, Mon-Fri
function isMarketOpen(date) {
  const day = date.getDay()
  if (day === 0 || day === 6) return false
  const mins = date.getHours() * 60 + date.getMinutes()
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30
}

export default function StatusBar({ lastUpdated, dataLatencyMs }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1_000)
    return () => clearInterval(id)
  }, [])

  const open = isMarketOpen(now)
  const istTime = now.toLocaleTimeString('en-IN', {
    hour12: false,
    timeZone: 'Asia/Kolkata',
  })

  return (
    <footer className="border-t border-[#1A1A1A] bg-[#000000] px-4 py-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-[#555555]">
      <div className="flex items-center gap-4">
        <span className="font-display tracking-[0.18em] text-[12px] text-[#FF6600] leading-none">
          STOCK ANALYSER V1.0
        </span>
        <span className="text-[#2A2A2A]">│</span>
        <span>LOCAL DB · PRIVACY MODE</span>
      </div>

      <div className="flex items-center gap-4">
        <span>NSE · {istTime} IST</span>
        <span className="text-[#2A2A2A]">│</span>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-block w-2 h-2 ${open ? 'bg-[#00CC44] animate-pulse-dot' : 'bg-[#FF3333]'}`}
          />
          <span className={open ? 'text-[#00CC44]' : 'text-[#FF3333]'}>
            {open ? 'MKT OPEN' : 'MKT CLOSED'}
          </span>
        </div>
        <span className="text-[#2A2A2A]">│</span>
        <span>
          DATA: YAHOO ·{' '}
          {lastUpdated
            ? `LAST ${lastUpdated.toLocaleTimeString('en-IN', { hour12: false })}`
            : 'NO REFRESH'}
        </span>
        {dataLatencyMs != null && (
          <>
            <span className="text-[#2A2A2A]">│</span>
            <span>LAT {dataLatencyMs}MS</span>
          </>
        )}
      </div>
    </footer>
  )
}
