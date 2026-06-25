import { useState } from 'react'

import type { ResponseBlockRecord } from '#/lib/sessions'

const WIDTH = 720
const HEIGHT = 280
const PLOT_LEFT = 56
const PLOT_RIGHT = WIDTH - 32
const PLOT_TOP = 28
const PLOT_BOTTOM = HEIGHT - 44
const CHART_COLORS = [
  'rgb(34 211 238)',
  'rgb(168 85 247)',
  'rgb(251 191 36)',
  'rgb(74 222 128)',
]

interface ChartSeries {
  label: string
  values: number[]
  color?: string
  axis?: 'left' | 'right'
  presentation?: 'bar' | 'line'
}

interface FunctionChartConfig {
  kind: 'function'
  title?: string
  equation?: string
  xLabel?: string
  yLabel?: string
  xDomain?: [number, number]
  yDomain?: [number, number]
  points?: Array<[number, number]>
  highlights?: Array<{ label: string; x: number; y: number }>
}

interface BarChartConfig {
  kind: 'bar'
  title?: string
  xLabel?: string
  yLabel?: string
  categories: string[]
  series: ChartSeries[]
  yDomain?: [number, number]
}

interface StackedBarChartConfig {
  kind: 'stacked-bar'
  title?: string
  xLabel?: string
  yLabel?: string
  categories: string[]
  series: ChartSeries[]
  yDomain?: [number, number]
}

interface LineChartConfig {
  kind: 'line'
  title?: string
  xLabel?: string
  yLabel?: string
  categories: string[]
  series: ChartSeries[]
  yDomain?: [number, number]
  highlights?: Array<{ label: string; index: number; seriesIndex?: number }>
}

interface DualAxisChartConfig {
  kind: 'dual-axis'
  title?: string
  xLabel?: string
  leftLabel?: string
  rightLabel?: string
  categories: string[]
  series: ChartSeries[]
  leftDomain?: [number, number]
  rightDomain?: [number, number]
  highlights?: Array<{ label: string; index: number; seriesLabel?: string }>
}

interface MultiChartConfig {
  kind: 'multi'
  title?: string
  views: Array<{
    label: string
    description?: string
    chart: SingleChartConfig
  }>
}

type SingleChartConfig =
  | FunctionChartConfig
  | BarChartConfig
  | StackedBarChartConfig
  | LineChartConfig
  | DualAxisChartConfig

type ChartConfig = SingleChartConfig | MultiChartConfig

export function VisualResponseFigure({
  block,
}: {
  block: ResponseBlockRecord
}) {
  if (block.blockType === 'chart') {
    return <ChartFigure block={block} />
  }

  if (block.blockType === 'illustration') {
    return <IllustrationFigure block={block} />
  }

  return null
}

