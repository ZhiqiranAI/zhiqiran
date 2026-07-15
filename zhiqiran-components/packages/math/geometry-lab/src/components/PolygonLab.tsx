import type { CSSProperties } from "react";
import type { PolygonLabProps } from "../types";
import { boardStyle, centroid, chipRowStyle, chipStyle, getThemeColors, polygonArea, polygonPerimeter, renderGrid, svgStyle, toSvg } from "./geometry-helpers";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };

export function PolygonLab({
  polygonType,
  vertices,
  showInteriorAngles,
  showExteriorAngles,
  showDiagonals,
  showArea,
  allowVertexDrag,
  title = "polygon_lab",
  compact = false,
}: PolygonLabProps) {
  const colors = getThemeColors("contrast");
  const center = centroid(vertices);
  const svgPoints = vertices.map((item) => toSvg(item));
  const polygonPoints = svgPoints.map((item) => `${item.x},${item.y}`).join(" ");

  return (
    <article style={boardStyle("contrast", compact)}>
      {!compact && title ? (
        <div>
          <h3 style={titleStyle}>{title}</h3>
          <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: 13 }}>多边形实验板，用于讲内角、外角、对角线和面积拆分。</p>
        </div>
      ) : null}
      <svg viewBox="0 0 520 320" style={svgStyle("contrast", compact)}>
        {renderGrid("contrast")}
        <polygon points={polygonPoints} fill="rgba(56, 189, 248, 0.12)" stroke={colors.accent} strokeWidth={3} />
        {showDiagonals
          ? svgPoints.slice(2).map((point, index) => (
              <line
                key={`diag-${index}`}
                x1={svgPoints[0]!.x}
                y1={svgPoints[0]!.y}
                x2={point.x}
                y2={point.y}
                stroke={colors.accentAlt}
                strokeDasharray="6 6"
                strokeWidth={2}
              />
            ))
          : null}
        {svgPoints.map((point, index) => (
          <g key={`vertex-${index}`}>
            <circle cx={point.x} cy={point.y} r={6} fill={colors.point} />
            <text x={point.x + 8} y={point.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
              {String.fromCharCode(65 + index)}
            </text>
          </g>
        ))}
        {showArea ? (
          <text x={toSvg(center).x + 8} y={toSvg(center).y} fill={colors.text} fontSize={14} fontWeight={600}>
            Area {polygonArea(vertices).toFixed(2)}
          </text>
        ) : null}
        {showInteriorAngles ? <text x="36" y="30" fill={colors.text} fontSize={12}>显示内角</text> : null}
        {showExteriorAngles ? <text x="120" y="30" fill={colors.text} fontSize={12}>显示外角</text> : null}
      </svg>
      <div style={chipRowStyle()}>
        <span style={chipStyle("contrast", compact)}>类型：{polygonType}</span>
        <span style={chipStyle("contrast", compact)}>顶点数：{vertices.length}</span>
        <span style={chipStyle("contrast", compact)}>周长：{polygonPerimeter(vertices).toFixed(2)}</span>
        <span style={chipStyle("contrast", compact)}>{allowVertexDrag ? "允许拖顶点" : "锁定顶点"}</span>
      </div>
    </article>
  );
}
