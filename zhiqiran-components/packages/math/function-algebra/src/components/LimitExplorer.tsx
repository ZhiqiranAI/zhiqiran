import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { AxisSystem, MathCanvas2D, MathViewport } from "@zhiqiran/canvas-core";
import type { NumericRange } from "@zhiqiran/shared-types";
import { createExpressionEvaluator } from "../utils/expression";
import { analyzeFunctionSamples, estimateLimitAtPoint } from "../utils/function-plotter";
import {
  IntervalBand,
  PlotSegments,
  PointMarker,
  VerticalGuide,
  calculusCardStyle,
  clampValue,
  formatNumber,
} from "./calculus-helpers";

export interface LimitExplorerProps {
  expression: string;
  xRange: NumericRange;
  yRange: NumericRange;
  width?: number;
  height?: number;
  title?: string;
  style?: CSSProperties;
  sampleDensity?: number;
  initialApproachValue?: number;
  initialNeighborhood?: number;
  minNeighborhood?: number;
  variables?: Record<string, number>;
}

export function LimitExplorer({
  expression,
  xRange,
  yRange,
  width = 720,
  height = 420,
  title = "limit_explorer",
  style,
  sampleDensity = 12,
  initialApproachValue = 0,
  initialNeighborhood = 1.6,
  minNeighborhood = 0.08,
  variables = {},
}: LimitExplorerProps) {
  const [approachValue, setApproachValue] = useState(clampValue(initialApproachValue, xRange));
  const [neighborhood, setNeighborhood] = useState(initialNeighborhood);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    setApproachValue(clampValue(initialApproachValue, xRange));
  }, [initialApproachValue, xRange]);

  useEffect(() => {
    setNeighborhood(initialNeighborhood);
  }, [initialNeighborhood]);

  useEffect(() => {
    if (!isAnimating) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setNeighborhood((current) => {
        const next = Math.max(minNeighborhood, current * 0.78);
        if (next <= minNeighborhood + 1e-4) {
          window.clearInterval(timer);
          setIsAnimating(false);
        }
        return next;
      });
    }, 140);

    return () => window.clearInterval(timer);
  }, [isAnimating, minNeighborhood]);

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
  const limitEstimate = useMemo(
    () => estimateLimitAtPoint(evaluation, approachValue, neighborhood),
    [approachValue, evaluation, neighborhood],
  );
  const neighborhoodMax = Math.max((xRange[1] - xRange[0]) / 3, minNeighborhood + 0.2);

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
              {title}
            </div>
            <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>极限逼近演示</h3>
            <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
              函数表达式：<code>{expression}</code>。支持目标点移动、邻域高亮、左右逼近值展示与逼近动画。
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" onClick={() => setIsAnimating((current) => !current)}>
              {isAnimating ? "暂停逼近" : "播放逼近"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAnimating(false);
                setNeighborhood(initialNeighborhood);
                setApproachValue(clampValue(initialApproachValue, xRange));
              }}
            >
              重置
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
            alignItems: "end",
          }}
        >
          <label style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>逼近点 a = {approachValue.toFixed(2)}</span>
            <input
              type="range"
              min={xRange[0]}
              max={xRange[1]}
              step="0.1"
              value={approachValue}
              onChange={(event) => setApproachValue(Number(event.target.value))}
            />
          </label>
          <label style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>邻域半径 δ = {neighborhood.toFixed(2)}</span>
            <input
              type="range"
              min={minNeighborhood}
              max={neighborhoodMax}
              step="0.02"
              value={neighborhood}
              onChange={(event) => {
                setNeighborhood(Number(event.target.value));
                setIsAnimating(false);
              }}
            />
          </label>
          <div
            style={{
              display: "grid",
              gap: 6,
              padding: 14,
              borderRadius: 18,
              background: "rgba(241, 245, 249, 0.88)",
              color: "#334155",
            }}
          >
            <strong>当前邻域</strong>
            <span>
              [{limitEstimate.neighborhood[0].toFixed(2)}, {limitEstimate.neighborhood[1].toFixed(2)}]
            </span>
          </div>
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
          <IntervalBand range={limitEstimate.neighborhood} fill="#93c5fd" opacity={0.18} />
          <VerticalGuide x={approachValue} color="#1d4ed8" label="x → a" />
          <PlotSegments segments={analysis.segments} color="#2563eb" lineWidth={3.2} />
          {limitEstimate.leftPoint ? <PointMarker point={limitEstimate.leftPoint} color="#0f766e" label="左极限" /> : null}
          {limitEstimate.rightPoint ? <PointMarker point={limitEstimate.rightPoint} color="#b45309" label="右极限" /> : null}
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
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>左侧逼近值</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f766e" }}>
            {formatNumber(limitEstimate.leftPoint?.y ?? null)}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>右侧逼近值</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#b45309" }}>
            {formatNumber(limitEstimate.rightPoint?.y ?? null)}
          </div>
        </div>
        <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
          <div style={{ fontSize: 12, color: "#64748b" }}>估计极限值</div>
          <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#1e293b" }}>
            {formatNumber(limitEstimate.estimatedValue)}
          </div>
        </div>
      </div>
    </div>
  );
}
