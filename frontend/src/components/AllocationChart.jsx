// Vibrant accent colors for donut segments
const SEGMENT_COLORS = [
  '#FF6600', // orange (brand)
  '#00CC44', // green
  '#3B7FFF', // blue
  '#FF3366', // pink-red
  '#FFCC00', // gold
  '#00D4AA', // teal
  '#CC44FF', // purple
  '#FF8C00', // dark orange
]

// Build SVG arc path for a donut segment between two angles (in radians).
// Outer radius = R, inner radius = r, centered at (cx, cy).
function arcPath(cx, cy, R, r, a0, a1) {
  const large = a1 - a0 > Math.PI ? 1 : 0
  const x0o = cx + R * Math.cos(a0)
  const y0o = cy + R * Math.sin(a0)
  const x1o = cx + R * Math.cos(a1)
  const y1o = cy + R * Math.sin(a1)
  const x0i = cx + r * Math.cos(a1)
  const y0i = cy + r * Math.sin(a1)
  const x1i = cx + r * Math.cos(a0)
  const y1i = cy + r * Math.sin(a0)
  return [
    `M ${x0o} ${y0o}`,
    `A ${R} ${R} 0 ${large} 1 ${x1o} ${y1o}`,
    `L ${x0i} ${y0i}`,
    `A ${r} ${r} 0 ${large} 0 ${x1i} ${y1i}`,
    'Z',
  ].join(' ')
}

function formatValue(v) {
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)}Cr`
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(2)}L`
  return `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

export default function AllocationChart({ allocation }) {
  if (!allocation?.length) return null

  const total = allocation.reduce((s, a) => s + a.value, 0)
  if (total <= 0) return null

  // SVG donut geometry
  const SIZE = 220
  const cx = SIZE / 2
  const cy = SIZE / 2
  const R = 100
  const r = 62

  // Build segments — start at -90deg (12 o'clock), go clockwise
  let cursor = -Math.PI / 2
  const segments = allocation.map((item, i) => {
    const frac = item.value / total
    const a0 = cursor
    // Cap end angle just shy of full circle so a single 100% segment still renders
    const a1 = cursor + Math.min(frac, 0.9999) * Math.PI * 2
    cursor += frac * Math.PI * 2
    return {
      ...item,
      color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
      pct: frac * 100,
      d: arcPath(cx, cy, R, r, a0, a1),
    }
  })

  return (
    <div className="border border-[#1A1A1A] bg-[#000000] mb-4">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#1A1A1A] bg-[#0A0A0A]">
        <span className="text-[10px] text-[#FF6600] uppercase tracking-[0.2em] font-bold font-mono">
          ALLOCATION
        </span>
        <span className="text-[10px] text-[#555555] font-mono uppercase tracking-widest">
          {allocation.length} HOLDINGS
        </span>
      </div>

      <div className="flex flex-col md:flex-row gap-0">
        {/* Donut chart with center overlay */}
        <div className="relative flex items-center justify-center" style={{ minWidth: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
            {segments.map((s, i) => (
              <path
                key={`${s.ticker}-${i}`}
                d={s.d}
                fill={s.color}
                stroke="#000000"
                strokeWidth="2"
              >
                <title>{`${s.ticker} · ${formatValue(s.value)} · ${s.pct.toFixed(1)}%`}</title>
              </path>
            ))}
          </svg>
          {/* Center overlay — total value */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[9px] font-mono uppercase tracking-[0.15em] text-[#555555]">TOTAL</span>
            <span className="text-sm font-bold font-mono text-[#E0E0E0] mt-0.5">{formatValue(total)}</span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 px-4 py-3 flex flex-col justify-center gap-1 border-t md:border-t-0 md:border-l border-[#1A1A1A]">
          {segments.map((s, i) => (
            <div key={`${s.ticker}-${i}`} className="flex items-center justify-between py-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="shrink-0 inline-block w-2 h-2"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-[11px] font-mono text-[#CCCCCC] truncate">{s.ticker}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-2">
                <span className="text-[11px] font-mono text-[#E0E0E0]">{formatValue(s.value)}</span>
                <span className="text-[10px] font-mono text-[#555555] w-10 text-right">{s.pct.toFixed(1)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
