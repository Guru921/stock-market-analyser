import { useState, useEffect, useRef } from 'react'
import axios from 'axios'

function highlight(text, q) {
  if (!q || !text) return text
  const i = text.toUpperCase().indexOf(q.toUpperCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <span className="text-accent font-semibold">{text.slice(i, i + q.length)}</span>
      {text.slice(i + q.length)}
    </>
  )
}

/**
 * Live ticker autocomplete with keyboard nav.
 * Calls /api/tickers/search (Yahoo Finance live search + local fallback).
 *
 * Props:
 *   value         — current ticker symbol string
 *   onChange      — (symbol: string) => void
 *   onSelect      — (item: {symbol, name, exchange}) => void   // includes exchange
 *   placeholder   — input placeholder
 *   className     — extra classes for input
 *   inputProps    — extra <input> props
 */
export default function TickerAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = 'Type symbol or company name (e.g. RELI, Tata, HDFC)',
  className = '',
  inputProps = {},
}) {
  const [suggestions, setSuggestions] = useState([])
  const [highlightIdx, setHighlightIdx] = useState(0)
  const [show, setShow] = useState(false)
  const [searching, setSearching] = useState(false)
  const wrapperRef = useRef(null)
  const debounceRef = useRef(null)
  const lastQueryRef = useRef('')

  const handleChange = (e) => {
    const val = e.target.value.toUpperCase()
    onChange?.(val)
    setHighlightIdx(0)
    setShow(true)
    if (val.length < 1) {
      setSuggestions([])
      return
    }
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      lastQueryRef.current = val
      setSearching(true)
      try {
        const res = await axios.get(`/api/tickers/search?q=${encodeURIComponent(val)}`)
        if (lastQueryRef.current === val) {
          setSuggestions(res.data || [])
        }
      } catch {
        setSuggestions([])
      } finally {
        setSearching(false)
      }
    }, 200)
  }

  const pick = (t) => {
    onChange?.(t.symbol)
    onSelect?.(t)
    setSuggestions([])
    setShow(false)
  }

  const handleKey = (e) => {
    if (!show || suggestions.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightIdx((i) => Math.min(i + 1, suggestions.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightIdx((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && suggestions[highlightIdx]) {
      e.preventDefault()
      pick(suggestions[highlightIdx])
    } else if (e.key === 'Escape') {
      setShow(false)
    }
  }

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShow(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  return (
    <div className="relative" ref={wrapperRef}>
      <div className="relative">
        <input
          {...inputProps}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKey}
          onFocus={() => suggestions.length && setShow(true)}
          placeholder={placeholder}
          autoComplete="off"
          className={`bg-bg border border-border pl-9 pr-9 py-2 text-sm font-mono focus:outline-none focus:border-accent transition-colors ${className}`}
        />
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm pointer-events-none">🔍</span>
        {searching && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        )}
      </div>

      {show && (suggestions.length > 0 || searching || (value && value.length >= 1)) && (
        <div className="absolute top-full left-0 right-0 z-50 bg-elevated border border-border rounded-xl mt-1 max-h-72 overflow-y-auto shadow-2xl ring-1 ring-accent/10">
          {searching && suggestions.length === 0 && (
            <div className="px-3 py-3 text-xs text-muted flex items-center gap-2">
              <span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
              Searching live NSE / BSE listings…
            </div>
          )}
          {!searching && suggestions.length === 0 && value && value.length >= 1 && (
            <div className="px-3 py-3 text-xs text-muted">
              No matches for <span className="text-text font-medium">{value}</span>. You can still add it as a custom ticker.
            </div>
          )}
          {suggestions.map((s, i) => (
            <button
              key={`${s.symbol}-${s.exchange}`}
              type="button"
              onMouseEnter={() => setHighlightIdx(i)}
              onClick={() => pick(s)}
              className={`w-full text-left px-3 py-2 flex items-center justify-between gap-3 transition-colors ${
                i === highlightIdx ? 'bg-accent/10' : 'hover:bg-bg'
              }`}
            >
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-sm text-text">
                  {highlight(s.symbol, value)}
                </span>
                <span className="text-[11px] text-muted truncate">
                  {highlight(s.name, value)}
                </span>
              </div>
              <span className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide ring-1 ${
                s.exchange === 'NSE'
                  ? 'bg-accent/15 text-accent ring-accent/30'
                  : 'bg-orange-500/15 text-orange-400 ring-orange-500/30'
              }`}>{s.exchange}</span>
            </button>
          ))}
          {suggestions.length > 0 && (
            <div className="px-3 py-1.5 text-[10px] text-muted border-t border-border bg-bg/50 flex items-center gap-3">
              <span><kbd className="px-1 rounded bg-surface border border-border">↑↓</kbd> navigate</span>
              <span><kbd className="px-1 rounded bg-surface border border-border">↵</kbd> select</span>
              <span className="ml-auto">Powered by Yahoo Finance</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
