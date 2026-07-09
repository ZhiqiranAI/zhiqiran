import type { CSSProperties } from "react";

import type { InlineAnnotationProps } from "./types/public-types";
import { actionButtonStyle, chipStyle, panelSurfaceStyle } from "./ui-styles";

export function InlineAnnotation({
  text,
  position,
  temporary,
  dismissible,
  arrow,
  title = "行内批注",
  authorType = "teacher",
  onDismiss,
}: InlineAnnotationProps) {
  return (
    <div style={containerStyle(position)}>
      <div style={headerStyle}>
        <span>{title}</span>
        <span style={badgeStyle(authorType, temporary)}>
          {temporary ? "临时批注" : authorTypeLabels[authorType] ?? authorType}
        </span>
      </div>
      <div style={{ marginTop: 6, fontSize: 14, fontWeight: 600 }}>{text}</div>
      {arrow && <div style={arrowStyle}>↘ 指向当前元素</div>}
      {dismissible && onDismiss && (
        <button type="button" onClick={onDismiss} style={actionButtonStyle("ghost")}>
          关闭
        </button>
      )}
    </div>
  );
}

function containerStyle(position: { x: number; y: number }): CSSProperties {
  return {
    ...panelSurfaceStyle,
    position: "relative",
    display: "inline-flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 160,
    border: "1px solid rgba(47, 128, 237, 0.16)",
    transform: `translate(${position.x}px, ${position.y}px)`,
  };
}

const authorTypeLabels: Record<string, string> = {
  teacher: "教师",
  ai: "智能批注",
  student: "学生",
};

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  fontSize: 12,
  color: "#5b7aa5",
  letterSpacing: "0.08em",
};

function badgeStyle(authorType: string, temporary: boolean): CSSProperties {
  return {
    ...chipStyle,
    fontSize: 11,
    background: temporary ? "rgba(246, 173, 85, 0.16)" : "rgba(47, 128, 237, 0.12)",
    color: authorType === "student" ? "#7c4dff" : authorType === "ai" ? "#0f766e" : "#2f80ed",
  };
}

const arrowStyle: CSSProperties = {
  fontSize: 12,
  color: "#62748c",
};
