import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import {
  AxisSystem,
  MathCanvas2D,
  MathViewport,
  useMathCanvas,
} from "@zhiqiran/canvas-core";
import type { NumericRange, Point2D } from "@zhiqiran/shared-types";
import { createExpressionEvaluator } from "../utils/expression";
import { analyzeFunctionSamples, approximateDerivative } from "../utils/function-plotter";
import {
  LineSegment,
  PlotSegments,
  PointMarker,
  VerticalGuide,
  buildLineThroughPoint,
  calculusCardStyle,
  clampValue,
  expandRange,
  formatNumber,
} from "./calculus-helpers";

export interface DerivativeExplorerProps {
  expression: string;
  xRange: NumericRange;
  yRange: NumericRange;
  width?: number;
  height?: number;
  title?: string;
  style?: CSSProperties;
  sampleDensity?: number;
  initialPointX?: number;
  initialSecantOffset?: number;
  minSecantOffset?: number;
  showDerivativeGraph?: boolean;
  variables?: Record<string, number>;
}

function ProbeHandle({
  point,
  xRange,
  onPointXChange,
}: {
  point: Point2D;
  xRange: NumericRange;
  onPointXChange: (nextX: number) => void;
}) {
  const { toSvgPoint, toMathPoint } = useMathCanvas();
  const svgPoint = toSvgPoint(point);

  const handlePointerDown = (event: ReactPointerEvent<SVGCircleElement>) => {
    const svgElement = event.currentTarget.ownerSVGElement;
    if (!svgElement) {
      return;
    }

    event.preventDefault();

    const updatePoint = (clientX: number, clientY: number) => {
      const rect = svgElement.getBoundingClientRect();
      const mathPoint = toMathPoint(clientX - rect.left, clientY - rect.top);
      onPointXChange(clampValue(mathPoint.x, xRange));
    };

    updatePoint(event.clientX, event.clientY);

    const handleMove = (moveEvent: PointerEvent) => {
      updatePoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handleEnd = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleEnd);
      window.removeEventListener("pointercancel", handleEnd);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleEnd);
    window.addEventListener("pointercancel", handleEnd);
  };

  return (
    <g>
      <circle cx={svgPoint.x} cy={svgPoint.y} r={19} fill="rgba(255,255,255,0.95)" />
      <circle
        cx={svgPoint.x}
        cy={svgPoint.y}
        r={7}
        fill="#7c3aed"
        style={{ cursor: "grab", touchAction: "none" }}
        onPointerDown={handlePointerDown}
      />
      <text x={svgPoint.x + 12} y={svgPoint.y - 12} fill="#5b21b6" fontSize={12} fontWeight={600}>
        probe
      </text>
    </g>
  );
}

