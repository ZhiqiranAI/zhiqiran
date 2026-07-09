import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { AxisSystem, MathCanvas2D, MathViewport } from "@zhiqiran/canvas-core";
import type { NumericRange, Point2D } from "@zhiqiran/shared-types";
import { createExpressionEvaluator } from "../utils/expression";
import { analyzeFunctionSamples, computeRiemannSum, type RiemannSumMethod } from "../utils/function-plotter";
import {
  FilledPolygon,
  PlotSegments,
  RiemannRectangles,
  VerticalGuide,
  calculusCardStyle,
  clampValue,
  formatNumber,
} from "./calculus-helpers";

export interface IntegralAreaBoardProps {
  expression: string;
  xRange: NumericRange;
  yRange: NumericRange;
  width?: number;
  height?: number;
  title?: string;
  style?: CSSProperties;
  sampleDensity?: number;
  initialInterval?: NumericRange;
  initialSubdivisions?: number;
  initialMethod?: RiemannSumMethod;
  variables?: Record<string, number>;
}

export function IntegralAreaBoard({
  expression,
  xRange,
  yRange,
  width = 720,
  height = 430,
  title = "integral_area_board",
  style,
  sampleDensity = 14,
  initialInterval = [-2, 2],
  initialSubdivisions = 6,
  initialMethod = "midpoint",
  variables = {},
}: IntegralAreaBoardProps) {
  const [intervalStart, setIntervalStart] = useState(clampValue(initialInterval[0], xRange));
  const [intervalEnd, setIntervalEnd] = useState(clampValue(initialInterval[1], xRange));
  const [subdivisions, setSubdivisions] = useState(initialSubdivisions);
  const [method, setMethod] = useState<RiemannSumMethod>(initialMethod);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => setIntervalStart(clampValue(initialInterval[0], xRange)), [initialInterval, xRange]);
  useEffect(() => setIntervalEnd(clampValue(initialInterval[1], xRange)), [initialInterval, xRange]);
  useEffect(() => setSubdivisions(initialSubdivisions), [initialSubdivisions]);
  useEffect(() => setMethod(initialMethod), [initialMethod]);

  useEffect(() => {
    if (!isAnimating) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setSubdivisions((current) => {
        const next = Math.min(48, current * 2);
        if (next >= 48) {
          window.clearInterval(timer);
          setIsAnimating(false);
        }
        return next;
      });
    }, 220);

    return () => window.clearInterval(timer);
  }, [isAnimating]);

  const evaluation = useMemo(() => {
    try {
      const evaluator = createExpressionEvaluator(expression, Object.keys(variables));
      return (x: number) => evaluator({ x, ...variables });
    } catch {
      return () => null;
    }
  }, [expression, variables]);

  const functionAnalysis = useMemo(
    () => analyzeFunctionSamples(evaluation, xRange, sampleDensity),
    [evaluation, sampleDensity, xRange],
  );
  const sortedInterval: NumericRange =
    intervalStart <= intervalEnd
      ? [intervalStart, intervalEnd]
      : [intervalEnd, intervalStart];
  const intervalAnalysis = useMemo(
    () => analyzeFunctionSamples(evaluation, sortedInterval, Math.max(sampleDensity, 10)),
    [evaluation, sampleDensity, sortedInterval],
  );
  const riemann = useMemo(
    () => computeRiemannSum(evaluation, sortedInterval, subdivisions, method),
    [evaluation, method, sortedInterval, subdivisions],
  );
  const areaPolygon = useMemo<Point2D[]>(() => {
    if (intervalAnalysis.samplePoints.length === 0) {
      return [];
    }

    return [
      { x: sortedInterval[0], y: 0 },
      ...intervalAnalysis.samplePoints,
      { x: sortedInterval[1], y: 0 },
    ];
  }, [intervalAnalysis.samplePoints, sortedInterval]);

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
              {title === "integral_area_board" ? "积分面积板" : title}
            </div>
            <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>积分面积与黎曼和</h3>
            <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
              通过区间填充和黎曼矩形展示定积分近似过程，并支持左端点、右端点和中点求和。
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" onClick={() => setIsAnimating((current) => !current)} style={actionButtonStyle("secondary")}>
              {isAnimating ? "暂停细分" : "播放细分动画"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAnimating(false);
                setIntervalStart(clampValue(initialInterval[0], xRange));
                setIntervalEnd(clampValue(initialInterval[1], xRange));
                setSubdivisions(initialSubdivisions);
                setMethod(initialMethod);
              }}
              style={actionButtonStyle("ghost")}
            >
              重置
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 14,
            alignItems: "end",
          }}
        >
          <label style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>区间起点</span>
            <input
              type="number"
              min={xRange[0]}
              max={xRange[1]}
              step="0.2"
              value={intervalStart}
              onChange={(event) => setIntervalStart(clampValue(Number(event.target.value), xRange))}
              style={fieldStyle}
            />
          </label>
          <label style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>区间终点</span>
            <input
              type="number"
              min={xRange[0]}
              max={xRange[1]}
              step="0.2"
              value={intervalEnd}
              onChange={(event) => setIntervalEnd(clampValue(Number(event.target.value), xRange))}
              style={fieldStyle}
            />
          </label>
          <label style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>细分数量 n = {subdivisions}</span>
            <input
              type="range"
              min={2}
              max={48}
              step={1}
              value={subdivisions}
              onChange={(event) => {
                setSubdivisions(Number(event.target.value));
                setIsAnimating(false);
              }}
              style={sliderStyle}
            />
          </label>
          <div style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>取样方式</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {([
                ["left", "左端点"],
                ["right", "右端点"],
                ["midpoint", "中点"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMethod(value)}
                  style={segmentButtonStyle(method === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <MathCanvas2D
          width={width}
          height={height}
          background="#fffaf0"
          preserveUnitAspectRatio
          viewport={{ xRange, yRange, zoomable: false, panable: false }}
          style={{ width: "100%", height: "auto", borderRadius: 8, boxShadow: "none", border: "1px solid rgba(15, 23, 42, 0.06)" }}
        >
          <MathViewport xRange={xRange} yRange={yRange} zoomable={false} panable={false} />
          <AxisSystem showGrid showTicks showTickLabels axisLabels={{ x: "x", y: "f(x)" }} />
          <RiemannRectangles rectangles={riemann.rectangles} fill="#fdba74" stroke="#f97316" />
          <FilledPolygon points={areaPolygon} fill="#fb923c" opacity={0.18} stroke="#fb923c" />
          <PlotSegments segments={functionAnalysis.segments} color="#ea580c" lineWidth={3.2} />
          <VerticalGuide x={sortedInterval[0]} color="#c2410c" label="a" />
          <VerticalGuide x={sortedInterval[1]} color="#c2410c" label="b" />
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
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>黎曼和近似值</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#c2410c" }}>
            {formatNumber(riemann.approximateArea)}
          </div>
        </div>
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>高精度参考值</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#7c2d12" }}>
            {formatNumber(riemann.referenceArea)}
          </div>
        </div>
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>近似误差</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f172a" }}>
            {formatNumber(Math.abs(riemann.referenceArea - riemann.approximateArea))}
          </div>
        </div>
        <div style={metricCardStyle}>
          <div style={{ fontSize: 12, color: "#64748b" }}>子区间宽度</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f172a" }}>
            {formatNumber(riemann.step)}
          </div>
        </div>
      </div>
    </div>
  );
}

function actionButtonStyle(variant: "secondary" | "ghost"): CSSProperties {
  const base: CSSProperties = {
    minHeight: 40,
    padding: "10px 14px",
    borderRadius: 6,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    fontWeight: 700,
    cursor: "pointer",
  };

  if (variant === "secondary") {
    return {
      ...base,
      borderColor: "rgba(14, 116, 144, 0.18)",
      background: "linear-gradient(180deg, #ffffff 0%, #eef7fb 100%)",
      color: "#114a67",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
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

const fieldStyle: CSSProperties = {
  minHeight: 40,
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  color: "#203047",
};

const sliderStyle: CSSProperties = {
  width: "100%",
  accentColor: "#2563eb",
  cursor: "pointer",
};

const metricCardStyle: CSSProperties = {
  padding: 14,
  borderRadius: 6,
  background: "rgba(255,255,255,0.84)",
  border: "1px solid rgba(15, 23, 42, 0.08)",
};
