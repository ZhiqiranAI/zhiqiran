import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactElement } from "react";
import type { NumberLineLiteRenderProps } from "@zhiqiran/protocol";
import type {
  NumberLineDraggablePoint,
  NumberLineInterval,
  NumberLinePoint,
} from "@zhiqiran/shared-types";

export interface NumberLineLiteProps extends NumberLineLiteRenderProps {
  title?: string;
  style?: CSSProperties;
  onDraggablePointsChange?: (nextPoints: NumberLineDraggablePoint[]) => void;
}

function getPointX(value: number, min: number, max: number): number {
  return 40 + ((value - min) / (max - min)) * 560;
}

function getValueFromClient(clientX: number, svgElement: SVGSVGElement, min: number, max: number) {
  const rect = svgElement.getBoundingClientRect();
  const normalized = (clientX - rect.left - 40) / 560;
  return min + Math.min(1, Math.max(0, normalized)) * (max - min);
}

function renderEndpoint(
  x: number,
  y: number,
  style: "open" | "closed",
  color: string,
): ReactElement {
  if (style === "open") {
    return <circle cx={x} cy={y} r={8} fill="#ffffff" stroke={color} strokeWidth={3} />;
  }

  return <circle cx={x} cy={y} r={8} fill={color} stroke="#ffffff" strokeWidth={2} />;
}

export function NumberLineLite({
  range,
  tickStep,
  showTickLabels,
  showArrows,
  showZero,
  elements,
  draggablePoints,
  snapToInteger,
  showIntervals,
  showDirectionHint,
  title = "number_line_lite",
  style,
  onDraggablePointsChange,
}: NumberLineLiteProps) {
  const [min, max] = range;
  const [draggableState, setDraggableState] = useState<NumberLineDraggablePoint[]>(draggablePoints);
  const ticks: number[] = [];

  useEffect(() => {
    setDraggableState(draggablePoints);
  }, [draggablePoints]);

  for (let value = min; value <= max + 1e-6; value += tickStep) {
    ticks.push(Number(value.toFixed(6)));
  }

  const directionText = useMemo(
    () => (showDirectionHint ? "向右表示数值增大，向左表示数值减小。" : null),
    [showDirectionHint],
  );

  const handleDragPoint = (
    point: NumberLineDraggablePoint,
    event: ReactPointerEvent<SVGCircleElement>,
  ) => {
    const svgElement = event.currentTarget.ownerSVGElement;
    if (!svgElement) {
      return;
    }

    event.preventDefault();

    const updatePoint = (clientX: number, finalize: boolean) => {
      let nextValue = getValueFromClient(clientX, svgElement, min, max);
      if (snapToInteger || finalize) {
        nextValue = snapToInteger ? Math.round(nextValue) : nextValue;
      }

      setDraggableState((current) => {
        const nextPoints = current.map((item) =>
          item.id === point.id ? { ...item, value: Number(nextValue.toFixed(2)) } : item,
        );
        onDraggablePointsChange?.(nextPoints);
        return nextPoints;
      });
    };

    const handleMove = (moveEvent: PointerEvent) => updatePoint(moveEvent.clientX, false);
    const handleUp = (upEvent: PointerEvent) => {
      updatePoint(upEvent.clientX, true);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  };

  return (
    <div
      style={{
        borderRadius: 24,
        border: "1px solid rgba(18, 32, 56, 0.12)",
        background: "#ffffff",
        padding: 20,
        boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
        color: "#203047",
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            {title}
          </div>
          <div style={{ marginTop: 8, fontSize: 14, color: "#4d607d" }}>
            range: [{min}, {max}] | tickStep: {tickStep}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Badge text={showIntervals ? "showIntervals" : "隐藏区间"} active={showIntervals} />
          <Badge text={snapToInteger ? "snapToInteger" : "自由位置"} active={snapToInteger} />
          <Badge text={showDirectionHint ? "showDirectionHint" : "无方向提示"} active={showDirectionHint} />
        </div>
      </div>

      <svg
        viewBox="0 0 640 180"
        style={{
          width: "100%",
          display: "block",
          borderRadius: 18,
          background: "#f7f9fc",
          border: "1px solid rgba(18, 32, 56, 0.08)",
        }}
      >
        <line x1={40} y1={90} x2={600} y2={90} stroke="#3d4c63" strokeWidth={3} strokeLinecap="round" />
        {showArrows && (
          <>
            <path d="M 590 82 L 600 90 L 590 98" fill="none" stroke="#3d4c63" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 50 82 L 40 90 L 50 98" fill="none" stroke="#3d4c63" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {ticks.map((value) => {
          const x = getPointX(value, min, max);
          return (
            <g key={value}>
              <line x1={x} y1={82} x2={x} y2={98} stroke="#3d4c63" strokeWidth={2} />
              {showTickLabels && (
                <text x={x} y={120} textAnchor="middle" fill="#51627b" fontSize={13}>
                  {value}
                </text>
              )}
            </g>
          );
        })}
        {showZero && min <= 0 && max >= 0 && (
          <circle cx={getPointX(0, min, max)} cy={90} r={6} fill="#2f80ed" />
        )}
        {showIntervals &&
          elements
            .filter((item): item is NumberLineInterval => item.type === "interval")
            .map((interval) => {
              const x1 = getPointX(interval.range[0], min, max);
              const x2 = getPointX(interval.range[1], min, max);
              const color = interval.color ?? "#78a6ff";
              return (
                <g key={interval.id}>
                  <line x1={x1} y1={90} x2={x2} y2={90} stroke={color} strokeWidth={8} strokeLinecap="round" opacity={0.6} />
                  {renderEndpoint(x1, 90, interval.leftEndpointStyle ?? "closed", color)}
                  {renderEndpoint(x2, 90, interval.rightEndpointStyle ?? "closed", color)}
                </g>
              );
            })}
        {elements
          .filter((item): item is NumberLinePoint => item.type === "point")
          .map((point) => {
            const x = getPointX(point.value, min, max);
            const color = point.color ?? "#2f80ed";
            return (
              <g key={point.id}>
                {renderEndpoint(x, 90, point.endpointStyle ?? "closed", color)}
                {point.label && (
                  <text x={x} y={62} textAnchor="middle" fill="#203047" fontSize={13}>
                    {point.label}
                  </text>
                )}
              </g>
            );
          })}
        {draggableState.map((point, index) => {
          const x = getPointX(point.value, min, max);
          return (
            <g key={point.id}>
              <circle
                cx={x}
                cy={140}
                r={10}
                fill="#ffffff"
                stroke={point.color ?? "#f2994a"}
                strokeWidth={3}
                onPointerDown={(event) => handleDragPoint(point, event)}
                style={{ cursor: "grab", touchAction: "none" }}
              />
              <text x={x} y={164} textAnchor="middle" fill="#62748c" fontSize={12}>
                p{index + 1}: {point.value}
              </text>
            </g>
          );
        })}
      </svg>

      {directionText && (
        <div style={{ marginTop: 14, fontSize: 13, color: "#62748c" }}>{directionText}</div>
      )}
    </div>
  );
}

function Badge({ text, active }: { text: string; active: boolean }) {
  return (
    <span
      style={{
        padding: "8px 10px",
        borderRadius: 999,
        background: active ? "rgba(47, 128, 237, 0.12)" : "#f3f5f8",
        color: active ? "#1d5fb8" : "#6d7d92",
        fontSize: 13,
      }}
    >
      {text}
    </span>
  );
}
