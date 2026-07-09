import type { CSSProperties } from "react";

import type { FocusHighlightProps } from "./types/public-types";
import { chipStyle, panelSurfaceStyle } from "./ui-styles";

export function FocusHighlight({
  targetElementId,
  highlightStyle,
  pulse,
  duration,
  overlayMode,
  text,
  title = "聚焦高亮",
}: FocusHighlightProps) {
  return (
    <div style={containerStyle(highlightStyle, pulse)}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 16, fontWeight: 700 }}>{targetElementId}</div>
      <div style={{ marginTop: 8, fontSize: 13, color: "#62748c" }}>
        {text ?? "聚焦当前关键元素"}
      </div>
      <div style={highlightFrameStyle(highlightStyle, pulse)}>
        <div style={focusTargetStyle}>{targetElementId}</div>
      </div>
      <div style={metaRowStyle}>
        <span style={chipStyle}>{overlayMode === "overlay" ? "覆盖高亮" : "聚焦标记"}</span>
        <span style={chipStyle}>{pulse ? "脉冲强调" : "稳定显示"}</span>
        <span style={chipStyle}>{duration ? `${duration}毫秒` : "手动控制"}</span>
      </div>
    </div>
  );
}

function containerStyle(highlightStyle: string, pulse: boolean): CSSProperties {
  return {
    ...panelSurfaceStyle,
    display: "grid",
    gap: 2,
    border:
      highlightStyle === "fill"
        ? "1px solid rgba(255, 190, 11, 0.35)"
        : "2px dashed rgba(47, 128, 237, 0.4)",
    background:
      highlightStyle === "fill" ? "rgba(255, 190, 11, 0.12)" : "rgba(47, 128, 237, 0.08)",
    boxShadow: pulse ? "0 0 0 6px rgba(47, 128, 237, 0.08)" : panelSurfaceStyle.boxShadow,
  };
}

function highlightFrameStyle(highlightStyle: string, pulse: boolean): CSSProperties {
  return {
    marginTop: 12,
    minHeight: 92,
    borderRadius: 6,
    border:
      highlightStyle === "fill"
        ? "2px solid rgba(245, 158, 11, 0.45)"
        : "2px dashed rgba(47, 128, 237, 0.45)",
    background:
      highlightStyle === "fill" ? "rgba(255, 244, 214, 0.68)" : "rgba(239, 246, 255, 0.7)",
    display: "grid",
    placeItems: "center",
    boxShadow: pulse ? "inset 0 0 0 3px rgba(59, 130, 246, 0.12)" : "none",
  };
}

const focusTargetStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
  fontWeight: 700,
  color: "#203047",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

const metaRowStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 12,
  flexWrap: "wrap",
};
