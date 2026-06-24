import { useMathCanvas } from "@zhiqiran/canvas-core";
import type { DataPoint } from "@zhiqiran/shared-types";
import type { HistogramBin } from "../utils/statistics";

export function ScatterPoints({
  points,
  color,
  highlightedIndex = null,
}: {
  points: DataPoint[];
  color: string;
  highlightedIndex?: number | null;
}) {
  const { toSvgPoint } = useMathCanvas();

  return (
    <g>
      {points.map((point, index) => {
        const svgPoint = toSvgPoint(point);
        const isHighlighted = highlightedIndex === index;
        return (
          <circle
            key={`${point.x}-${point.y}-${index}`}
            cx={svgPoint.x}
            cy={svgPoint.y}
            r={isHighlighted ? 6.5 : 4.5}
            fill={color}
            stroke={isHighlighted ? "#0f172a" : "#ffffff"}
            strokeWidth={isHighlighted ? 2.4 : 1.6}
            opacity={isHighlighted ? 1 : 0.88}
          />
        );
      })}
    </g>
  );
}

export function VerticalMetricLine({
  x,
  color,
  label,
}: {
  x: number;
  color: string;
  label: string;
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
        strokeDasharray="7 6"
      />
      <text x={svgX + 8} y={innerBounds.y + 18} fill={color} fontSize={12} fontWeight={600}>
        {label}
      </text>
    </g>
  );
}

export function BarSeries({
  points,
  color,
}: {
  points: DataPoint[];
  color: string;
}) {
  const { xToSvg, yToSvg } = useMathCanvas();
  const barWidth = points.length > 0 ? Math.min(42, 240 / points.length) : 18;

  return (
    <g>
      {points.map((point, index) => {
        const centerX = xToSvg(point.x);
        const topY = yToSvg(point.y);
        const zeroY = yToSvg(0);
        return (
          <rect
            key={`${point.x}-${point.y}-${index}`}
            x={centerX - barWidth / 2}
            y={Math.min(topY, zeroY)}
            width={barWidth}
            height={Math.abs(zeroY - topY)}
            fill={color}
            opacity={0.72}
            rx={6}
          />
        );
      })}
    </g>
  );
}

export function HistogramBars({
  bins,
  color,
  highlightedBinIndex = null,
}: {
  bins: HistogramBin[];
  color: string;
  highlightedBinIndex?: number | null;
}) {
  const { xToSvg, yToSvg } = useMathCanvas();

  return (
    <g>
      {bins.map((bin) => {
        const left = xToSvg(bin.range[0]);
        const right = xToSvg(bin.range[1]);
        const top = yToSvg(bin.count);
        const zeroY = yToSvg(0);
        const isHighlighted = bin.index === highlightedBinIndex;
        return (
          <rect
            key={`${bin.range[0]}-${bin.range[1]}`}
            x={Math.min(left, right)}
            y={Math.min(top, zeroY)}
            width={Math.abs(right - left)}
            height={Math.abs(zeroY - top)}
            fill={color}
            opacity={isHighlighted ? 0.88 : 0.42}
            stroke={isHighlighted ? "#0f172a" : color}
            strokeWidth={isHighlighted ? 2 : 1}
          />
        );
      })}
    </g>
  );
}
