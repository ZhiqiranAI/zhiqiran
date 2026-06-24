import type { CSSProperties } from "react";
import type { SegmentAndAngleBoardProps } from "../types";
import { angleDegrees, boardStyle, chipRowStyle, chipStyle, distance, getThemeColors, midpoint, renderGrid, svgStyle, toSvg } from "./geometry-helpers";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };

export function SegmentAndAngleBoard({
  points,
  segments,
  angles,
  showLengths,
  showAngleValues,
  showBisector,
  showPerpendicularMarker,
  showParallelMarker,
  title = "segment_and_angle_board",
}: SegmentAndAngleBoardProps) {
  const pointMap = new Map(points.map((item) => [item.id, item]));
  const colors = getThemeColors("classic");

  return (
    <article style={boardStyle("classic")}>
      <div>
        <h3 style={titleStyle}>{title}</h3>
        <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>线段与角度联合演示，用于讲长度、角平分线、垂线和平行关系。</p>
      </div>
      <svg viewBox="0 0 520 320" style={svgStyle("classic")}>
        {renderGrid("classic")}
        {segments.map((segment) => {
          const start = pointMap.get(segment.startId)?.position;
          const end = pointMap.get(segment.endId)?.position;
          if (!start || !end) {
            return null;
          }
          const svgStart = toSvg(start);
          const svgEnd = toSvg(end);
          const mid = toSvg(midpoint(start, end));
          return (
            <g key={segment.id}>
              <line
                x1={svgStart.x}
                y1={svgStart.y}
                x2={svgEnd.x}
                y2={svgEnd.y}
                stroke={segment.highlighted ? colors.accentAlt : segment.color ?? colors.accent}
                strokeWidth={3}
                strokeLinecap="round"
              />
              {showLengths ? (
                <text x={mid.x + 8} y={mid.y - 8} fill={colors.text} fontSize={12}>
                  {distance(start, end).toFixed(2)}
                </text>
              ) : null}
            </g>
          );
        })}
        {points.map((point) => {
          const svgPoint = toSvg(point.position);
          return (
            <g key={point.id}>
              <circle cx={svgPoint.x} cy={svgPoint.y} r={6} fill={point.color ?? colors.point} />
              <text x={svgPoint.x + 8} y={svgPoint.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
                {point.label}
              </text>
            </g>
          );
        })}
        {angles.map((angle) => {
          const vertex = pointMap.get(angle.vertexId)?.position;
          const from = pointMap.get(angle.fromId)?.position;
          const to = pointMap.get(angle.toId)?.position;
          if (!vertex || !from || !to) {
            return null;
          }
          const angleValue = angleDegrees(from, vertex, to);
          const svgVertex = toSvg(vertex);
          return (
            <g key={angle.id}>
              <circle cx={svgVertex.x} cy={svgVertex.y} r={20} fill="transparent" stroke="rgba(79, 70, 229, 0.18)" />
              {showAngleValues ? (
                <text x={svgVertex.x + 18} y={svgVertex.y + 4} fill={colors.accent} fontSize={12} fontWeight={600}>
                  {angleValue.toFixed(1)}°
                </text>
              ) : null}
            </g>
          );
        })}
        {showBisector ? (
          <line x1="260" y1="160" x2="330" y2="120" stroke={colors.accentAlt} strokeDasharray="6 6" strokeWidth="2" />
        ) : null}
        {showPerpendicularMarker ? (
          <path d="M 168 170 L 168 158 L 180 158" fill="none" stroke={colors.accentAlt} strokeWidth="2" />
        ) : null}
        {showParallelMarker ? (
          <>
            <path d="M 332 90 L 346 98" fill="none" stroke={colors.accentAlt} strokeWidth="2" />
            <path d="M 340 80 L 354 88" fill="none" stroke={colors.accentAlt} strokeWidth="2" />
          </>
        ) : null}
      </svg>
      <div style={chipRowStyle()}>
        <span style={chipStyle("classic")}>{showLengths ? "显示长度" : "隐藏长度"}</span>
        <span style={chipStyle("classic")}>{showAngleValues ? "显示角度" : "隐藏角度"}</span>
        <span style={chipStyle("classic")}>{showBisector ? "显示角平分线" : "隐藏角平分线"}</span>
        <span style={chipStyle("classic")}>{showPerpendicularMarker ? "显示垂直标记" : "隐藏垂直标记"}</span>
        <span style={chipStyle("classic")}>{showParallelMarker ? "显示平行标记" : "隐藏平行标记"}</span>
      </div>
    </article>
  );
}
