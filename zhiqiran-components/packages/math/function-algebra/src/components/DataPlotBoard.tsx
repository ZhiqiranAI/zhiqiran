import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { AxisSystem, MathCanvas2D, MathViewport } from "@zhiqiran/canvas-core";
import type { DataPlotChartType, DataSeries, NumericRange } from "@zhiqiran/shared-types";
import { buildLineThroughPoint, calculusCardStyle, formatNumber } from "./calculus-helpers";
import { PlotSegments } from "./calculus-helpers";
import { BarSeries, HistogramBars, ScatterPoints, VerticalMetricLine } from "./statistics-helpers";
import {
  calculateMean,
  calculateMedian,
  calculateTrendLine,
  derivePlotRange,
  filterSeriesByRange,
  flattenSeriesValues,
  inferChartBinCount,
  toHistogramSeries,
} from "../utils/statistics";

export interface DataPlotBoardProps {
  title?: string;
  width?: number;
  height?: number;
  chartType: DataPlotChartType;
  series: DataSeries[];
  xRange?: NumericRange;
  yRange?: NumericRange;
  filterRange?: NumericRange | null;
  showMeanLine: boolean;
  showMedianLine: boolean;
  showTrendLine: boolean;
  highlightedSeriesId?: string | null;
  highlightedPointIndex?: number | null;
  histogramBinCount?: number;
  style?: CSSProperties;
}

