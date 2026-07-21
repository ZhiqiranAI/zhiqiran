import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { AxisSystem, MathCanvas2D, MathViewport, useMathCanvas } from "@zhiqiran/canvas-core";
import type { FunctionPlotterLiteRenderProps } from "@zhiqiran/protocol";
import type {
  FunctionDefinition,
  FunctionInteractivePoint,
  LinkedSliderBinding,
  NumericRange,
  Point2D,
} from "@zhiqiran/shared-types";
import { createExpressionEvaluator } from "../utils/expression";
import { analyzeFunctionSamples } from "../utils/function-plotter";

const EMPTY_INTERACTIVE_POINTS: FunctionInteractivePoint[] = [];
const EMPTY_LINKED_SLIDERS: LinkedSliderBinding[] = [];

export interface FunctionPlotterLiteProps extends FunctionPlotterLiteRenderProps {
  width?: number;
  height?: number;
  title?: string;
  compact?: boolean;
  style?: CSSProperties;
  parameterValues?: Record<string, number>;
  onInteractivePointsChange?: (nextPoints: FunctionInteractivePoint[]) => void;
}

interface RenderedFunction {
  definition: FunctionDefinition;
  segments: Point2D[][];
  samplePoints: Point2D[];
  invalidRanges: NumericRange[];
  xIntercepts: Point2D[];
  yIntercept: Point2D | null;
  vertex: Point2D | null;
  yBounds: NumericRange | null;
}

