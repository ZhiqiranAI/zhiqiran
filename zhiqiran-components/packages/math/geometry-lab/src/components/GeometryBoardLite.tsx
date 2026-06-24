import type { CSSProperties } from "react";
import type { GeometryBoardLiteProps } from "../types";
import { boardStyle, chipRowStyle, chipStyle, getThemeColors, renderGrid, svgStyle, toSvg } from "./geometry-helpers";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };
const noteStyle: CSSProperties = { margin: 0, color: "#64748b", lineHeight: 1.6, fontSize: 13 };

export function GeometryBoardLite({
  elements,
  showGrid,
  showCoordinates,
  showMeasurements,
  snapToGrid,
  snapToAngle,
  allowConstruction,
  allowDrag,
  theme,
  title = "geometry_board_lite",
}: GeometryBoardLiteProps) {
  const colors = getThemeColors(theme);

  return (
    <article style={boardStyle(theme)}>
      <div>
        <h3 style={titleStyle}>{title}</h3>
        <p style={noteStyle}>几何总画板，用来统一展示点、线、圆、多边形与辅助构造。</p>
      </div>
      <svg viewBox="0 0 520 320" style={svgStyle(theme)}>
        {showGrid ? renderGrid(theme) : null}
        {elements.map((element) => {
          if (element.type === "point" && element.position) {
            const point = toSvg(element.position);
            return (
              <g key={element.id}>
                <circle cx={point.x} cy={point.y} r={6} fill={element.highlighted ? colors.accentAlt : colors.point} />
                <text x={point.x + 10} y={point.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
                  {element.label ?? element.id}
                  {showCoordinates ? ` (${element.position.x}, ${element.position.y})` : ""}
                </text>
              </g>
            );
          }
          if ((element.type === "segment" || element.type === "line" || element.type === "ray") && element.from && element.to) {
            const from = toSvg(element.from);
            const to = toSvg(element.to);
            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2;
            return (
              <g key={element.id}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={element.highlighted ? colors.accentAlt : element.color ?? colors.accent}
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                {showMeasurements ? (
                  <text x={midX + 8} y={midY - 8} fill={colors.muted} fontSize={12}>
                    {element.label ?? element.id}
                  </text>
                ) : null}
              </g>
            );
          }
          if (element.type === "circle" && element.center && typeof element.radius === "number") {
            const center = toSvg(element.center);
            const edge = toSvg({ x: element.center.x + element.radius, y: element.center.y });
            return (
              <g key={element.id}>
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={Math.abs(edge.x - center.x)}
                  fill={element.highlighted ? colors.fill : "transparent"}
                  stroke={element.color ?? colors.accentAlt}
                  strokeWidth={3}
                />
                <text x={center.x + 8} y={center.y - 10} fill={colors.text} fontSize={12}>
                  {element.label ?? element.id}
                </text>
              </g>
            );
          }
          if (element.type === "polygon" && element.vertices) {
            const points = element.vertices.map((item) => {
              const svg = toSvg(item);
              return `${svg.x},${svg.y}`;
            });
            return (
              <g key={element.id}>
                <polygon
                  points={points.join(" ")}
                  fill={element.highlighted ? colors.fill : "rgba(79, 70, 229, 0.08)"}
                  stroke={element.color ?? colors.accent}
                  strokeWidth={3}
                />
              </g>
            );
          }
          return null;
        })}
      </svg>
      <div style={chipRowStyle()}>
        <span style={chipStyle(theme)}>{showGrid ? "显示网格" : "隐藏网格"}</span>
        <span style={chipStyle(theme)}>{showCoordinates ? "显示坐标" : "隐藏坐标"}</span>
        <span style={chipStyle(theme)}>{showMeasurements ? "显示测量" : "隐藏测量"}</span>
        <span style={chipStyle(theme)}>{snapToGrid ? "网格吸附" : "自由摆放"}</span>
        <span style={chipStyle(theme)}>{snapToAngle ? "角度吸附" : "不吸附角度"}</span>
        <span style={chipStyle(theme)}>{allowConstruction ? "允许作图" : "禁用作图"}</span>
        <span style={chipStyle(theme)}>{allowDrag ? "允许拖动" : "锁定拖动"}</span>
      </div>
    </article>
  );
}
