import { useEffect } from "react";
import type { CSSProperties } from "react";

import type { AiHintBubbleProps } from "./types/public-types";

export function AiHintBubble({
  content,
  position,
  tone,
  dismissible,
  timeout,
  targetElementId,
  title = "ai_hint_bubble",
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
        {targetElementId && <span>{targetElementId}</span>}
      </div>
      <div style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6 }}>{content}</div>
      <div style={footerStyle}>
        <span>{tone}</span>
        <span>{timeout ? `${timeout}ms` : "persistent"}</span>
        {dismissible && (
          <button type="button" onClick={onDismiss} style={dismissButtonStyle}>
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
    minWidth: 240,
    maxWidth: 320,
    padding: 16,
    borderRadius: 20,
    border: "1px solid rgba(18, 32, 56, 0.08)",
    background,
    boxShadow: "0 16px 44px rgba(15, 23, 42, 0.1)",
    transform: `translate(${position.x}px, ${position.y}px)`,
  };
}

const eyebrowStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 8,
  fontSize: 12,
  textTransform: "uppercase",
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
};

const dismissButtonStyle: CSSProperties = {
  marginLeft: "auto",
  padding: "6px 10px",
  borderRadius: 10,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
};
