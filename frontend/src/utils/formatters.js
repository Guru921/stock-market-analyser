export const formatINR = (val) => {
  if (val == null) return '—'
  const abs = Math.abs(val)
  let str
  if (abs >= 1e7) {
    str = (abs / 1e7).toFixed(2) + ' Cr'
  } else if (abs >= 1e5) {
    str = (abs / 1e5).toFixed(2) + ' L'
  } else {
    str = abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  return (val < 0 ? '−₹' : '₹') + str
}

export const formatPct = (val) => {
  if (val == null) return '—'
  const sign = val >= 0 ? '+' : ''
  return sign + val.toFixed(2) + '%'
}

export const formatDate = (iso) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const pnlClass = (val) => (val >= 0 ? 'text-gain' : 'text-loss')

export const holdingPeriod = (isoDate) => {
  if (!isoDate) return '—'
  const from = new Date(isoDate)
  const now = new Date()
  const months = (now.getFullYear() - from.getFullYear()) * 12 + (now.getMonth() - from.getMonth())
  if (months < 1) return `${Math.max(1, Math.floor((now - from) / 86400000))}d`
  const y = Math.floor(months / 12)
  const m = months % 12
  return y > 0 ? (m > 0 ? `${y}y ${m}m` : `${y}y`) : `${m}m`
}
