import { useMemo } from "react";
import type { CSSProperties } from "react";
import { AxisSystem, MathCanvas2D, MathViewport } from "@zhiqiran/canvas-core";
import type { NumericRange } from "@zhiqiran/shared-types";
import { createExpressionEvaluator } from "../utils/expression";
import {
  analyzeFunctionSamples,
  buildConcavityIntervals,
  buildMonotonicIntervals,
  findCriticalPoints,
  findInflectionPoints,
} from "../utils/function-plotter";
import {
  IntervalBand,
  PlotSegments,
  PointMarker,
  calculusCardStyle,
  formatNumber,
} from "./calculus-helpers";

export interface MonotonicityBoardProps {
  expression: string;
  xRange: NumericRange;
  yRange: NumericRange;
  width?: number;
  height?: number;
  title?: string;
  style?: CSSProperties;
  sampleDensity?: number;
  variables?: Record<string, number>;
}

function describeTrend(trend: "increasing" | "decreasing" | "flat"): string {
  if (trend === "increasing") {
    return "递增";
  }
  if (trend === "decreasing") {
    return "递减";
  }
  return "平缓";
}

function describeConcavity(concavity: "up" | "down" | "flat"): string {
  if (concavity === "up") {
    return "上凸";
  }
  if (concavity === "down") {
    return "下凹";
  }
  return "过渡";
}

export function MonotonicityBoard({
  expression,
  xRange,
  yRange,
  width = 720,
  height = 430,
  title = "monotonicity_board",
  style,
  sampleDensity = 14,
  variables = {},
}: MonotonicityBoardProps) {
  const evaluation = useMemo(() => {
    try {
      const evaluator = createExpressionEvaluator(expression, Object.keys(variables));
      return (x: number) => evaluator({ x, ...variables });
    } catch {
      return () => null;
    }
  }, [expression, variables]);

  const analysis = useMemo(
    () => analyzeFunctionSamples(evaluation, xRange, sampleDensity),
    [evaluation, sampleDensity, xRange],
  );
  const criticalPoints = useMemo(() => findCriticalPoints(analysis.samplePoints), [analysis.samplePoints]);
  const inflectionPoints = useMemo(() => findInflectionPoints(analysis.samplePoints), [analysis.samplePoints]);
  const monotonicIntervals = useMemo(
    () => buildMonotonicIntervals(evaluation, xRange, criticalPoints),
    [criticalPoints, evaluation, xRange],
  );
  const concavityIntervals = useMemo(
    () => buildConcavityIntervals(evaluation, xRange, inflectionPoints),
    [evaluation, inflectionPoints, xRange],
  );

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "grid", gap: 10 }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
            {title}
          </div>
          <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>单调性与极值分析</h3>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
            对 <code>{expression}</code> 做近似单调区间、高亮极值点与拐点分析，并输出凹凸性区间。
          </p>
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
          <AxisSystem showGrid showTicks showTickLabels axisLabels={{ x: "x", y: "f(x)" }} />
          {monotonicIntervals.map((interval) => (
            <IntervalBand
              key={`${interval.range[0]}-${interval.range[1]}-${interval.trend}`}
              range={interval.range}
              fill={interval.trend === "increasing" ? "#86efac" : interval.trend === "decreasing" ? "#fecaca" : "#e2e8f0"}
              opacity={0.16}
            />
          ))}
          <PlotSegments segments={analysis.segments} color="#2563eb" lineWidth={3.2} />
          {criticalPoints.map((feature) => (
            <PointMarker
              key={`${feature.kind}-${feature.point.x}`}
              point={feature.point}
              color={feature.kind === "local_maximum" ? "#dc2626" : "#16a34a"}
              label={feature.kind === "local_maximum" ? "极大值" : "极小值"}
            />
          ))}
          {inflectionPoints.map((feature) => (
            <PointMarker
              key={`${feature.kind}-${feature.point.x}`}
              point={feature.point}
              color="#7c3aed"
              label="拐点"
              shape="diamond"
            />
          ))}
        </MathCanvas2D>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
          marginTop: 18,
        }}
      >
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>单调区间</div>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {monotonicIntervals.map((interval) => (
              <div key={`${interval.range[0]}-${interval.range[1]}`} style={{ fontSize: 14, color: "#334155" }}>
                {describeTrend(interval.trend)}: [{interval.range[0].toFixed(2)}, {interval.range[1].toFixed(2)}]
              </div>
            ))}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>极值点</div>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {criticalPoints.length === 0 ? (
              <div style={{ fontSize: 14, color: "#334155" }}>当前采样下未检测到极值点。</div>
            ) : (
              criticalPoints.map((feature) => (
                <div key={`${feature.kind}-${feature.point.x}`} style={{ fontSize: 14, color: "#334155" }}>
                  {feature.kind === "local_maximum" ? "极大值" : "极小值"}:
                  ({formatNumber(feature.point.x, 2)}, {formatNumber(feature.point.y, 2)})
                </div>
              ))
            )}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>凹凸性与拐点</div>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {concavityIntervals.map((interval) => (
              <div key={`${interval.range[0]}-${interval.range[1]}-${interval.concavity}`} style={{ fontSize: 14, color: "#334155" }}>
                {describeConcavity(interval.concavity)}:
                [{interval.range[0].toFixed(2)}, {interval.range[1].toFixed(2)}]
              </div>
            ))}
            <div style={{ fontSize: 14, color: "#7c3aed" }}>拐点数量：{inflectionPoints.length}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
