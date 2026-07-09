import { useEffect } from "react";
import type { CSSProperties } from "react";

import type { AiHintBubbleProps } from "./types/public-types";
import { actionButtonStyle, panelSurfaceStyle } from "./ui-styles";

export function AiHintBubble({
  content,
  position,
  tone,
  dismissible,
  timeout,
  targetElementId,
  title = "提示卡片",
  onDismiss,
}: AiHintBubbleProps) {
  useEffect(() => {
    if (!timeout || !onDismiss) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      onDismiss();
    }, timeout);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onDismiss, timeout]);

  return (
    <div style={containerStyle(position, tone)}>
      <div style={eyebrowStyle}>
        <span>{title}</span>
        {targetElementId && <span>目标：{targetElementId}</span>}
      </div>
      <div style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6 }}>{content}</div>
      <div style={footerStyle}>
        <span>{toneLabels[tone] ?? tone}</span>
        <span>{timeout ? `${timeout}毫秒` : "持续显示"}</span>
        {dismissible && onDismiss && (
          <button type="button" onClick={onDismiss} style={actionButtonStyle("ghost")}>
            收起
          </button>
        )}
      </div>
    </div>
  );
}

function containerStyle(position: { x: number; y: number }, tone: string): CSSProperties {
  const background =
    tone === "encouraging"
      ? "linear-gradient(135deg, #effcf7 0%, #ffffff 100%)"
      : tone === "probing"
        ? "linear-gradient(135deg, #fff8ef 0%, #ffffff 100%)"
        : "linear-gradient(135deg, #f5f9ff 0%, #ffffff 100%)";

  return {
    ...panelSurfaceStyle,
    minWidth: 240,
    maxWidth: 320,
    background,
    transform: `translate(${position.x}px, ${position.y}px)`,
  };
}

const toneLabels: Record<string, string> = {
  encouraging: "鼓励提示",
  probing: "追问提示",
  neutral: "中性提示",
};

const eyebrowStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 8,
  fontSize: 12,
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

const footerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  marginTop: 12,
  fontSize: 12,
  color: "#62748c",
  flexWrap: "wrap",
};
