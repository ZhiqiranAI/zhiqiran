import type { CSSProperties } from "react";

import type { KnowledgeCardProps } from "./types/public-types";

export function KnowledgeCard({
  title,
  content,
  type,
  severity,
  example,
  showIcon,
  pinned,
  titleLabel = "knowledge_card",
  onDismiss,
  onPin,
}: KnowledgeCardProps) {
  return (
    <article style={containerStyle(severity)}>
      <div style={headerStyle}>
        <div>
          <div style={eyebrowStyle}>{titleLabel}</div>
          <div style={{ marginTop: 4, display: "flex", gap: 8, alignItems: "center" }}>
            {showIcon && <span>{iconByType[type]}</span>}
            <strong>{title}</strong>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <span style={chipStyle}>{type}</span>
          <span style={chipStyle}>{severity}</span>
          {pinned && <span style={chipStyle}>pinned</span>}
        </div>
      </div>
      <p style={contentStyle}>{content}</p>
      {example && <div style={exampleStyle}>例：{example}</div>}
      <div style={footerStyle}>
        <button type="button" onClick={onPin} style={footerButtonStyle}>
          固定
        </button>
        <button type="button" onClick={onDismiss} style={footerButtonStyle}>
          关闭
        </button>
      </div>
    </article>
  );
}

const iconByType = {
  definition: "D",
  theorem: "T",
  formula: "f(x)",
  note: "!",
} as const;

function containerStyle(severity: string): CSSProperties {
  return {
    borderRadius: 22,
    border:
      severity === "high"
        ? "1px solid rgba(239, 68, 68, 0.18)"
        : "1px solid rgba(18, 32, 56, 0.1)",
    background: "#ffffff",
    padding: 18,
    boxShadow: "0 16px 44px rgba(15, 23, 42, 0.08)",
  };
}

const headerStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "flex-start",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

const chipStyle: CSSProperties = {
  padding: "4px 8px",
  borderRadius: 999,
  background: "#f7f9fc",
  fontSize: 12,
  color: "#5f6f86",
};

const contentStyle: CSSProperties = {
  marginTop: 14,
  marginBottom: 0,
  fontSize: 14,
  lineHeight: 1.7,
  color: "#203047",
};

const exampleStyle: CSSProperties = {
  marginTop: 10,
  padding: 12,
  borderRadius: 14,
  background: "#f7f9fc",
  fontSize: 13,
  color: "#4f6078",
};

const footerStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 16,
};

const footerButtonStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
};