function PlotLayer({
  items,
  showIntercepts,
  showVertex,
  showVertexCoordinates,
  showAxisOfSymmetry,
  showRoots,
  showSamplePoints,
  showDomainMask,
  interactivePoints,
  activePointId,
  onInteractivePointMove,
}: {
  items: RenderedFunction[];
  showIntercepts: boolean;
  showVertex: boolean;
  showVertexCoordinates: boolean;
  showAxisOfSymmetry: boolean;
  showRoots: boolean;
  showSamplePoints: boolean;
  showDomainMask: boolean;
  interactivePoints: FunctionInteractivePoint[];
  activePointId: string | null;
  onInteractivePointMove: (pointId: string, position: Point2D) => void;
}) {
  const { innerBounds, toMathPoint, toSvgPoint, xToSvg } = useMathCanvas();

  const renderHandle = (point: Point2D, color: string, key: string, radius = 6.5) => {
    const svgPoint = toSvgPoint(point);
    return (
      <g key={key}>
        <circle cx={svgPoint.x} cy={svgPoint.y} r={20} fill="rgba(255,255,255,0.9)" />
        <circle cx={svgPoint.x} cy={svgPoint.y} r={radius} fill={color} />
      </g>
    );
  };

  const handlePointerDown = (
    point: FunctionInteractivePoint,
    event: ReactPointerEvent<SVGCircleElement>,
  ) => {
    if (!point.draggable) {
      return;
    }

    const svgElement = event.currentTarget.ownerSVGElement;
    if (!svgElement) {
      return;
    }

    event.preventDefault();

    const updatePosition = (clientX: number, clientY: number) => {
      const rect = svgElement.getBoundingClientRect();
      onInteractivePointMove(point.id, toMathPoint(clientX - rect.left, clientY - rect.top));
    };

    updatePosition(event.clientX, event.clientY);

    const handleMove = (moveEvent: PointerEvent) => {
      updatePosition(moveEvent.clientX, moveEvent.clientY);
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
      {items.map((item) => (
        <g key={item.definition.id}>
          {showDomainMask &&
            item.invalidRanges.map((range) => {
              const start = xToSvg(range[0]);
              const end = xToSvg(range[1]);
              return (
                <rect
                  key={`${item.definition.id}-${range[0]}-${range[1]}`}
                  x={Math.min(start, end)}
                  y={innerBounds.y}
                  width={Math.abs(end - start)}
                  height={innerBounds.height}
                  fill="rgba(242, 153, 74, 0.12)"
                />
              );
            })}
          {item.segments.map((segment, index) => {
            const path = segment
              .map((point, pointIndex) => {
                const svgPoint = toSvgPoint(point);
                return `${pointIndex === 0 ? "M" : "L"} ${svgPoint.x} ${svgPoint.y}`;
              })
              .join(" ");

            return (
              <path
                key={`${item.definition.id}-${index}`}
                d={path}
                fill="none"
                stroke={item.definition.color}
                strokeWidth={item.definition.lineWidth}
                strokeDasharray={
                  item.definition.lineStyle === "dashed"
                    ? "8 6"
                    : item.definition.lineStyle === "dotted"
                      ? "2 7"
                      : undefined
                }
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
          {showSamplePoints &&
            item.samplePoints.map((point, index) => {
              if (index % 8 !== 0) {
                return null;
              }
              const svgPoint = toSvgPoint(point);
              return (
                <circle
                  key={`${item.definition.id}-sample-${index}`}
                  cx={svgPoint.x}
                  cy={svgPoint.y}
                  r={2.4}
                  fill={item.definition.color}
                  opacity={0.8}
                />
              );
            })}
          {(showIntercepts || showRoots) &&
            item.xIntercepts.map((point, index) => {
              return renderHandle(point, item.definition.color, `${item.definition.id}-root-${index}`, 5.5);
            })}
          {showIntercepts && item.yIntercept && (() => {
            return renderHandle(item.yIntercept, item.definition.color, `${item.definition.id}-y-intercept`, 5.5);
          })()}
          {showAxisOfSymmetry && item.vertex && (
            <line
              x1={xToSvg(item.vertex.x)}
              y1={innerBounds.y}
              x2={xToSvg(item.vertex.x)}
              y2={innerBounds.y + innerBounds.height}
              stroke={item.definition.color}
              strokeDasharray="6 6"
              opacity={0.36}
            />
          )}
          {showVertex && item.vertex && (() => {
            const svgPoint = toSvgPoint(item.vertex);
            return (
              <g>
                <circle cx={svgPoint.x} cy={svgPoint.y} r={18} fill="rgba(255,255,255,0.88)" />
                <circle cx={svgPoint.x} cy={svgPoint.y} r={5.5} fill={item.definition.color} />
                {showVertexCoordinates && (
                  <text x={svgPoint.x + 12} y={svgPoint.y - 12} fill="#1f2937" fontSize={12}>
                    ({item.vertex.x.toFixed(2)}, {item.vertex.y.toFixed(2)})
                  </text>
                )}
              </g>
            );
          })()}
        </g>
      ))}

      {interactivePoints.map((point) => {
        const svgPoint = toSvgPoint(point.position);
        const isActive = activePointId === point.id;
        return (
          <g key={point.id} data-element-id={point.id}>
            <circle
              cx={svgPoint.x}
              cy={svgPoint.y}
              r={20}
              fill="rgba(255,255,255,0.9)"
              stroke={isActive ? "rgba(79, 124, 255, 0.18)" : "rgba(255,255,255,0.95)"}
              strokeWidth={isActive ? 6 : 2}
            />
            <circle
              cx={svgPoint.x}
              cy={svgPoint.y}
              r={point.draggable ? 7 : 5}
              fill={point.color ?? "#5b7cff"}
              onPointerDown={(event) => handlePointerDown(point, event)}
              style={{ cursor: point.draggable ? "grab" : "default", touchAction: "none" }}
            />
            {point.label && (
              <text x={svgPoint.x + 14} y={svgPoint.y - 12} fill="#4b5563" fontSize={12}>
                {point.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function FunctionPlotterLite({
  functions,
  xRange,
  yRange,
  showGrid,
  showLegend,
  showIntercepts,
  showVertex,
  showVertexCoordinates,
  showAxisOfSymmetry,
  showRoots,
  showSamplePoints,
  sampleDensity,
  showDomainMask,
  showRangeHint,
  interactivePoints = EMPTY_INTERACTIVE_POINTS,
  linkedSliders = EMPTY_LINKED_SLIDERS,
  width = 720,
  height = 420,
  title = "function_plotter_lite",
  compact = false,
  style,
  parameterValues = {},
  onInteractivePointsChange,
}: FunctionPlotterLiteProps) {
  const [interactivePointState, setInteractivePointState] = useState<FunctionInteractivePoint[]>(interactivePoints);
  const [activePointId, setActivePointId] = useState<string | null>(null);

  useEffect(() => {
    setInteractivePointState(interactivePoints);
  }, [interactivePoints]);

  const resolvedLinkedSliders = useMemo(
    () =>
      linkedSliders.length > 0
        ? linkedSliders
        : Object.keys(parameterValues).map((sliderId) => ({
            sliderId,
            targetId: sliderId,
          })),
    [linkedSliders, parameterValues],
  );

  const sliderScope = useMemo(
    () =>
      resolvedLinkedSliders.reduce<Record<string, number>>((scope, binding) => {
        scope[binding.targetId] = parameterValues[binding.sliderId] ?? 0;
        return scope;
      }, {}),
    [parameterValues, resolvedLinkedSliders],
  );

  const handleInteractivePointMove = (pointId: string, position: Point2D) => {
    setActivePointId(pointId);
    setInteractivePointState((currentPoints) => {
      const nextPoints = currentPoints.map((point) =>
        point.id === pointId ? { ...point, position } : point,
      );
      onInteractivePointsChange?.(nextPoints);
      return nextPoints;
    });
  };

  const renderedFunctions = useMemo<RenderedFunction[]>(() => {
    const variableNames = Object.keys(sliderScope);
    return functions
      .filter((item) => item.visible)
      .map((definition) => {
        const evaluator = createExpressionEvaluator(definition.expr, variableNames);
        const analysis = analyzeFunctionSamples(
          (x) => evaluator({ x, ...sliderScope }),
          xRange,
          sampleDensity,
        );

        return {
          definition,
          segments: analysis.segments,
          samplePoints: analysis.samplePoints,
          invalidRanges: analysis.invalidRanges,
          xIntercepts: analysis.xIntercepts,
          yIntercept: analysis.yIntercept,
          vertex: analysis.vertex,
          yBounds: analysis.yBounds,
        };
      });
  }, [functions, sampleDensity, sliderScope, xRange]);

  const rangeHintText = useMemo(() => {
    if (!showRangeHint) {
      return "当前未开启值域提示。";
    }

    const hints = renderedFunctions
      .filter((item) => item.yBounds)
      .map((item) => {
        const bounds = item.yBounds as NumericRange;
        return `${item.definition.label ?? item.definition.expr}: [${bounds[0].toFixed(2)}, ${bounds[1].toFixed(2)}]`;
      });

    return hints.length > 0 ? hints.join(" | ") : "当前没有可展示的值域提示。";
  }, [renderedFunctions, showRangeHint]);

  const sliderValueText = useMemo(() => {
    if (resolvedLinkedSliders.length === 0) {
      return "当前没有关联滑块。";
    }

    return resolvedLinkedSliders
      .map(
        (item) =>
          `${item.sliderId} -> ${item.targetId} = ${parameterValues[item.sliderId] ?? 0}`,
      )
      .join(" | ");
  }, [parameterValues, resolvedLinkedSliders]);

  return (
    <div
      style={{
        border: "1px solid rgba(15, 23, 42, 0.06)",
        borderRadius: 8,
        background: "linear-gradient(180deg, #f8f7f3 0%, #f4f3ef 100%)",
        padding: compact ? 16 : 24,
        color: "#111827",
        boxShadow: "0 16px 44px rgba(15, 23, 42, 0.07)",
        ...style,
      }}
    >
      {!compact && (
        <div
          style={{
            display: "grid",
            gap: 12,
            justifyItems: "center",
            marginBottom: 18,
          }}
        >
          <div>
            <div
              style={{
                fontSize: title === "function_plotter_lite" ? 12 : 30,
                letterSpacing: title === "function_plotter_lite" ? "0.12em" : "0",
                textTransform: title === "function_plotter_lite" ? "uppercase" : "none",
                fontWeight: title === "function_plotter_lite" ? 600 : 500,
                color: title === "function_plotter_lite" ? "#7b8798" : "#111827",
                textAlign: "center",
              }}
            >
              {title === "function_plotter_lite" ? "函数绘图板" : title}
            </div>
            <div style={{ marginTop: 8, fontSize: 14, color: "#6b7280", textAlign: "center" }}>
              x 轴范围 [{xRange[0]}, {xRange[1]}] | y 轴范围 [{yRange[0]}, {yRange[1]}]
            </div>
          </div>
          {showLegend && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              {functions
                .filter((item) => item.visible)
                .map((item) => (
                  <span
                    key={item.id}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px",
                      borderRadius: 6,
                      background: "rgba(255,255,255,0.82)",
                      fontSize: 13,
                      border: "1px solid rgba(15, 23, 42, 0.08)",
                    }}
                  >
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: item.color }} />
                    {item.label ?? item.expr}
                  </span>
                ))}
            </div>
          )}
        </div>
      )}

      <MathCanvas2D
        width={width}
        height={height}
        background="#f6f5f1"
        preserveUnitAspectRatio
        theme={{
          background: "#f6f5f1",
          surface: "#f6f5f1",
          gridColor: "rgba(15, 23, 42, 0.045)",
          axisColor: "#111827",
          labelColor: "#374151",
          textColor: "#111827",
          accentColor: "#4f7cff",
          annotationColor: "#4f7cff",
          selectionColor: "#4f7cff",
          fontFamily: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
        }}
        viewport={{ xRange, yRange, zoomable: false, panable: false }}
        style={{
          width: "100%",
          height: "auto",
          borderRadius: 8,
          boxShadow: "none",
          border: "1px solid rgba(15, 23, 42, 0.06)",
        }}
      >
        <MathViewport xRange={xRange} yRange={yRange} zoomable={false} panable={false} />
        <AxisSystem showGrid={showGrid} showTicks showTickLabels axisLabels={{ x: "x", y: "y" }} />
        <PlotLayer
          items={renderedFunctions}
          showIntercepts={showIntercepts}
          showVertex={showVertex}
          showVertexCoordinates={showVertexCoordinates}
          showAxisOfSymmetry={showAxisOfSymmetry}
          showRoots={showRoots}
          showSamplePoints={showSamplePoints}
          showDomainMask={showDomainMask}
          interactivePoints={interactivePointState}
          activePointId={activePointId}
          onInteractivePointMove={handleInteractivePointMove}
        />
      </MathCanvas2D>

      {!compact && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 12,
            marginTop: 18,
          }}
        >
          <div style={{ padding: 14, borderRadius: 6, background: "rgba(255,255,255,0.72)", border: "1px solid rgba(15, 23, 42, 0.08)" }}>
            <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>关联滑块</div>
            <div style={{ fontSize: 14, color: "#111827" }}>{sliderValueText}</div>
          </div>
          <div style={{ padding: 14, borderRadius: 6, background: "rgba(255,255,255,0.72)", border: "1px solid rgba(15, 23, 42, 0.08)" }}>
            <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>值域提示</div>
            <div style={{ fontSize: 14, color: "#111827" }}>{rangeHintText}</div>
          </div>
        </div>
      )}
    </div>
  );
}
