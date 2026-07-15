import type { CSSProperties } from "react";
import { boardStyle, chipRowStyle, chipStyle, fromPolar, getThemeColors, renderGrid, svgStyle, toSvg } from "./geometry-helpers";
import type { CircleLabProps } from "../types";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };

export function CircleLab({
  center,
  radius,
  showRadius,
  showDiameter,
  showChord,
  showArc,
  showSector,
  showTangent,
  showCentralAngle,
  showInscribedAngle,
  title = "circle_lab",
  compact = false,
}: CircleLabProps) {
  const colors = getThemeColors("classic");
  const centerSvg = toSvg(center);
  const edgePoint = toSvg({ x: center.x + radius, y: center.y });
  const radiusPx = Math.abs(edgePoint.x - centerSvg.x);
  const arcStart = toSvg(fromPolar(center, radius, 0));
  const arcEnd = toSvg(fromPolar(center, radius, 60));
  const chordLeft = toSvg({ x: center.x - radius * 0.6, y: center.y + radius * 0.25 });
  const chordRight = toSvg({ x: center.x + radius * 0.6, y: center.y + radius * 0.25 });
  const tangentPoint = toSvg({ x: center.x + radius, y: center.y });
  const inscribedTop = toSvg(fromPolar(center, radius, 120));
  const inscribedLeft = toSvg(fromPolar(center, radius, 230));
  const inscribedRight = toSvg(fromPolar(center, radius, 320));

  return (
    <article style={boardStyle("classic", compact)}>
      {!compact && title ? (
        <div>
          <h3 style={titleStyle}>{title}</h3>
          <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>圆实验板，用于讲半径、弧、扇形、切线与圆周角。</p>
        </div>
      ) : null}
      <svg viewBox="0 0 520 320" style={svgStyle("classic", compact)}>
        {renderGrid("classic")}
        <circle cx={centerSvg.x} cy={centerSvg.y} r={radiusPx} fill="rgba(79, 70, 229, 0.08)" stroke={colors.accent} strokeWidth={3} />
        <circle cx={centerSvg.x} cy={centerSvg.y} r={5} fill={colors.point} />
        <text x={centerSvg.x + 8} y={centerSvg.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>O</text>
        {showRadius ? <line x1={centerSvg.x} y1={centerSvg.y} x2={edgePoint.x} y2={edgePoint.y} stroke={colors.accentAlt} strokeWidth={3} /> : null}
        {showDiameter ? <line x1={centerSvg.x - radiusPx} y1={centerSvg.y} x2={centerSvg.x + radiusPx} y2={centerSvg.y} stroke={colors.muted} strokeDasharray="6 6" strokeWidth={2} /> : null}
        {showChord ? <line x1={chordLeft.x} y1={chordLeft.y} x2={chordRight.x} y2={chordRight.y} stroke="#db2777" strokeWidth={3} /> : null}
        {showSector ? (
          <path
            d={`M ${centerSvg.x} ${centerSvg.y} L ${arcStart.x} ${arcStart.y} A ${radiusPx} ${radiusPx} 0 0 1 ${arcEnd.x} ${arcEnd.y} Z`}
            fill="rgba(245, 158, 11, 0.2)"
            stroke="none"
          />
        ) : null}
        {showArc ? <path d={`M ${arcStart.x} ${arcStart.y} A ${radiusPx} ${radiusPx} 0 0 1 ${arcEnd.x} ${arcEnd.y}`} fill="none" stroke="#f59e0b" strokeWidth={5} strokeLinecap="round" /> : null}
        {showTangent ? <line x1={tangentPoint.x} y1={tangentPoint.y - 72} x2={tangentPoint.x} y2={tangentPoint.y + 72} stroke="#0f766e" strokeDasharray="6 6" strokeWidth={2} /> : null}
        {showCentralAngle ? (
          <>
            <line x1={centerSvg.x} y1={centerSvg.y} x2={arcStart.x} y2={arcStart.y} stroke={colors.accentAlt} strokeWidth={2} />
            <line x1={centerSvg.x} y1={centerSvg.y} x2={arcEnd.x} y2={arcEnd.y} stroke={colors.accentAlt} strokeWidth={2} />
          </>
        ) : null}
        {showInscribedAngle ? (
          <>
            <line x1={inscribedTop.x} y1={inscribedTop.y} x2={inscribedLeft.x} y2={inscribedLeft.y} stroke="#db2777" strokeWidth={2} />
            <line x1={inscribedTop.x} y1={inscribedTop.y} x2={inscribedRight.x} y2={inscribedRight.y} stroke="#db2777" strokeWidth={2} />
            <circle cx={inscribedTop.x} cy={inscribedTop.y} r={4} fill="#db2777" />
          </>
        ) : null}
      </svg>
      <div style={chipRowStyle()}>
        <span style={chipStyle("classic", compact)}>半径 {radius.toFixed(2)}</span>
        <span style={chipStyle("classic", compact)}>{showRadius ? "显示半径" : "隐藏半径"}</span>
        <span style={chipStyle("classic", compact)}>{showSector ? "显示扇形" : "隐藏扇形"}</span>
        <span style={chipStyle("classic", compact)}>{showTangent ? "显示切线" : "隐藏切线"}</span>
      </div>
    </article>
  );
}
