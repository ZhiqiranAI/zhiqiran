import type { CSSProperties } from "react";
import type { PointSetProps } from "../types";
import { boardStyle, chipRowStyle, chipStyle, getThemeColors, labelPoint, renderGrid, svgStyle, toSvg } from "./geometry-helpers";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };
const listStyle: CSSProperties = { margin: 0, paddingLeft: 18, color: "#64748b", lineHeight: 1.7 };

export function PointSet({
  points,
  labelMode,
  showCoordinates,
  draggable,
  constraint,
  style,
  title = "point_set",
}: PointSetProps) {
  const colors = getThemeColors(style);
  const withCoordinates = showCoordinates || labelMode !== "name";

  return (
    <article style={boardStyle(style)}>
      <div>
        <h3 style={titleStyle}>{title}</h3>
        <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>
          点集管理视图，适合讲解坐标、标签、拖动限制与点之间的关系。
        </p>
      </div>
      <svg viewBox="0 0 520 320" style={svgStyle(style)}>
        {renderGrid(style)}
        {points.map((point) => {
          const svgPoint = toSvg(point.position);
          return (
            <g key={point.id}>
              <circle cx={svgPoint.x} cy={svgPoint.y} r={point.highlighted ? 8 : 6} fill={point.color ?? colors.point} />
              <text x={svgPoint.x + 10} y={svgPoint.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
                {labelMode === "coordinates"
                  ? `(${point.position.x.toFixed(1)}, ${point.position.y.toFixed(1)})`
                  : labelPoint(point, withCoordinates)}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={chipRowStyle()}>
        <span style={chipStyle(style)}>标签模式：{labelMode}</span>
        <span style={chipStyle(style)}>{draggable ? "允许拖动点" : "点位锁定"}</span>
        <span style={chipStyle(style)}>约束：{constraint}</span>
      </div>
      <ul style={listStyle}>
        {points.map((point) => (
          <li key={point.id}>
            {point.label}：({point.position.x.toFixed(1)}, {point.position.y.toFixed(1)})
          </li>
        ))}
      </ul>
    </article>
  );
}
