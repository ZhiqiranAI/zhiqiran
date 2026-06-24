import type { CSSProperties } from "react";
import { useMathCanvas } from "@zhiqiran/canvas-core";
import type { FunctionLineStyle, NumericRange, Point2D } from "@zhiqiran/shared-types";
import { sectionCardStyle } from "./section6-helpers";

export const calculusCardStyle: CSSProperties = {
  ...sectionCardStyle,
  background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
};

export function clampValue(value: number, range: NumericRange): number {
  return Math.min(range[1], Math.max(range[0], value));
}

export function expandRange(range: NumericRange, paddingRatio = 0.12): NumericRange {
  const size = range[1] - range[0];
  const padding = Math.max(Math.abs(size) * paddingRatio, 0.5);
  return [range[0] - padding, range[1] + padding];
}

export function formatNumber(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) {
    return "不可计算";
  }
  return value.toFixed(digits);
}

export function buildLineThroughPoint(
  slope: number,
  point: Point2D,
  xRange: NumericRange,
): [Point2D, Point2D] {
  const startX = xRange[0];
  const endX = xRange[1];
  return [
    { x: startX, y: point.y + slope * (startX - point.x) },
    { x: endX, y: point.y + slope * (endX - point.x) },
  ];
}

function lineStyleToDashArray(lineStyle: FunctionLineStyle): string | undefined {
  if (lineStyle === "dashed") {
    return "8 6";
  }
  if (lineStyle === "dotted") {
    return "3 8";
  }
  return undefined;
}

export function PlotSegments({
  segments,
  color,
  lineWidth = 3,
  lineStyle = "solid",
  opacity = 1,
}: {
  segments: Point2D[][];
  color: string;
  lineWidth?: number;
  lineStyle?: FunctionLineStyle;
  opacity?: number;
}) {
  const { toSvgPoint } = useMathCanvas();

  return (
    <g opacity={opacity}>
      {segments.map((segment, index) => {
        const pathData = segment
          .map((point, pointIndex) => {
            const svgPoint = toSvgPoint(point);
            return `${pointIndex === 0 ? "M" : "L"} ${svgPoint.x} ${svgPoint.y}`;
          })
          .join(" ");

        return (
          <path
            key={`${color}-${index}`}
            d={pathData}
            fill="none"
            stroke={color}
            strokeWidth={lineWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={lineStyleToDashArray(lineStyle)}
          />
        );
      })}
    </g>
  );
}

export function IntervalBand({
  range,
  fill,
  opacity = 0.12,
}: {
  range: NumericRange;
  fill: string;
  opacity?: number;
}) {
  const { innerBounds, xToSvg } = useMathCanvas();
  const start = xToSvg(range[0]);
  const end = xToSvg(range[1]);

  return (
    <rect
      x={Math.min(start, end)}
      y={innerBounds.y}
      width={Math.abs(end - start)}
      height={innerBounds.height}
      fill={fill}
      opacity={opacity}
    />
  );
}

export function VerticalGuide({
  x,
  color,
  dashArray = "8 6",
  label,
}: {
  x: number;
  color: string;
  dashArray?: string;
  label?: string;
}) {
  const { innerBounds, xToSvg } = useMathCanvas();
  const svgX = xToSvg(x);

  return (
    <g>
      <line
        x1={svgX}
        x2={svgX}
        y1={innerBounds.y}
        y2={innerBounds.y + innerBounds.height}
        stroke={color}
        strokeWidth={1.8}
        strokeDasharray={dashArray}
        opacity={0.9}
      />
      {label ? (
        <text x={svgX + 8} y={innerBounds.y + 18} fill={color} fontSize={12} fontWeight={600}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

export function PointMarker({
  point,
  color,
  label,
  shape = "circle",
}: {
  point: Point2D;
  color: string;
  label?: string;
  shape?: "circle" | "diamond";
}) {
  const { toSvgPoint } = useMathCanvas();
  const svgPoint = toSvgPoint(point);

  return (
    <g>
      {shape === "diamond" ? (
        <path
          d={`M ${svgPoint.x} ${svgPoint.y - 8} L ${svgPoint.x + 8} ${svgPoint.y} L ${svgPoint.x} ${svgPoint.y + 8} L ${svgPoint.x - 8} ${svgPoint.y} Z`}
          fill={color}
          stroke="#ffffff"
          strokeWidth={2}
        />
      ) : (
        <>
          <circle cx={svgPoint.x} cy={svgPoint.y} r={10} fill="rgba(255,255,255,0.92)" />
          <circle cx={svgPoint.x} cy={svgPoint.y} r={5.5} fill={color} />
        </>
      )}
      {label ? (
        <text x={svgPoint.x + 10} y={svgPoint.y - 10} fill="#334155" fontSize={12} fontWeight={600}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

export function LineSegment({
  from,
  to,
  color,
  lineWidth = 2.5,
  dashArray,
  label,
}: {
  from: Point2D;
  to: Point2D;
  color: string;
  lineWidth?: number;
  dashArray?: string;
  label?: string;
}) {
  const { toSvgPoint } = useMathCanvas();
  const fromPoint = toSvgPoint(from);
  const toPoint = toSvgPoint(to);
  const labelX = (fromPoint.x + toPoint.x) / 2;
  const labelY = (fromPoint.y + toPoint.y) / 2;

  return (
    <g>
      <line
        x1={fromPoint.x}
        y1={fromPoint.y}
        x2={toPoint.x}
        y2={toPoint.y}
        stroke={color}
        strokeWidth={lineWidth}
        strokeDasharray={dashArray}
        strokeLinecap="round"
      />
      {label ? (
        <text x={labelX + 8} y={labelY - 8} fill={color} fontSize={12} fontWeight={600}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

export function FilledPolygon({
  points,
  fill,
  opacity = 0.2,
  stroke,
}: {
  points: Point2D[];
  fill: string;
  opacity?: number;
  stroke?: string;
}) {
  const { toSvgPoint } = useMathCanvas();
  if (points.length < 3) {
    return null;
  }

  const polygonPoints = points
    .map((point) => {
      const svgPoint = toSvgPoint(point);
      return `${svgPoint.x},${svgPoint.y}`;
    })
    .join(" ");

  return <polygon points={polygonPoints} fill={fill} opacity={opacity} stroke={stroke} strokeWidth={1.4} />;
}

export function RiemannRectangles({
  rectangles,
  fill,
  stroke,
}: {
  rectangles: Array<{ xStart: number; xEnd: number; sampleY: number }>;
  fill: string;
  stroke: string;
}) {
  const { xToSvg, yToSvg } = useMathCanvas();

  return (
    <g>
      {rectangles.map((rectangle, index) => {
        const left = xToSvg(rectangle.xStart);
        const right = xToSvg(rectangle.xEnd);
        const zeroY = yToSvg(0);
        const sampleY = yToSvg(rectangle.sampleY);
        return (
          <rect
            key={`${rectangle.xStart}-${rectangle.xEnd}-${index}`}
            x={Math.min(left, right)}
            y={Math.min(zeroY, sampleY)}
            width={Math.abs(right - left)}
            height={Math.abs(zeroY - sampleY)}
            fill={fill}
            stroke={stroke}
            strokeWidth={1}
            opacity={0.26}
          />
        );
      })}
    </g>
  );
}