export function DataPlotBoard({
  title = "data_plot_board",
  width = 720,
  height = 420,
  chartType,
  series,
  xRange,
  yRange,
  filterRange = null,
  showMeanLine,
  showMedianLine,
  showTrendLine,
  highlightedSeriesId = null,
  highlightedPointIndex = null,
  histogramBinCount = 6,
  style,
}: DataPlotBoardProps) {
  const [localChartType, setLocalChartType] = useState(chartType);
  const [localFilterRange, setLocalFilterRange] = useState<NumericRange | null>(filterRange);

  useEffect(() => setLocalChartType(chartType), [chartType]);
  useEffect(() => setLocalFilterRange(filterRange), [filterRange]);

  const filteredSeries = useMemo(
    () => filterSeriesByRange(series, localFilterRange),
    [localFilterRange, series],
  );
  const computedXRange = useMemo(
    () => xRange ?? derivePlotRange(filteredSeries, "x", [0, 10]),
    [filteredSeries, xRange],
  );
  const computedYRange = useMemo(() => {
    if (localChartType === "histogram") {
      const bins = toHistogramSeries(filteredSeries, inferChartBinCount(localChartType, histogramBinCount));
      const maxCount = Math.max(1, ...bins.flatMap((item) => item.bins.map((bin) => bin.count)));
      return [0, maxCount + 1] as NumericRange;
    }
    return yRange ?? derivePlotRange(filteredSeries, "y", [0, 10]);
  }, [filteredSeries, histogramBinCount, localChartType, yRange]);

  const xValues = useMemo(() => flattenSeriesValues(filteredSeries, "x"), [filteredSeries]);
  const meanX = useMemo(() => calculateMean(xValues), [xValues]);
  const medianX = useMemo(() => calculateMedian(xValues), [xValues]);
  const trendLine = useMemo(
    () => calculateTrendLine(filteredSeries.flatMap((item) => item.points)),
    [filteredSeries],
  );
  const histogramSeries = useMemo(
    () => toHistogramSeries(filteredSeries, inferChartBinCount(localChartType, histogramBinCount)),
    [filteredSeries, histogramBinCount, localChartType],
  );
  const chartTypeOptions: Array<{ label: string; value: DataPlotChartType }> = [
    { label: "散点图", value: "scatter" },
    { label: "折线图", value: "line" },
    { label: "柱状图", value: "bar" },
    { label: "直方图", value: "histogram" },
  ];

  const renderSeries = () => {
    if (localChartType === "histogram") {
      return histogramSeries.map((item) => (
        <HistogramBars
          key={item.id}
          bins={item.bins}
          color={item.color}
          highlightedBinIndex={highlightedSeriesId === item.id ? highlightedPointIndex : null}
        />
      ));
    }

    return filteredSeries.map((item) => {
      const segments = [item.points];
      const isHighlighted = highlightedSeriesId === item.id;
      return (
        <g key={item.id} opacity={highlightedSeriesId && !isHighlighted ? 0.38 : 1}>
          {localChartType === "bar" ? <BarSeries points={item.points} color={item.color} /> : null}
          {localChartType === "line" ? <PlotSegments segments={segments} color={item.color} lineWidth={3} /> : null}
          {(localChartType === "scatter" || localChartType === "line") ? (
            <ScatterPoints
              points={item.points}
              color={item.color}
              highlightedIndex={isHighlighted ? highlightedPointIndex : null}
            />
          ) : null}
        </g>
      );
    });
  };

  const trendLinePoints =
    trendLine === null
      ? null
      : buildLineThroughPoint(
          trendLine.slope,
          { x: computedXRange[0], y: trendLine.slope * computedXRange[0] + trendLine.intercept },
          computedXRange,
        );

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
            {title}
          </div>
          <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>统计图表面板</h3>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
            支持散点、折线、柱状、直方图四种视图，并可叠加均值线、中位数线和趋势线。
          </p>
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>图表类型</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {chartTypeOptions.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setLocalChartType(item.value)}
                  style={segmentButtonStyle(localChartType === item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => setLocalFilterRange(null)} style={actionButtonStyle("ghost")}>
            重置筛选
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 14,
          marginTop: 14,
        }}
      >
        <label style={{ display: "grid", gap: 8 }}>
          <span style={{ fontSize: 13, color: "#475569" }}>
            筛选起点 {localFilterRange ? localFilterRange[0].toFixed(1) : computedXRange[0].toFixed(1)}
          </span>
          <input
            type="range"
            min={computedXRange[0]}
            max={computedXRange[1]}
            step="0.1"
            value={localFilterRange?.[0] ?? computedXRange[0]}
            onChange={(event) =>
              setLocalFilterRange([Number(event.target.value), localFilterRange?.[1] ?? computedXRange[1]])
            }
            style={sliderStyle}
          />
        </label>
        <label style={{ display: "grid", gap: 8 }}>
          <span style={{ fontSize: 13, color: "#475569" }}>
            筛选终点 {localFilterRange ? localFilterRange[1].toFixed(1) : computedXRange[1].toFixed(1)}
          </span>
          <input
            type="range"
            min={computedXRange[0]}
            max={computedXRange[1]}
            step="0.1"
            value={localFilterRange?.[1] ?? computedXRange[1]}
            onChange={(event) =>
              setLocalFilterRange([localFilterRange?.[0] ?? computedXRange[0], Number(event.target.value)])
            }
            style={sliderStyle}
          />
        </label>
      </div>

      <div style={{ marginTop: 18 }}>
        <MathCanvas2D
          width={width}
          height={height}
          background="#f8fafc"
          preserveUnitAspectRatio
          viewport={{ xRange: computedXRange, yRange: computedYRange, zoomable: false, panable: false }}
          style={{ width: "100%", height: "auto", borderRadius: 8, boxShadow: "none", border: "1px solid rgba(15, 23, 42, 0.06)" }}
        >
          <MathViewport xRange={computedXRange} yRange={computedYRange} zoomable={false} panable={false} />
          <AxisSystem showGrid showTicks showTickLabels axisLabels={{ x: "x", y: "y" }} />
          {renderSeries()}
          {showMeanLine && meanX !== null ? <VerticalMetricLine x={meanX} color="#0f766e" label="均值" /> : null}
          {showMedianLine && medianX !== null ? <VerticalMetricLine x={medianX} color="#c2410c" label="中位数" /> : null}
          {showTrendLine && trendLinePoints ? (
            <PlotSegments segments={[trendLinePoints]} color="#7c3aed" lineStyle="dashed" lineWidth={2.6} />
          ) : null}
        </MathCanvas2D>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 12,
          marginTop: 18,
        }}
      >
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>图表类型</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f172a" }}>{chartTypeLabel(localChartType)}</div>
        </div>
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>均值</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f766e" }}>{formatNumber(meanX)}</div>
        </div>
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>中位数</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#c2410c" }}>
            {formatNumber(medianX)}
          </div>
        </div>
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>系列数量</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f172a" }}>{filteredSeries.length}</div>
        </div>
      </div>
    </div>
  );
}

function chartTypeLabel(value: DataPlotChartType): string {
  const labels: Record<DataPlotChartType, string> = {
    scatter: "散点图",
    line: "折线图",
    bar: "柱状图",
    histogram: "直方图",
  };

  return labels[value];
}

function actionButtonStyle(variant: "ghost"): CSSProperties {
  return {
    minHeight: 40,
    padding: "10px 14px",
    borderRadius: 6,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    background: "#f7f9fc",
    color: "#53657e",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.72)",
  };
}

function segmentButtonStyle(active: boolean): CSSProperties {
  return {
    minHeight: 38,
    padding: "8px 12px",
    borderRadius: 6,
    border: active ? "1px solid rgba(37, 99, 235, 0.24)" : "1px solid rgba(18, 32, 56, 0.12)",
    background: active
      ? "linear-gradient(180deg, #e9f2ff 0%, #dbeafe 100%)"
      : "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    color: active ? "#1d4ed8" : "#203047",
    fontWeight: 700,
    cursor: "pointer",
  };
}

const sliderStyle: CSSProperties = {
  width: "100%",
  accentColor: "#2563eb",
  cursor: "pointer",
};

const metricCardStyle: CSSProperties = {
  padding: 14,
  borderRadius: 6,
  background: "rgba(255,255,255,0.86)",
  border: "1px solid rgba(15, 23, 42, 0.08)",
};