function ChartFigure({ block }: { block: ResponseBlockRecord }) {
  const [activeViewIndex, setActiveViewIndex] = useState(0)
  const chart =
    block.renderHints.chart && typeof block.renderHints.chart === 'object'
      ? (block.renderHints.chart as ChartConfig)
      : null
  const resolved = resolveChartView(chart, activeViewIndex)
  const activeChart = resolved?.chart ?? null
  const chartTitle =
    resolved?.title ||
    (chart && 'title' in chart && typeof chart.title === 'string'
      ? chart.title
      : block.title)
  const chartDescription =
    resolved?.description && resolved.description.trim().length > 0
      ? resolved.description
      : block.title
  const chartSeries =
    activeChart && 'series' in activeChart && Array.isArray(activeChart.series)
      ? activeChart.series
      : null

  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/80 p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <span>{chartTitle}</span>
        {chart?.kind === 'function' && chart.equation ? (
          <span className="rounded-full border border-cyan-300/20 px-3 py-1 text-cyan-100">
            {chart.equation}
          </span>
        ) : null}
        {chartSeries ? (
          <div className="flex flex-wrap gap-2">
            {chartSeries.map((series: ChartSeries, index: number) => (
              <span
                key={`${series.label}-${index}`}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor:
                      series.color ?? CHART_COLORS[index % CHART_COLORS.length],
                  }}
                />
                {series.label}
                {'axis' in series && series.axis ? (
                  <span className="text-[10px] uppercase tracking-[0.16em] text-slate-400">
                    {series.axis === 'right' ? '右轴' : '左轴'}
                    {series.presentation === 'line' ? ' / 折线' : ''}
                    {series.presentation === 'bar' ? ' / 柱状' : ''}
                  </span>
                ) : null}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      {chart?.kind === 'multi' && chart.views.length > 1 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {chart.views.map((view, index) => (
            <button
              key={`${view.label}-${index}`}
              type="button"
              onClick={() => setActiveViewIndex(index)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                index === resolved?.activeViewIndex
                  ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-100'
                  : 'border-white/10 text-slate-300 hover:border-cyan-300/30 hover:text-cyan-100'
              }`}
            >
              {view.label}
            </button>
          ))}
        </div>
      ) : null}
      {chartDescription && chartDescription !== chartTitle ? (
        <p className="mb-3 text-xs leading-6 text-slate-400">
          {chartDescription}
        </p>
      ) : null}
      {activeChart?.kind === 'function' ? (
        <FunctionChart block={block} chart={activeChart} />
      ) : null}
      {activeChart?.kind === 'bar' ? (
        <BarChart block={block} chart={activeChart} />
      ) : null}
      {activeChart?.kind === 'stacked-bar' ? (
        <StackedBarChart block={block} chart={activeChart} />
      ) : null}
      {activeChart?.kind === 'line' ? (
        <LineChart block={block} chart={activeChart} />
      ) : null}
      {activeChart?.kind === 'dual-axis' ? (
        <DualAxisChart block={block} chart={activeChart} />
      ) : null}
    </div>
  )
}

function FunctionChart({
  block,
  chart,
}: {
  block: ResponseBlockRecord
  chart: FunctionChartConfig
}) {
  const points = chart.points ?? []
  const xDomain = chart.xDomain ?? [0, 4]
  const yDomain = chart.yDomain ?? [0, 10]
  const path = points
    .map(([x, y], index) => {
      const px = scale(x, xDomain, [PLOT_LEFT, PLOT_RIGHT])
      const py = scale(y, yDomain, [PLOT_BOTTOM, PLOT_TOP])
      return `${index === 0 ? 'M' : 'L'} ${px} ${py}`
    })
    .join(' ')
  const areaPath = path
    ? `${path} L ${scale(points.at(-1)?.[0] ?? xDomain[1], xDomain, [PLOT_LEFT, PLOT_RIGHT])} ${PLOT_BOTTOM} L ${scale(points[0]?.[0] ?? xDomain[0], xDomain, [PLOT_LEFT, PLOT_RIGHT])} ${PLOT_BOTTOM} Z`
    : ''

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto min-w-[560px] text-slate-200"
      role="img"
      aria-label={block.title}
    >
      <ChartAxes xLabel={chart.xLabel ?? 'x'} yLabel={chart.yLabel ?? 'y'} />
      {areaPath ? (
        <path d={areaPath} fill="rgba(34,211,238,0.12)" stroke="none" />
      ) : null}
      {path ? (
        <path
          d={path}
          fill="none"
          stroke="rgb(103 232 249)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {points.map(([x, y], index) => {
        const px = scale(x, xDomain, [PLOT_LEFT, PLOT_RIGHT])
        const py = scale(y, yDomain, [PLOT_BOTTOM, PLOT_TOP])
        return (
          <circle
            key={`${x}-${y}-${index}`}
            cx={px}
            cy={py}
            r="4.5"
            fill="rgb(34 211 238)"
            stroke="rgb(8 47 73)"
            strokeWidth="2"
          />
        )
      })}
      {(chart.highlights ?? []).map((item) => {
        const px = scale(item.x, xDomain, [PLOT_LEFT, PLOT_RIGHT])
        const py = scale(item.y, yDomain, [PLOT_BOTTOM, PLOT_TOP])
        return (
          <g key={item.label}>
            <circle
              cx={px}
              cy={py}
              r="7"
              fill="rgba(251,191,36,0.18)"
              stroke="rgb(251 191 36)"
              strokeWidth="2"
            />
            <text x={px + 10} y={py - 10} fontSize="12" fill="rgb(253 224 71)">
              {item.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function BarChart({
  block,
  chart,
}: {
  block: ResponseBlockRecord
  chart: BarChartConfig
}) {
  const yDomain = chart.yDomain ?? [0, inferSeriesMax(chart.series)]
  const groupWidth =
    (PLOT_RIGHT - PLOT_LEFT - 16) / Math.max(1, chart.categories.length)
  const barWidth = Math.min(
    42,
    groupWidth / Math.max(1, chart.series.length + 0.5),
  )

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto min-w-[560px] text-slate-200"
      role="img"
      aria-label={block.title}
    >
      <ChartAxes
        xLabel={chart.xLabel ?? '类别'}
        yLabel={chart.yLabel ?? '数值'}
      />
      {chart.categories.map((category, categoryIndex) => {
        const groupX = PLOT_LEFT + 16 + categoryIndex * groupWidth
        return (
          <text
            key={`${category}-${categoryIndex}`}
            x={groupX + groupWidth / 2}
            y={HEIGHT - 18}
            textAnchor="middle"
            fontSize="12"
            fill="rgb(203 213 225)"
          >
            {category}
          </text>
        )
      })}
      {chart.series.flatMap((series, seriesIndex) =>
        series.values.map((value, valueIndex) => {
          const x =
            PLOT_LEFT +
            16 +
            valueIndex * groupWidth +
            seriesIndex * (barWidth + 6)
          const y = scale(value, yDomain, [PLOT_BOTTOM, PLOT_TOP])
          return (
            <g key={`${series.label}-${valueIndex}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={PLOT_BOTTOM - y}
                rx="10"
                fill={
                  series.color ??
                  CHART_COLORS[seriesIndex % CHART_COLORS.length]
                }
              />
              <text
                x={x + barWidth / 2}
                y={y - 8}
                textAnchor="middle"
                fontSize="12"
                fill="rgb(226 232 240)"
              >
                {value}
              </text>
            </g>
          )
        }),
      )}
    </svg>
  )
}

function StackedBarChart({
  block,
  chart,
}: {
  block: ResponseBlockRecord
  chart: StackedBarChartConfig
}) {
  const yDomain = chart.yDomain ?? [0, inferStackedSeriesMax(chart.series)]
  const groupWidth =
    (PLOT_RIGHT - PLOT_LEFT - 24) / Math.max(1, chart.categories.length)
  const barWidth = Math.min(58, groupWidth * 0.62)

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto min-w-[560px] text-slate-200"
      role="img"
      aria-label={block.title}
    >
      <ChartAxes
        xLabel={chart.xLabel ?? '类别'}
        yLabel={chart.yLabel ?? '总量'}
      />
      {chart.categories.map((category, categoryIndex) => {
        const x = PLOT_LEFT + 12 + categoryIndex * groupWidth + groupWidth / 2
        const total = chart.series.reduce(
          (sum, series) => sum + (series.values[categoryIndex] ?? 0),
          0,
        )
        let cumulative = 0

        return (
          <g key={`${category}-${categoryIndex}`}>
            {chart.series.map((series, seriesIndex) => {
              const value = series.values[categoryIndex] ?? 0
              const nextCumulative = cumulative + value
              const y = scale(nextCumulative, yDomain, [PLOT_BOTTOM, PLOT_TOP])
              const previousY = scale(cumulative, yDomain, [
                PLOT_BOTTOM,
                PLOT_TOP,
              ])
              cumulative = nextCumulative

              return (
                <rect
                  key={`${series.label}-${categoryIndex}`}
                  x={x - barWidth / 2}
                  y={y}
                  width={barWidth}
                  height={Math.max(0, previousY - y)}
                  rx={seriesIndex === chart.series.length - 1 ? 10 : 0}
                  fill={
                    series.color ??
                    CHART_COLORS[seriesIndex % CHART_COLORS.length]
                  }
                />
              )
            })}
            <text
              x={x}
              y={scale(total, yDomain, [PLOT_BOTTOM, PLOT_TOP]) - 8}
              textAnchor="middle"
              fontSize="12"
              fill="rgb(226 232 240)"
            >
              {total}
            </text>
            <text
              x={x}
              y={HEIGHT - 18}
              textAnchor="middle"
              fontSize="12"
              fill="rgb(203 213 225)"
            >
              {category}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function LineChart({
  block,
  chart,
}: {
  block: ResponseBlockRecord
  chart: LineChartConfig
}) {
  const yDomain = chart.yDomain ?? [0, inferSeriesMax(chart.series)]
  const pointStep =
    (PLOT_RIGHT - PLOT_LEFT) / Math.max(1, chart.categories.length - 1)

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto min-w-[560px] text-slate-200"
      role="img"
      aria-label={block.title}
    >
      <ChartAxes
        xLabel={chart.xLabel ?? '阶段'}
        yLabel={chart.yLabel ?? '数值'}
      />
      {chart.categories.map((category, categoryIndex) => (
        <text
          key={`${category}-${categoryIndex}`}
          x={PLOT_LEFT + categoryIndex * pointStep}
          y={HEIGHT - 18}
          textAnchor="middle"
          fontSize="12"
          fill="rgb(203 213 225)"
        >
          {category}
        </text>
      ))}
      {chart.series.map((series, seriesIndex) => {
        const color =
          series.color ?? CHART_COLORS[seriesIndex % CHART_COLORS.length]
        const path = series.values
          .map((value, valueIndex) => {
            const x = PLOT_LEFT + valueIndex * pointStep
            const y = scale(value, yDomain, [PLOT_BOTTOM, PLOT_TOP])
            return `${valueIndex === 0 ? 'M' : 'L'} ${x} ${y}`
          })
          .join(' ')

        return (
          <g key={series.label}>
            <path
              d={path}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {series.values.map((value, valueIndex) => {
              const x = PLOT_LEFT + valueIndex * pointStep
              const y = scale(value, yDomain, [PLOT_BOTTOM, PLOT_TOP])
              const activeHighlight = (chart.highlights ?? []).find(
                (item) =>
                  item.index === valueIndex &&
                  (item.seriesIndex === undefined ||
                    item.seriesIndex === seriesIndex),
              )

              return (
                <g key={`${series.label}-${valueIndex}`}>
                  <circle
                    cx={x}
                    cy={y}
                    r="4.5"
                    fill={color}
                    stroke="rgb(15 23 42)"
                    strokeWidth="2"
                  />
                  {activeHighlight ? (
                    <text
                      x={x}
                      y={y - 14}
                      textAnchor="middle"
                      fontSize="12"
                      fill="rgb(253 224 71)"
                    >
                      {activeHighlight.label}
                    </text>
                  ) : null}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

function DualAxisChart({
  block,
  chart,
}: {
  block: ResponseBlockRecord
  chart: DualAxisChartConfig
}) {
  const leftDomain = chart.leftDomain ?? [
    0,
    inferAxisSeriesMax(chart.series, 'left'),
  ]
  const rightDomain = chart.rightDomain ?? [
    0,
    inferAxisSeriesMax(chart.series, 'right'),
  ]
  const groupWidth =
    (PLOT_RIGHT - PLOT_LEFT - 12) / Math.max(1, chart.categories.length)
  const barSeries = chart.series.filter(
    (series) => series.presentation !== 'line',
  )
  const lineSeries = chart.series.filter(
    (series) => series.presentation === 'line',
  )
  const barWidth = Math.min(
    34,
    groupWidth / Math.max(1, barSeries.length + 0.75),
  )
  const barGap = 6
  const totalBarWidth =
    barSeries.length * barWidth + Math.max(0, barSeries.length - 1) * barGap

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto min-w-[560px] text-slate-200"
      role="img"
      aria-label={block.title}
    >
      <ChartAxes
        xLabel={chart.xLabel ?? '阶段'}
        yLabel={chart.leftLabel ?? '左轴'}
        rightYLabel={chart.rightLabel ?? '右轴'}
      />
      {chart.categories.map((category, categoryIndex) => {
        const centerX =
          PLOT_LEFT + 6 + categoryIndex * groupWidth + groupWidth / 2
        return (
          <text
            key={`${category}-${categoryIndex}`}
            x={centerX}
            y={HEIGHT - 18}
            textAnchor="middle"
            fontSize="12"
            fill="rgb(203 213 225)"
          >
            {category}
          </text>
        )
      })}
      {barSeries.flatMap((series, seriesIndex) =>
        series.values.map((value, valueIndex) => {
          const groupX = PLOT_LEFT + 6 + valueIndex * groupWidth
          const x =
            groupX +
            (groupWidth - totalBarWidth) / 2 +
            seriesIndex * (barWidth + barGap)
          const y = scale(value, leftDomain, [PLOT_BOTTOM, PLOT_TOP])
          return (
            <g key={`${series.label}-${valueIndex}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={PLOT_BOTTOM - y}
                rx="10"
                fill={
                  series.color ??
                  CHART_COLORS[seriesIndex % CHART_COLORS.length]
                }
                opacity="0.92"
              />
              <text
                x={x + barWidth / 2}
                y={y - 8}
                textAnchor="middle"
                fontSize="12"
                fill="rgb(226 232 240)"
              >
                {value}
              </text>
            </g>
          )
        }),
      )}
      {lineSeries.map((series, seriesIndex) => {
        const color =
          series.color ??
          CHART_COLORS[(barSeries.length + seriesIndex) % CHART_COLORS.length]
        const path = series.values
          .map((value, valueIndex) => {
            const x = PLOT_LEFT + 6 + valueIndex * groupWidth + groupWidth / 2
            const y = scale(
              value,
              series.axis === 'right' ? rightDomain : leftDomain,
              [PLOT_BOTTOM, PLOT_TOP],
            )
            return `${valueIndex === 0 ? 'M' : 'L'} ${x} ${y}`
          })
          .join(' ')

        return (
          <g key={series.label}>
            <path
              d={path}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {series.values.map((value, valueIndex) => {
              const x = PLOT_LEFT + 6 + valueIndex * groupWidth + groupWidth / 2
              const y = scale(
                value,
                series.axis === 'right' ? rightDomain : leftDomain,
                [PLOT_BOTTOM, PLOT_TOP],
              )
              const activeHighlight = (chart.highlights ?? []).find(
                (item) =>
                  item.index === valueIndex &&
                  (item.seriesLabel === undefined ||
                    item.seriesLabel === series.label),
              )

              return (
                <g key={`${series.label}-${valueIndex}`}>
                  <circle
                    cx={x}
                    cy={y}
                    r="4.5"
                    fill={color}
                    stroke="rgb(15 23 42)"
                    strokeWidth="2"
                  />
                  {activeHighlight ? (
                    <text
                      x={x}
                      y={y - 14}
                      textAnchor="middle"
                      fontSize="12"
                      fill="rgb(253 224 71)"
                    >
                      {activeHighlight.label}
                    </text>
                  ) : null}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

function IllustrationFigure({ block }: { block: ResponseBlockRecord }) {
  const illustration =
    block.renderHints.illustration &&
    typeof block.renderHints.illustration === 'object'
      ? (block.renderHints.illustration as {
          nodes?: Array<{ id: string; label: string; x: number; y: number }>
          edges?: Array<{ from: string; to: string; label?: string }>
        })
      : null
  const nodes = illustration?.nodes ?? []
  const nodeMap = new Map(nodes.map((node) => [node.id, node]))
  const edges = illustration?.edges ?? []

  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/80 p-3">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto min-w-[560px]"
        role="img"
        aria-label={block.title}
      >
        <defs>
          <marker
            id="arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="rgb(148 163 184)" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const from = nodeMap.get(edge.from)
          const to = nodeMap.get(edge.to)
          if (!from || !to) {
            return null
          }

          return (
            <g key={`${edge.from}-${edge.to}`}>
              <line
                x1={from.x + 84}
                y1={from.y + 24}
                x2={to.x}
                y2={to.y + 24}
                stroke="rgb(148 163 184)"
                strokeWidth="2.5"
                markerEnd="url(#arrow)"
              />
              {edge.label ? (
                <text
                  x={(from.x + to.x) / 2 + 12}
                  y={(from.y + to.y) / 2}
                  fontSize="12"
                  fill="rgb(125 211 252)"
                >
                  {edge.label}
                </text>
              ) : null}
            </g>
          )
        })}
        {nodes.map((node) => (
          <g key={node.id}>
            <rect
              x={node.x}
              y={node.y}
              width="84"
              height="48"
              rx="18"
              fill="rgba(8,47,73,0.96)"
              stroke="rgba(103,232,249,0.6)"
            />
            <text
              x={node.x + 42}
              y={node.y + 28}
              textAnchor="middle"
              fontSize="13"
              fill="white"
            >
              {node.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

function scale(
  value: number,
  domain: [number, number],
  range: [number, number],
) {
  const [domainMin, domainMax] = domain
  const [rangeMin, rangeMax] = range

  if (domainMax === domainMin) {
    return rangeMin
  }

  const ratio = (value - domainMin) / (domainMax - domainMin)
  return rangeMin + (rangeMax - rangeMin) * ratio
}

function ChartAxes({
  xLabel,
  yLabel,
  rightYLabel,
}: {
  xLabel: string
  yLabel: string
  rightYLabel?: string
}) {
  return (
    <>
      <line
        x1={PLOT_LEFT}
        y1={PLOT_BOTTOM}
        x2={PLOT_RIGHT}
        y2={PLOT_BOTTOM}
        stroke="rgba(148,163,184,0.45)"
      />
      <line
        x1={PLOT_LEFT}
        y1={PLOT_TOP}
        x2={PLOT_LEFT}
        y2={PLOT_BOTTOM}
        stroke="rgba(148,163,184,0.45)"
      />
      {rightYLabel ? (
        <line
          x1={PLOT_RIGHT}
          y1={PLOT_TOP}
          x2={PLOT_RIGHT}
          y2={PLOT_BOTTOM}
          stroke="rgba(148,163,184,0.3)"
        />
      ) : null}
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1={PLOT_LEFT}
          y1={PLOT_TOP + (PLOT_BOTTOM - PLOT_TOP) * ratio}
          x2={PLOT_RIGHT}
          y2={PLOT_TOP + (PLOT_BOTTOM - PLOT_TOP) * ratio}
          stroke="rgba(148,163,184,0.12)"
          strokeDasharray="4 6"
        />
      ))}
      <text
        x={WIDTH - 28}
        y={HEIGHT - 18}
        textAnchor="end"
        fontSize="12"
        fill="rgb(148 163 184)"
      >
        {xLabel}
      </text>
      <text x="18" y="20" fontSize="12" fill="rgb(148 163 184)">
        {yLabel}
      </text>
      {rightYLabel ? (
        <text
          x={WIDTH - 8}
          y="20"
          textAnchor="end"
          fontSize="12"
          fill="rgb(148 163 184)"
        >
          {rightYLabel}
        </text>
      ) : null}
    </>
  )
}

function inferSeriesMax(series: ChartSeries[]) {
  const maxValue = Math.max(
    1,
    ...series.flatMap((item) =>
      item.values.filter((value) => Number.isFinite(value)),
    ),
  )

  return Math.ceil(maxValue * 1.2)
}

function inferStackedSeriesMax(series: ChartSeries[]) {
  const maxLength = Math.max(0, ...series.map((item) => item.values.length))
  const maxValue = Math.max(
    1,
    ...Array.from({ length: maxLength }, (_, index) =>
      series.reduce((sum, item) => sum + (item.values[index] ?? 0), 0),
    ),
  )

  return Math.ceil(maxValue * 1.15)
}

function inferAxisSeriesMax(series: ChartSeries[], axis: 'left' | 'right') {
  const maxValue = Math.max(
    1,
    ...series
      .filter((item) => (item.axis ?? 'left') === axis)
      .flatMap((item) => item.values.filter((value) => Number.isFinite(value))),
  )

  return Math.ceil(maxValue * 1.2)
}

function resolveChartView(chart: ChartConfig | null, activeViewIndex: number) {
  if (!chart) {
    return null
  }

  if (chart.kind !== 'multi') {
    return {
      chart,
      title:
        'title' in chart && typeof chart.title === 'string'
          ? chart.title
          : undefined,
      description: undefined,
      activeViewIndex: 0,
    }
  }

  if (chart.views.length === 0) {
    return null
  }

  const safeIndex = Math.min(
    Math.max(activeViewIndex, 0),
    chart.views.length - 1,
  )
  const activeView = chart.views[safeIndex]
  const activeChart = activeView.chart
  const activeTitle =
    'title' in activeChart && typeof activeChart.title === 'string'
      ? activeChart.title
      : chart.title

  return {
    chart: activeChart,
    title: activeTitle,
    description: activeView.description,
    activeViewIndex: safeIndex,
  }
}
