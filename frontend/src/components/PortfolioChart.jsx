import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { SciChartReact } from 'scichart-react'
import {
  SciChartSurface,
  NumericAxis,
  DateTimeNumericAxis,
  FastMountainRenderableSeries,
  FastLineRenderableSeries,
  XyDataSeries,
  NumberRange,
  GradientParams,
  Point,
  RolloverModifier,
  ZoomExtentsModifier,
  ZoomPanModifier,
  MouseWheelZoomModifier,
  EAxisAlignment,
} from 'scichart'
import { formatINR } from '../utils/formatters'

function buildChartInit(data) {
  return async (rootElement) => {
    const { sciChartSurface, wasmContext } = await SciChartSurface.create(rootElement)
    sciChartSurface.background = '#000000'

    // X Axis — dates
    const xAxis = new DateTimeNumericAxis(wasmContext, {
      drawMinorGridLines: false,
      drawMinorTicks: false,
      majorGridLineStyle: { strokeThickness: 1, color: '#181818' },
      axisLineStyle: { strokeThickness: 0 },
      labelStyle: { fontFamily: 'IBM Plex Mono, monospace', fontSize: 9, color: '#555555' },
    })
    sciChartSurface.xAxes.add(xAxis)

    // Y Axis — value in ₹
    const yAxis = new NumericAxis(wasmContext, {
      axisAlignment: EAxisAlignment.Left,
      drawMinorGridLines: false,
      drawMinorTicks: false,
      majorGridLineStyle: { strokeThickness: 1, color: '#181818' },
      axisLineStyle: { strokeThickness: 0 },
      labelStyle: { fontFamily: 'IBM Plex Mono, monospace', fontSize: 9, color: '#555555' },
      growBy: new NumberRange(0.03, 0.08),
    })
    yAxis.labelProvider.formatLabel = (v) => {
      if (v >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`
      if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`
      return `₹${(v / 1000).toFixed(0)}K`
    }
    sciChartSurface.yAxes.add(yAxis)

    // Convert ISO dates to Unix seconds for DateTimeAxis
    const xValues = data.map((d) => new Date(d.snapshot_date).getTime() / 1000)
    const currentValues = data.map((d) => d.total_current)
    const investedValues = data.map((d) => d.total_invested)

    // Series 1 — total_current (orange mountain with gradient fill)
    const currentSeries = new XyDataSeries(wasmContext, {
      xValues,
      yValues: currentValues,
      dataSeriesName: 'Portfolio Value',
    })
    sciChartSurface.renderableSeries.add(
      new FastMountainRenderableSeries(wasmContext, {
        dataSeries: currentSeries,
        stroke: '#FF6600',
        strokeThickness: 2,
        fillLinearGradient: new GradientParams(new Point(0, 0), new Point(0, 1), [
          { offset: 0, color: 'rgba(255,102,0,0.42)' },
          { offset: 0.55, color: 'rgba(255,102,0,0.12)' },
          { offset: 1, color: 'rgba(255,102,0,0)' },
        ]),
      })
    )

    // Series 2 — total_invested (dashed grey line, no fill)
    const investedSeries = new XyDataSeries(wasmContext, {
      xValues,
      yValues: investedValues,
      dataSeriesName: 'Cost Basis',
    })
    sciChartSurface.renderableSeries.add(
      new FastLineRenderableSeries(wasmContext, {
        dataSeries: investedSeries,
        stroke: '#3A3A3A',
        strokeThickness: 1.5,
        strokeDashArray: [6, 4],
      })
    )

    // Modifiers
    sciChartSurface.chartModifiers.add(
      new RolloverModifier({
        showTooltip: true,
        tooltipDataTemplate: (seriesInfo) => {
          const v = seriesInfo.yValue
          const label = v >= 1e7 ? `₹${(v / 1e7).toFixed(2)}Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)}L` : `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
          return [seriesInfo.seriesName, label]
        },
      }),
      new ZoomExtentsModifier({ isAnimated: true }),
      new ZoomPanModifier(),
      new MouseWheelZoomModifier()
    )

    return { sciChartSurface }
  }
}

export default function PortfolioChart() {
  const [data, setData] = useState([])
  const [xirr, setXirr] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      axios.get('/api/analytics/portfolio/history').catch(() => null),
      axios.get('/api/analytics/portfolio/xirr').catch(() => null),
    ]).then(([h, x]) => {
      setData(h?.data || [])
      setXirr(x?.data?.xirr_pct ?? null)
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div className="border border-[#1A1A1A] bg-[#000000]">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#1A1A1A] bg-[#0A0A0A]">
        <span className="text-[10px] text-[#FF6600] uppercase tracking-[0.2em] font-bold font-mono">
          PORTFOLIO VALUE — TIMELINE
        </span>
        {xirr != null && (
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-[#555555] uppercase tracking-widest font-mono">XIRR</span>
            <span className={`text-sm font-bold font-mono ${xirr >= 0 ? 'text-[#00CC44]' : 'text-[#FF3333]'}`}>
              {xirr >= 0 ? '+' : ''}{xirr.toFixed(2)}%
            </span>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-4 pt-3 pb-1">
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-[2px] bg-[#FF6600]" />
          <span className="text-[9px] font-mono uppercase tracking-widest text-[#555555]">VALUE</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-[1px] border-t border-dashed border-[#3A3A3A]" />
          <span className="text-[9px] font-mono uppercase tracking-widest text-[#555555]">COST BASIS</span>
        </div>
      </div>

      <div className="px-4 pb-4">
        {loading ? (
          <div className="flex items-center justify-center h-[220px] text-[11px] font-mono text-[#555555] uppercase tracking-widest">
            LOADING…
          </div>
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[220px] gap-2">
            <div className="text-[10px] text-[#FF6600] uppercase tracking-[0.2em] font-mono">NO HISTORY YET</div>
            <div className="text-[11px] text-[#555555] font-mono text-center">
              Add transactions then click [↻ REFRESH] to start recording history.
            </div>
          </div>
        ) : (
          <SciChartReact
            key={data.length}
            initChart={buildChartInit(data)}
            style={{ width: '100%', height: 220 }}
          />
        )}
      </div>
    </div>
  )
}
