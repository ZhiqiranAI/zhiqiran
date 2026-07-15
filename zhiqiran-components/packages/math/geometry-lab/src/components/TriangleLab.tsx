import type { CSSProperties } from "react";
import type { Point2D } from "@zhiqiran/shared-types";
import type { TriangleLabProps } from "../types";
import {
  angleDegrees,
  boardStyle,
  centroid,
  chipRowStyle,
  chipStyle,
  distance,
  getThemeColors,
  lineIntersection,
  midpoint,
  renderGrid,
  svgStyle,
  toSvg,
  triangleArea,
} from "./geometry-helpers";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };

function footOfAltitude(a: Point2D, b: Point2D, c: Point2D): Point2D {
  const abx = c.x - b.x;
  const aby = c.y - b.y;
  const t = ((a.x - b.x) * abx + (a.y - b.y) * aby) / (abx * abx + aby * aby);
  return { x: b.x + t * abx, y: b.y + t * aby };
}

export function TriangleLab({
  vertices,
  showSideLengths,
  showAngles,
  showArea,
  showPerimeter,
  showAltitude,
  showMedian,
  showAngleBisector,
  showCircumcenter,
  showIncenter,
  showCentroid,
  showOrthocenter,
  title = "triangle_lab",
  compact = false,
}: TriangleLabProps) {
  const [a, b, c] = vertices;
  const colors = getThemeColors("soft");
  const sideAB = distance(a, b);
  const sideBC = distance(b, c);
  const sideCA = distance(c, a);
  const center = centroid(vertices);
  const altitudeFoot = footOfAltitude(a, b, c);
  const medianPoint = midpoint(b, c);
  const bisectorPoint = midpoint(a, midpoint(b, c));
  const circumcenter = lineIntersection(
    midpoint(a, b),
    { x: midpoint(a, b).x - (b.y - a.y), y: midpoint(a, b).y + (b.x - a.x) },
    midpoint(a, c),
    { x: midpoint(a, c).x - (c.y - a.y), y: midpoint(a, c).y + (c.x - a.x) },
  );
  const incenter = {
    x: (sideBC * a.x + sideCA * b.x + sideAB * c.x) / (sideAB + sideBC + sideCA),
    y: (sideBC * a.y + sideCA * b.y + sideAB * c.y) / (sideAB + sideBC + sideCA),
  };
  const orthocenter = lineIntersection(
    a,
    altitudeFoot,
    b,
    footOfAltitude(b, a, c),
  );

  return (
    <article style={boardStyle("soft", compact)}>
      {!compact && title ? (
        <div>
          <h3 style={titleStyle}>{title}</h3>
          <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>三角形实验板，用来讲边长、角度、面积和重要中心。</p>
        </div>
      ) : null}
      <svg viewBox="0 0 520 320" style={svgStyle("soft", compact)}>
        {renderGrid("soft")}
        <polygon
          points={vertices.map((item) => {
            const point = toSvg(item);
            return `${point.x},${point.y}`;
          }).join(" ")}
          fill="rgba(99, 102, 241, 0.12)"
          stroke={colors.accent}
          strokeWidth={3}
        />
        {showAltitude ? (
          <line
            x1={toSvg(a).x}
            y1={toSvg(a).y}
            x2={toSvg(altitudeFoot).x}
            y2={toSvg(altitudeFoot).y}
            stroke={colors.accentAlt}
            strokeDasharray="6 6"
            strokeWidth={2}
          />
        ) : null}
        {showMedian ? (
          <line x1={toSvg(a).x} y1={toSvg(a).y} x2={toSvg(medianPoint).x} y2={toSvg(medianPoint).y} stroke={colors.muted} strokeDasharray="6 6" strokeWidth={2} />
        ) : null}
        {showAngleBisector ? (
          <line x1={toSvg(a).x} y1={toSvg(a).y} x2={toSvg(bisectorPoint).x} y2={toSvg(bisectorPoint).y} stroke={colors.accent} strokeDasharray="4 6" strokeWidth={2} />
        ) : null}
        {[a, b, c].map((item, index) => {
          const point = toSvg(item);
          const label = ["A", "B", "C"][index]!;
          return (
            <g key={label}>
              <circle cx={point.x} cy={point.y} r={6} fill={colors.point} />
              <text x={point.x + 8} y={point.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
                {label}
              </text>
            </g>
          );
        })}
        {showCentroid ? (
          <g>
            <circle cx={toSvg(center).x} cy={toSvg(center).y} r={5} fill={colors.accentAlt} />
            <text x={toSvg(center).x + 8} y={toSvg(center).y - 10} fill={colors.text} fontSize={12}>G</text>
          </g>
        ) : null}
        {showCircumcenter && circumcenter ? (
          <g>
            <circle cx={toSvg(circumcenter).x} cy={toSvg(circumcenter).y} r={5} fill="#0f766e" />
            <text x={toSvg(circumcenter).x + 8} y={toSvg(circumcenter).y - 10} fill={colors.text} fontSize={12}>O</text>
          </g>
        ) : null}
        {showIncenter ? (
          <g>
            <circle cx={toSvg(incenter).x} cy={toSvg(incenter).y} r={5} fill="#db2777" />
            <text x={toSvg(incenter).x + 8} y={toSvg(incenter).y - 10} fill={colors.text} fontSize={12}>I</text>
          </g>
        ) : null}
        {showOrthocenter && orthocenter ? (
          <g>
            <circle cx={toSvg(orthocenter).x} cy={toSvg(orthocenter).y} r={5} fill="#b45309" />
            <text x={toSvg(orthocenter).x + 8} y={toSvg(orthocenter).y - 10} fill={colors.text} fontSize={12}>H</text>
          </g>
        ) : null}
      </svg>
      <div style={chipRowStyle()}>
        {showSideLengths ? <span style={chipStyle("soft", compact)}>AB {sideAB.toFixed(2)} / BC {sideBC.toFixed(2)} / CA {sideCA.toFixed(2)}</span> : null}
        {showAngles ? <span style={chipStyle("soft", compact)}>∠A {angleDegrees(b, a, c).toFixed(1)}° / ∠B {angleDegrees(a, b, c).toFixed(1)}° / ∠C {angleDegrees(a, c, b).toFixed(1)}°</span> : null}
        {showArea ? <span style={chipStyle("soft", compact)}>面积 {triangleArea(vertices).toFixed(2)}</span> : null}
        {showPerimeter ? <span style={chipStyle("soft", compact)}>周长 {(sideAB + sideBC + sideCA).toFixed(2)}</span> : null}
      </div>
    </article>
  );
}