export function DerivativeExplorer({
  expression,
  xRange,
  yRange,
  width = 720,
  height = 440,
  title = "derivative_explorer",
  style,
  sampleDensity = 12,
  initialPointX = 0,
  initialSecantOffset = 1.4,
  minSecantOffset = 0.12,
  showDerivativeGraph = true,
  variables = {},
}: DerivativeExplorerProps) {
  const [pointX, setPointX] = useState(clampValue(initialPointX, xRange));
  const [secantOffset, setSecantOffset] = useState(initialSecantOffset);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    setPointX(clampValue(initialPointX, xRange));
  }, [initialPointX, xRange]);

  useEffect(() => {
    setSecantOffset(initialSecantOffset);
  }, [initialSecantOffset]);

  useEffect(() => {
    if (!isAnimating) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setSecantOffset((current) => {
        const next = Math.max(minSecantOffset, current * 0.78);
        if (next <= minSecantOffset + 1e-4) {
          window.clearInterval(timer);
          setIsAnimating(false);
        }
        return next;
      });
    }, 140);

    return () => window.clearInterval(timer);
  }, [isAnimating, minSecantOffset]);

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
  const derivativeAnalysis = useMemo(
    () =>
      analyzeFunctionSamples(
        (x) => approximateDerivative(evaluation, x, Math.max(secantOffset / 3, minSecantOffset / 2)),
        xRange,
        sampleDensity,
      ),
    [evaluation, minSecantOffset, sampleDensity, secantOffset, xRange],
  );

  const probePoint = useMemo(() => {
    const y = evaluation(pointX);
    return y === null ? null : { x: pointX, y };
  }, [evaluation, pointX]);

  const comparisonPoint = useMemo(() => {
    const direction = pointX + secantOffset <= xRange[1] ? 1 : -1;
    const comparisonX = clampValue(pointX + direction * secantOffset, xRange);
    const y = evaluation(comparisonX);
    return y === null ? null : { x: comparisonX, y };
  }, [evaluation, pointX, secantOffset, xRange]);

  const secantSlope =
    probePoint && comparisonPoint && comparisonPoint.x !== probePoint.x
      ? (comparisonPoint.y - probePoint.y) / (comparisonPoint.x - probePoint.x)
      : null;
  const tangentSlope =
    probePoint === null ? null : approximateDerivative(evaluation, probePoint.x, Math.max(secantOffset / 3, 0.04));

  const secantLine =
    probePoint && secantSlope !== null ? buildLineThroughPoint(secantSlope, probePoint, xRange) : null;
  const tangentLine =
    probePoint && tangentSlope !== null ? buildLineThroughPoint(tangentSlope, probePoint, xRange) : null;
  const derivativeYRange = useMemo(() => {
    if (!derivativeAnalysis.yBounds) {
      return [-6, 6] as NumericRange;
    }
    return expandRange(derivativeAnalysis.yBounds, 0.2);
  }, [derivativeAnalysis.yBounds]);

  return (
    <div style={{ ...calculusCardStyle, ...style }}>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" }}>
              {title}
            </div>
            <h3 style={{ margin: "8px 0 0", fontSize: 28, color: "#0f172a" }}>导数与切线演示</h3>
            <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.7, color: "#475569" }}>
              支持拖动探针、展示割线趋近切线、输出斜率数值，并附带导函数近似图像。
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" onClick={() => setIsAnimating((current) => !current)}>
              {isAnimating ? "暂停动画" : "割线趋近切线"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAnimating(false);
                setPointX(clampValue(initialPointX, xRange));
                setSecantOffset(initialSecantOffset);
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
            <span style={{ fontSize: 13, color: "#475569" }}>探测点 x = {pointX.toFixed(2)}</span>
            <input
              type="range"
              min={xRange[0]}
              max={xRange[1]}
              step="0.1"
              value={pointX}
              onChange={(event) => setPointX(Number(event.target.value))}
            />
          </label>
          <label style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#475569" }}>割线间距 h = {secantOffset.toFixed(2)}</span>
            <input
              type="range"
              min={minSecantOffset}
              max={Math.max((xRange[1] - xRange[0]) / 2.4, minSecantOffset + 0.5)}
              step="0.02"
              value={secantOffset}
              onChange={(event) => {
                setSecantOffset(Number(event.target.value));
                setIsAnimating(false);
              }}
            />
          </label>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <MathCanvas2D
          width={width}
          height={height}
          background="#faf5ff"
          preserveUnitAspectRatio
          viewport={{ xRange, yRange, zoomable: false, panable: false }}
          style={{ width: "100%", height: "auto", borderRadius: 24, boxShadow: "none" }}
        >
          <MathViewport xRange={xRange} yRange={yRange} zoomable={false} panable={false} />
          <AxisSystem showGrid showTicks showTickLabels axisLabels={{ x: "x", y: "f(x)" }} />
          <PlotSegments segments={functionAnalysis.segments} color="#7c3aed" lineWidth={3.2} />
          <VerticalGuide x={pointX} color="#a855f7" label="x₀" />
          {secantLine ? (
            <LineSegment
              from={secantLine[0]}
              to={secantLine[1]}
              color="#f97316"
              dashArray="7 6"
              label="割线"
            />
          ) : null}
          {tangentLine ? <LineSegment from={tangentLine[0]} to={tangentLine[1]} color="#0f766e" label="切线" /> : null}
          {probePoint ? <ProbeHandle point={probePoint} xRange={xRange} onPointXChange={setPointX} /> : null}
          {comparisonPoint ? <PointMarker point={comparisonPoint} color="#f97316" label="x₀+h" /> : null}
        </MathCanvas2D>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: showDerivativeGraph ? "minmax(0, 1fr) minmax(260px, 320px)" : "1fr",
          gap: 18,
          marginTop: 18,
          alignItems: "start",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 12,
          }}
        >
          <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
            <div style={{ fontSize: 12, color: "#64748b" }}>f(x₀)</div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#5b21b6" }}>
              {formatNumber(probePoint?.y ?? null)}
            </div>
          </div>
          <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
            <div style={{ fontSize: 12, color: "#64748b" }}>割线斜率</div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#c2410c" }}>
              {formatNumber(secantSlope)}
            </div>
          </div>
          <div style={{ padding: 14, borderRadius: 18, background: "rgba(255,255,255,0.84)" }}>
            <div style={{ fontSize: 12, color: "#64748b" }}>切线斜率</div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: "#0f766e" }}>
              {formatNumber(tangentSlope)}
            </div>
          </div>
        </div>

        {showDerivativeGraph ? (
          <div style={{ padding: 12, borderRadius: 20, background: "rgba(255,255,255,0.7)" }}>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 10 }}>导函数近似图像</div>
            <MathCanvas2D
              width={300}
              height={220}
              background="#ffffff"
              preserveUnitAspectRatio
              viewport={{ xRange, yRange: derivativeYRange, zoomable: false, panable: false }}
              style={{ width: "100%", height: "auto", borderRadius: 18, boxShadow: "none" }}
            >
              <MathViewport xRange={xRange} yRange={derivativeYRange} zoomable={false} panable={false} />
              <AxisSystem showGrid showTicks showTickLabels axisLabels={{ x: "x", y: "f'(x)" }} />
              <PlotSegments segments={derivativeAnalysis.segments} color="#0f766e" lineWidth={2.8} />
              <VerticalGuide x={pointX} color="#0f766e" label="x₀" />
            </MathCanvas2D>
          </div>
        ) : null}
      </div>
    </div>
  );
}
