import { useState, useEffect } from 'react'
import axios from 'axios'
import { SciChartReact } from 'scichart-react'
import {
  SciChartSurface,
  NumericAxis,
  DateTimeNumericAxis,
  FastMountainRenderableSeries,
  FastCandlestickRenderableSeries,
  XyDataSeries,
  OhlcDataSeries,
  NumberRange,
  GradientParams,
  Point,
  RolloverModifier,
  CursorModifier,
  ZoomExtentsModifier,
  ZoomPanModifier,
  MouseWheelZoomModifier,
  EAxisAlignment,
} from 'scichart'
import { formatINR, formatPct, formatDate, pnlClass } from '../utils/formatters'

const PERIODS = [
  { id: '1mo', label: '1M' },
  { id: '3mo', label: '3M' },
  { id: '6mo', label: '6M' },
  { id: '1y', label: '1Y' },
  { id: '2y', label: '5Y' },
]

function buildPriceChartInit(history, isUp, chartType) {
  return async (rootElement) => {
    const { sciChartSurface, wasmContext } = await SciChartSurface.create(rootElement)
    sciChartSurface.background = '#000000'

    const upColor = '#00CC44'
    const downColor = '#FF3333'
    const color = isUp ? upColor : downColor
    const gradFill = isUp ? 'rgba(0,204,68,' : 'rgba(255,51,51,'

    const xAxis = new DateTimeNumericAxis(wasmContext, {
      drawMinorGridLines: false,
      drawMinorTicks: false,
      majorGridLineStyle: { strokeThickness: 1, color: '#181818' },
      axisLineStyle: { strokeThickness: 0 },
      labelStyle: { fontFamily: 'IBM Plex Mono, monospace', fontSize: 9, color: '#555555' },
    })
    sciChartSurface.xAxes.add(xAxis)

    const yAxis = new NumericAxis(wasmContext, {
      axisAlignment: EAxisAlignment.Left,
      drawMinorGridLines: false,
      drawMinorTicks: false,
      majorGridLineStyle: { strokeThickness: 1, color: '#181818' },
      axisLineStyle: { strokeThickness: 0 },
      labelStyle: { fontFamily: 'IBM Plex Mono, monospace', fontSize: 9, color: '#555555' },
      growBy: new NumberRange(0.02, 0.05),
    })
    yAxis.labelProvider.formatLabel = (v) =>
      `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
    sciChartSurface.yAxes.add(yAxis)

    const xValues = history.map((d) => new Date(d.date).getTime() / 1000)

    if (chartType === 'candle') {
      const opens = history.map((d) => d.open ?? d.close)
      const highs = history.map((d) => d.high ?? d.close)
      const lows = history.map((d) => d.low ?? d.close)
      const closes = history.map((d) => d.close)
      const ohlcSeries = new OhlcDataSeries(wasmContext, {
        xValues,
        openValues: opens,
        highValues: highs,
        lowValues: lows,
        closeValues: closes,
        dataSeriesName: 'OHLC',
      })
      sciChartSurface.renderableSeries.add(
        new FastCandlestickRenderableSeries(wasmContext, {
          dataSeries: ohlcSeries,
          strokeThickness: 1,
          dataPointWidth: 0.6,
          brushUp: `${upColor}CC`,
          brushDown: `${downColor}CC`,
          strokeUp: upColor,
          strokeDown: downColor,
        })
      )
    } else {
      const yValues = history.map((d) => d.close)
      const dataSeries = new XyDataSeries(wasmContext, {
        xValues,
        yValues,
        dataSeriesName: 'Price',
      })
      sciChartSurface.renderableSeries.add(
        new FastMountainRenderableSeries(wasmContext, {
          dataSeries,
          stroke: color,
          strokeThickness: 2,
          fillLinearGradient: new GradientParams(new Point(0, 0), new Point(0, 1), [
            { offset: 0, color: `${gradFill}0.35)` },
            { offset: 0.6, color: `${gradFill}0.08)` },
            { offset: 1, color: `${gradFill}0)` },
          ]),
        })
      )
    }

    sciChartSurface.chartModifiers.add(
      new CursorModifier({
        crosshairStroke: '#FF6600',
        crosshairStrokeThickness: 1,
        axisLabelFill: '#FF6600',
        axisLabelStroke: '#000000',
        showTooltip: false,
      }),
      new RolloverModifier({
        showTooltip: true,
        modifierGroup: 'rollover',
      }),
      new ZoomExtentsModifier({ isAnimated: true }),
      new ZoomPanModifier(),
      new MouseWheelZoomModifier()
    )

    return { sciChartSurface }
  }
}

export default function StockDetailPanel({ ticker, exchange, onClose }) {
  const [detail, setDetail] = useState(null)
  const [history, setHistory] = useState([])
  const [historyError, setHistoryError] = useState(null)
  const [xirrData, setXirrData] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [period, setPeriod] = useState('6mo')
  const [chartType, setChartType] = useState('line') // 'line' | 'candle'
  const [tab, setTab] = useState('chart')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!ticker) return
    const q = `?exchange=${exchange || 'NSE'}`
    setLoading(true)
    setHistoryError(null)
    Promise.all([
      axios.get(`/api/analytics/stock/${ticker}/detail${q}`).catch(() => null),
      axios.get(`/api/analytics/stock/${ticker}/history${q}&period=${period}`)
        .then((r) => ({ data: r.data, error: r.data?.error || null }))
        .catch((e) => ({ data: [], error: e.response?.data?.error || 'Failed to load' })),
      axios.get(`/api/analytics/stock/${ticker}/xirr`).catch(() => null),
      axios.get(`/api/transactions/${ticker}`).catch(() => null),
    ]).then(([d, h, x, t]) => {
      setDetail(d?.data || null)
      setHistory(Array.isArray(h.data) ? h.data : [])
      setHistoryError(h.error)
      setXirrData(x?.data || null)
      setTransactions(t?.data || [])
    }).finally(() => setLoading(false))
  }, [ticker, exchange, period])

  if (!ticker) return null

  const minClose = history.length ? Math.min(...history.map((d) => d.close)) : 0
  const maxClose = history.length ? Math.max(...history.map((d) => d.close)) : 0
  const domain = [Math.floor(minClose * 0.995), Math.ceil(maxClose * 1.005)]

  // Headline price + change
  const lastClose = history.length ? history[history.length - 1].close : null
  const firstClose = history.length ? history[0].close : null
  const periodChange = lastClose && firstClose ? lastClose - firstClose : 0
  const periodChangePct = firstClose ? (periodChange / firstClose) * 100 : 0
  const isUp = periodChange >= 0

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-3xl bg-[#000000] border-l border-[#1A1A1A] h-full overflow-y-auto">
        {/* Top bar — ticker + close */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#1A1A1A] bg-[#0A0A0A] sticky top-0 z-10">
          <div className="flex items-baseline gap-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#555555]">
              {exchange} · {detail?.sector || 'EQUITY'}
            </span>
            <span className="text-sm font-bold font-mono text-[#E0E0E0] uppercase">{ticker}</span>
          </div>
          <button
            onClick={onClose}
            className="text-[#555555] hover:text-[#E0E0E0] font-mono text-xs uppercase tracking-widest px-2 py-1 border border-[#2A2A2A] hover:border-[#555555] transition-colors"
          >
            [X]
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64 text-[#555555] text-[11px] font-mono uppercase tracking-widest">
            LOADING…
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {/* Price header */}
            <div className="border border-[#1A1A1A] bg-[#0A0A0A] px-5 py-4">
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#555555] mb-1">
                {detail?.name || ticker}
              </div>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-3xl font-bold font-mono text-[#E0E0E0]">
                    {lastClose ? formatINR(lastClose) : '—'}
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <span className={`text-sm font-mono font-bold ${isUp ? 'text-[#00CC44]' : 'text-[#FF3333]'}`}>
                      {isUp ? '▲' : '▼'} {formatINR(Math.abs(periodChange))}
                    </span>
                    <span className={`text-sm font-mono ${isUp ? 'text-[#00CC44]' : 'text-[#FF3333]'}`}>
                      ({isUp ? '+' : ''}{periodChangePct.toFixed(2)}%)
                    </span>
                    <span className="text-[10px] font-mono text-[#555555] uppercase tracking-widest">
                      {PERIODS.find(p => p.id === period)?.label} CHG
                    </span>
                  </div>
                </div>
                {xirrData?.xirr_pct != null && (
                  <div className="text-right border border-[#1A1A1A] px-3 py-2">
                    <div className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#555555]">YOUR XIRR</div>
                    <div className={`text-xl font-bold font-mono mt-0.5 ${xirrData.xirr_pct >= 0 ? 'text-[#00CC44]' : 'text-[#FF3333]'}`}>
                      {xirrData.xirr_pct >= 0 ? '+' : ''}{xirrData.xirr_pct.toFixed(2)}%
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tab strip — Bloomberg F-key style */}
            <div className="flex border-b border-[#1A1A1A]">
              {['chart', 'fundamentals', 'transactions'].map((t, i) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 text-[11px] font-mono uppercase tracking-[0.15em] border-r border-[#1A1A1A] transition-colors ${
                    tab === t
                      ? 'bg-[#0A0A0A] text-[#FF6600] border-b-2 border-b-[#FF6600]'
                      : 'text-[#555555] hover:text-[#AAAAAA] hover:bg-[#0A0A0A]'
                  }`}
                >
                  F{i + 1} {t.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Chart tab */}
            {tab === 'chart' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 border border-[#1A1A1A] bg-[#000000]">
                  {/* Period selector */}
                  <div className="flex items-center justify-between px-4 py-2 border-b border-[#1A1A1A] bg-[#0A0A0A]">
                    <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-[#555555]">
                      PRICE HISTORY
                    </span>
                    <div className="flex items-center gap-3">
                      {/* Chart type toggle */}
                      <div className="flex border border-[#1A1A1A]">
                        {['line', 'candle'].map((mode) => (
                          <button
                            key={mode}
                            onClick={() => setChartType(mode)}
                            className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-widest transition-colors ${
                              chartType === mode
                                ? 'bg-[#1A1A1A] text-[#FF6600]'
                                : 'text-[#555555] hover:text-[#AAAAAA]'
                            }`}
                          >
                            {mode === 'line' ? 'LINE' : 'CANDLE'}
                          </button>
                        ))}
                      </div>
                      {/* Period selector */}
                      <div className="flex gap-0">
                        {PERIODS.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setPeriod(p.id)}
                            className={`px-3 py-1 text-[10px] font-mono uppercase border-l border-[#1A1A1A] transition-colors ${
                              period === p.id
                                ? 'text-[#FF6600] bg-[#1A1A1A]'
                                : 'text-[#555555] hover:text-[#AAAAAA]'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    {history.length ? (
                      <SciChartReact
                        key={`${ticker}-${period}-${chartType}-${history.length}`}
                        initChart={buildPriceChartInit(history, isUp, chartType)}
                        style={{ width: '100%', height: 260 }}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-[260px] text-[11px] font-mono uppercase tracking-widest text-[#555555]">
                        {historyError
                          ? <span className="text-[#FF3333]">{historyError}</span>
                          : 'NO PRICE DATA'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Summary side panel */}
                <div className="border border-[#1A1A1A] bg-[#000000]">
                  <div className="px-4 py-2 border-b border-[#1A1A1A] bg-[#0A0A0A]">
                    <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-[#555555]">SUMMARY</span>
                  </div>
                  <dl className="divide-y divide-[#111111]">
                    {[
                      ['PREV CLOSE', lastClose ? formatINR(history[history.length - 2]?.close) : '—'],
                      ['OPEN', history.length ? formatINR(history[history.length - 1]?.open) : '—'],
                      ['DAY HIGH', history.length ? formatINR(history[history.length - 1]?.high) : '—'],
                      ['DAY LOW', history.length ? formatINR(history[history.length - 1]?.low) : '—'],
                      ['52W HIGH', detail?.['52w_high'] ? formatINR(detail['52w_high']) : '—'],
                      ['52W LOW', detail?.['52w_low'] ? formatINR(detail['52w_low']) : '—'],
                      ['VOLUME', history.length && history[history.length - 1]?.volume
                        ? Number(history[history.length - 1].volume).toLocaleString('en-IN') : '—'],
                      ['MKT CAP', detail?.market_cap ? `₹${(detail.market_cap / 1e7).toFixed(0)}Cr` : '—'],
                      ['P/E', detail?.pe_ratio?.toFixed(1) ?? '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between px-4 py-2">
                        <dt className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#555555]">{label}</dt>
                        <dd className="text-[11px] font-mono text-[#CCCCCC]">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            )}

            {/* Fundamentals tab */}
            {tab === 'fundamentals' && detail && (
              <div className="border border-[#1A1A1A] bg-[#000000]">
                <div className="px-4 py-2 border-b border-[#1A1A1A] bg-[#0A0A0A]">
                  <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-[#555555]">FUNDAMENTALS</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 divide-x divide-y divide-[#111111]">
                  {[
                    ['MKT CAP', detail.market_cap ? `₹${(detail.market_cap / 1e7).toFixed(0)}Cr` : '—'],
                    ['P/E RATIO', detail.pe_ratio?.toFixed(1) ?? '—'],
                    ['P/B RATIO', detail.pb_ratio?.toFixed(2) ?? '—'],
                    ['ROE', detail.roe != null ? formatPct(detail.roe * 100) : '—'],
                    ['DIV YIELD', detail.dividend_yield != null ? formatPct(detail.dividend_yield * 100) : '—'],
                    ['SECTOR', detail.sector || '—'],
                    ['INDUSTRY', detail.industry || '—'],
                    ['52W HIGH', detail['52w_high'] ? formatINR(detail['52w_high']) : '—'],
                    ['52W LOW', detail['52w_low'] ? formatINR(detail['52w_low']) : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="p-4">
                      <div className="text-[9px] uppercase tracking-[0.15em] text-[#555555] font-mono">{label}</div>
                      <div className="text-sm font-bold font-mono mt-1 text-[#E0E0E0]">{value}</div>
                    </div>
                  ))}
                </div>
                {detail.description && (
                  <p className="text-[11px] text-[#555555] font-mono p-4 leading-relaxed border-t border-[#111111]">
                    {detail.description}
                  </p>
                )}
              </div>
            )}

            {/* Transactions tab */}
            {tab === 'transactions' && (
              transactions.length ? (
                <div className="border border-[#1A1A1A] bg-[#000000] overflow-x-auto">
                  <table className="w-full text-xs font-mono">
                    <thead>
                      <tr className="border-b border-[#1A1A1A] bg-[#0A0A0A]">
                        {['DATE', 'TYPE', 'QTY', 'PRICE', 'TOTAL'].map((h) => (
                          <th key={h} className="px-4 py-2 text-left text-[10px] text-[#555555] uppercase tracking-[0.12em] font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111111]">
                      {transactions.map((t) => (
                        <tr key={t.id} className="hover:bg-[#0A0A0A]">
                          <td className="px-4 py-2.5 text-[#555555]">{formatDate(t.date)}</td>
                          <td className="px-4 py-2.5">
                            <span className={`px-2 py-0.5 text-[10px] font-bold border ${
                              t.type === 'BUY'
                                ? 'border-[#00CC44] text-[#00CC44]'
                                : 'border-[#FF3333] text-[#FF3333]'
                            }`}>{t.type}</span>
                          </td>
                          <td className="px-4 py-2.5 text-[#CCCCCC]">{t.quantity}</td>
                          <td className="px-4 py-2.5 text-[#CCCCCC]">{formatINR(t.price)}</td>
                          <td className="px-4 py-2.5 text-[#CCCCCC]">{formatINR(t.quantity * t.price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex items-center justify-center h-24 text-[#555555] text-[11px] font-mono uppercase tracking-widest border border-[#1A1A1A]">
                  NO TRANSACTIONS
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  )
}
