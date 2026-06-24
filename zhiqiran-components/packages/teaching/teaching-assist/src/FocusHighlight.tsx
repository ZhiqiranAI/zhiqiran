import type { CSSProperties } from "react";

import type { FocusHighlightProps } from "./types/public-types";

export function FocusHighlight({
  targetElementId,
  highlightStyle,
  pulse,
  duration,
  overlayMode,
  text,
  title = "focus_highlight",
}: FocusHighlightProps) {
  return (
    <div style={containerStyle(highlightStyle, pulse)}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 16, fontWeight: 700 }}>{targetElementId}</div>
      <div style={{ marginTop: 8, fontSize: 13, color: "#62748c" }}>
        {text ?? "聚焦当前关键元素"}
      </div>
      <div style={metaRowStyle}>
        <span>{overlayMode}</span>
        <span>{pulse ? "pulse" : "steady"}</span>
        <span>{duration ? `${duration}ms` : "manual"}</span>
      </div>
    </div>
  );
}

function containerStyle(highlightStyle: string, pulse: boolean): CSSProperties {
  return {
    display: "grid",
    gap: 2,
    padding: 16,
    borderRadius: 18,
    border:
      highlightStyle === "fill"
        ? "1px solid rgba(255, 190, 11, 0.35)"
        : "2px dashed rgba(47, 128, 237, 0.4)",
    background:
      highlightStyle === "fill" ? "rgba(255, 190, 11, 0.12)" : "rgba(47, 128, 237, 0.08)",
    boxShadow: pulse ? "0 0 0 8px rgba(47, 128, 237, 0.08)" : "none",
  };
}

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

const metaRowStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 10,
  fontSize: 12,
  color: "#5f6f86",
};
