import type { AxisSystemRenderProps } from "@zhiqiran/protocol";
import { useMathCanvasContext } from "../context/math-canvas-context";
import { createRangeValues, formatTickValue } from "../utils/viewport";

export type AxisSystemProps = AxisSystemRenderProps;

export function AxisSystem({
  showXAxis = true,
  showYAxis = true,
  showGrid = true,
  gridStepX = 1,
  gridStepY = 1,
  showTicks = true,
  showTickLabels = true,
  axisLabels,
  originStyle = "dot",
  highlightAxes = [],
}: AxisSystemProps) {
  const { innerBounds, theme, viewport, xToSvg, yToSvg } = useMathCanvasContext();
  const transitionStyle = { transition: "opacity 220ms ease, stroke 260ms ease, fill 260ms ease" } as const;
  const xTicks = createRangeValues(viewport.xRange, gridStepX);
  const yTicks = createRangeValues(viewport.yRange, gridStepY);

  const axisXColor = highlightAxes.includes("x") ? theme.accentColor : theme.axisColor;
  const axisYColor = highlightAxes.includes("y") ? theme.accentColor : theme.axisColor;
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  const axisY = clamp(yToSvg(0), innerBounds.y, innerBounds.y + innerBounds.height);
  const axisX = clamp(xToSvg(0), innerBounds.x, innerBounds.x + innerBounds.width);
  const axisPadding = 10;
  const arrowSize = 7;

  return (
    <g data-layer="axis-system" pointerEvents="none">
      <g opacity={showGrid ? 1 : 0} style={{ transition: "opacity 220ms ease" }}>
        {xTicks.map((value) => (
          <line
            key={`grid-x-${value}`}
            x1={xToSvg(value)}
            y1={innerBounds.y}
            x2={xToSvg(value)}
            y2={innerBounds.y + innerBounds.height}
            stroke={theme.gridColor}
            strokeWidth={1}
            style={transitionStyle}
          />
        ))}
        {yTicks.map((value) => (
          <line
            key={`grid-y-${value}`}
            x1={innerBounds.x}
            y1={yToSvg(value)}
            x2={innerBounds.x + innerBounds.width}
            y2={yToSvg(value)}
            stroke={theme.gridColor}
            strokeWidth={1}
            style={transitionStyle}
          />
        ))}
      </g>

      <g opacity={showXAxis ? 1 : 0} style={{ transition: "opacity 220ms ease" }}>
        <line
          x1={innerBounds.x + axisPadding}
          y1={axisY}
          x2={innerBounds.x + innerBounds.width - axisPadding}
          y2={axisY}
          stroke={axisXColor}
          strokeWidth={2}
          strokeLinecap="round"
          style={transitionStyle}
        />
        <path
          d={`M ${innerBounds.x + innerBounds.width - axisPadding - arrowSize} ${axisY - arrowSize / 1.4} L ${innerBounds.x + innerBounds.width - axisPadding} ${axisY} L ${innerBounds.x + innerBounds.width - axisPadding - arrowSize} ${axisY + arrowSize / 1.4}`}
          fill="none"
          stroke={axisXColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={transitionStyle}
        />
      </g>
      <g opacity={showYAxis ? 1 : 0} style={{ transition: "opacity 220ms ease" }}>
        <line
          x1={axisX}
          y1={innerBounds.y + innerBounds.height - axisPadding}
          x2={axisX}
          y2={innerBounds.y + axisPadding}
          stroke={axisYColor}
          strokeWidth={2}
          strokeLinecap="round"
          style={transitionStyle}
        />
        <path
          d={`M ${axisX - arrowSize / 1.4} ${innerBounds.y + axisPadding + arrowSize} L ${axisX} ${innerBounds.y + axisPadding} L ${axisX + arrowSize / 1.4} ${innerBounds.y + axisPadding + arrowSize}`}
          fill="none"
          stroke={axisYColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={transitionStyle}
        />
      </g>

      {originStyle === "dot" && (
        <circle cx={axisX} cy={axisY} r={4} fill={theme.accentColor} opacity={0.9} />
      )}

      <g opacity={showTicks && showXAxis ? 1 : 0} style={{ transition: "opacity 220ms ease" }}>
        {xTicks.map((value) => (
          <g key={`tick-x-${value}`}>
            <line
              x1={xToSvg(value)}
              y1={axisY - 5}
              x2={xToSvg(value)}
              y2={axisY + 5}
              stroke={theme.axisColor}
              style={transitionStyle}
            />
            {value !== 0 && (
              <text
                x={xToSvg(value)}
                y={axisY + 18}
                fill={theme.labelColor}
                fontSize={11}
                textAnchor="middle"
                opacity={showTickLabels ? 1 : 0}
                style={{ transition: "opacity 220ms ease, fill 260ms ease" }}
              >
                {formatTickValue(value)}
              </text>
            )}
          </g>
        ))}
      </g>
      <g opacity={showTicks && showYAxis ? 1 : 0} style={{ transition: "opacity 220ms ease" }}>
        {yTicks.map((value) => (
          <g key={`tick-y-${value}`}>
            <line
              x1={axisX - 5}
              y1={yToSvg(value)}
              x2={axisX + 5}
              y2={yToSvg(value)}
              stroke={theme.axisColor}
              style={transitionStyle}
            />
            {value !== 0 && (
              <text
                x={axisX - 10}
                y={yToSvg(value) + 4}
                fill={theme.labelColor}
                fontSize={11}
                textAnchor="end"
                opacity={showTickLabels ? 1 : 0}
                style={{ transition: "opacity 220ms ease, fill 260ms ease" }}
              >
                {formatTickValue(value)}
              </text>
            )}
          </g>
        ))}
      </g>

      {axisLabels?.x && (
        <text
          x={innerBounds.x + innerBounds.width - 8}
          y={axisY - 10}
          fill={theme.labelColor}
          fontSize={12}
          textAnchor="end"
          style={{ transition: "fill 260ms ease, opacity 220ms ease" }}
        >
          {axisLabels.x}
        </text>
      )}
      {axisLabels?.y && (
        <text
          x={axisX + 12}
          y={innerBounds.y + 14}
          fill={theme.labelColor}
          fontSize={12}
          textAnchor="start"
          style={{ transition: "fill 260ms ease, opacity 220ms ease" }}
        >
          {axisLabels.y}
        </text>
      )}
    </g>
  );
}
