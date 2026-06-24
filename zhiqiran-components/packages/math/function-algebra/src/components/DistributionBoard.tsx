import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { AxisSystem, MathCanvas2D, MathViewport } from "@zhiqiran/canvas-core";
import type { DistributionComparisonSeries, NumericRange } from "@zhiqiran/shared-types";
import { calculusCardStyle, formatNumber } from "./calculus-helpers";
import { HistogramBars, VerticalMetricLine } from "./statistics-helpers";
import {
  buildHistogram,
  normalizeDistributionComparisons,
  summarizeDistribution,
} from "../utils/statistics";

export interface DistributionBoardProps {
  title?: string;
  width?: number;
  height?: number;
  data: number[];
  comparisonSeries?: DistributionComparisonSeries[];
  binCount: number;
  showOutliers: boolean;
  showQuartiles: boolean;
  highlightedBinIndex?: number | null;
  style?: CSSProperties;
}

export function DistributionBoard({
  title = "distribution_board",
  width = 720,
  height = 400,
  data,
  comparisonSeries = [],
  binCount,
  showOutliers,
  showQuartiles,
  highlightedBinIndex = null,
  style,
}: DistributionBoardProps) {
  const [localBinCount, setLocalBinCount] = useState(binCount);
  const [localShowOutliers, setLocalShowOutliers] = useState(showOutliers);

  useEffect(() => setLocalBinCount(binCount), [binCount]);
  useEffect(() => setLocalShowOutliers(showOutliers), [showOutliers]);

  const normalizedSeries = useMemo(
    () => normalizeDistributionComparisons(data, comparisonSeries),
    [comparisonSeries, data],
  );
  const primarySummary = useMemo(() => summarizeDistribution(data), [data]);
  const primaryBins = useMemo(() => buildHistogram(data, localBinCount), [data, localBinCount]);
  const xRange = useMemo<NumericRange>(() => {
    if (!primarySummary) {
      return [0, 10];
    }
    return [primarySummary.min - 1, primarySummary.max + 1];
  }, [primarySummary]);
  const yRange = useMemo<NumericRange>(() => {
    const maxCount = Math.max(1, ...primaryBins.map((item) => item.count));
    return [0, maxCount + 1];
  }, [primaryBins]);

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
            {title}
          </div>
          <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>分布分析面板</h3>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
            支持分箱调整、频数分布、四分位展示、离群值识别和多组分布对比。
          </p>
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <label style={{ display: "grid", gap: 6 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>分箱数量 {localBinCount}</span>
            <input
              type="range"
              min={3}
              max={16}
              step={1}
              value={localBinCount}
              onChange={(event) => setLocalBinCount(Number(event.target.value))}
            />
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={localShowOutliers}
              onChange={(event) => setLocalShowOutliers(event.target.checked)}
            />
            <span style={{ fontSize: 13, color: "#475569" }}>显示离群值</span>
          </label>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <MathCanvas2D
          width={width}
          height={height}
          background="#f8fafc"
          preserveUnitAspectRatio
          viewport={{ xRange, yRange, zoomable: false, panable: false }}
          style={{ width: "100%", height: "auto", borderRadius: 24, boxShadow: "none" }}
        >
          <MathViewport xRange={xRange} yRange={yRange} zoomable={false} panable={false} />
          <AxisSystem showGrid showTicks showTickLabels axisLabels={{ x: "value", y: "count" }} />
          {normalizedSeries.map((series, index) => (
            <HistogramBars
              key={series.id}
              bins={buildHistogram(series.values, localBinCount)}
              color={series.color}
              highlightedBinIndex={index === 0 ? highlightedBinIndex : null}
            />
          ))}
          {showQuartiles && primarySummary ? (
            <>
              <VerticalMetricLine x={primarySummary.q1} color="#0f766e" label="Q1" />
              <VerticalMetricLine x={primarySummary.median} color="#c2410c" label="Q2" />
              <VerticalMetricLine x={primarySummary.q3} color="#7c3aed" label="Q3" />
            </>
          ) : null}
        </MathCanvas2D>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginTop: 18,
        }}
      >
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>均值 / 中位数</div>
          <div style={{ marginTop: 6, fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
            {primarySummary ? `${formatNumber(primarySummary.mean)} / ${formatNumber(primarySummary.median)}` : "不可计算"}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>四分位距</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#7c3aed" }}>
            {formatNumber(primarySummary?.iqr ?? null)}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>离群值</div>
          <div style={{ marginTop: 6, fontSize: 16, fontWeight: 700, color: "#c2410c" }}>
            {localShowOutliers && primarySummary
              ? primarySummary.outliers.map((item) => item.toFixed(1)).join(", ") || "无"
              : "已隐藏"}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.86)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>对比分布</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f172a" }}>
            {normalizedSeries.length}
          </div>
        </div>
      </div>
    </div>
  );
}
