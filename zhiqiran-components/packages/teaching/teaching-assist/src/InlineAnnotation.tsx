import type { CSSProperties } from "react";

import type { InlineAnnotationProps } from "./types/public-types";

export function InlineAnnotation({
  text,
  position,
  temporary,
  dismissible,
  arrow,
  title = "inline_annotation",
  authorType = "teacher",
  onDismiss,
}: InlineAnnotationProps) {
  return (
    <div style={containerStyle(position)}>
      <div style={headerStyle}>
        <span>{title}</span>
        <span style={badgeStyle(authorType, temporary)}>
          {temporary ? "temporary" : authorType}
        </span>
      </div>
      <div style={{ marginTop: 6, fontSize: 14, fontWeight: 600 }}>{text}</div>
      {arrow && <div style={arrowStyle}>↘ 指向当前元素</div>}
      {dismissible && (
        <button type="button" onClick={onDismiss} style={actionButtonStyle}>
          关闭
        </button>
      )}
    </div>
  );
}

function containerStyle(position: { x: number; y: number }): CSSProperties {
  return {
    position: "relative",
    display: "inline-flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 160,
    padding: 14,
    borderRadius: 16,
    border: "1px solid rgba(47, 128, 237, 0.16)",
    background: "#ffffff",
    boxShadow: "0 14px 36px rgba(15, 23, 42, 0.1)",
    transform: `translate(${position.x}px, ${position.y}px)`,
  };
}

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  fontSize: 12,
  color: "#5b7aa5",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};

function badgeStyle(authorType: string, temporary: boolean): CSSProperties {
  return {
    padding: "4px 8px",
    borderRadius: 999,
    fontSize: 11,
    background: temporary ? "rgba(246, 173, 85, 0.16)" : "rgba(47, 128, 237, 0.12)",
    color: authorType === "student" ? "#7c4dff" : authorType === "ai" ? "#0f766e" : "#2f80ed",
  };
}

const arrowStyle: CSSProperties = {
  fontSize: 12,
  color: "#62748c",
};

const actionButtonStyle: CSSProperties = {
  alignSelf: "flex-start",
  marginTop: 4,
  padding: "6px 10px",
  borderRadius: 10,
  border: "1px solid rgba(18, 32, 56, 0.1)",
  background: "#f7f9fc",
};
