import { useState, useEffect } from 'react'
import axios from 'axios'

// Compact label for the marquee — short Bloomberg-style codes
const SHORT_NAME = {
  'Nifty 50': 'NIFTY',
  'Sensex': 'SENSEX',
  'Bank Nifty': 'BANKNIFTY',
  'Nifty IT': 'NIFTY IT',
  'Nifty Midcap': 'MIDCAP',
}

function TickerItem({ idx }) {
  const isUp = (idx.change_pct ?? 0) >= 0
  return (
    <div className="flex items-baseline gap-2 px-5 shrink-0 border-r border-[#1A1A1A]">
      <span className="font-display tracking-wider text-[15px] leading-none text-[#E0E0E0]">
        {SHORT_NAME[idx.name] || idx.name}
      </span>
      <span className="font-mono text-[11px] text-[#CCCCCC] tabular-nums">
        {idx.price?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
      </span>
      <span className={`font-mono text-[10px] font-bold tabular-nums ${isUp ? 'text-[#00CC44]' : 'text-[#FF3333]'}`}>
        {isUp ? '▲' : '▼'} {Math.abs(idx.change_pct).toFixed(2)}%
      </span>
    </div>
  )
}

export default function MarketPulse() {
  const [indices, setIndices] = useState([])
  const [loading, setLoading] = useState(true)

  const fetch = async () => {
    try {
      const res = await axios.get('/api/market/indices')
      if (res.data?.length) setIndices(res.data)
    } catch {
      // non-critical
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetch()
    const id = setInterval(fetch, 60_000) // refresh every minute
    return () => clearInterval(id)
  }, [])

  if (loading && !indices.length) {
    return (
      <div className="bg-[#000000] border-b border-[#1A1A1A] h-8 flex items-center px-4">
        <span className="text-[10px] text-[#555555] font-mono uppercase tracking-widest">
          LOADING MARKETS…
        </span>
      </div>
    )
  }

  if (!indices.length) return null

  // Duplicate the list so the marquee loops seamlessly via translateX(-50%)
  const reel = [...indices, ...indices]

  return (
    <div className="bg-[#000000] border-b border-[#1A1A1A] overflow-hidden">
      <div className="flex items-center">
        {/* Static label */}
        <div className="shrink-0 px-3 py-1.5 border-r border-[#1A1A1A] bg-[#0A0A0A]">
          <span className="font-display tracking-[0.18em] text-[12px] text-[#FF6600] leading-none">
            MARKETS
          </span>
        </div>

        {/* Scrolling reel */}
        <div className="flex-1 overflow-hidden py-1.5">
          <div className="flex animate-ticker w-max">
            {reel.map((idx, i) => (
              <TickerItem key={`${idx.symbol}-${i}`} idx={idx} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
