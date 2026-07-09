import "katex/dist/katex.min.css";

import katex from "katex";
import type { CSSProperties } from "react";

import type { KnowledgeCardProps } from "./types/public-types";
import { actionButtonStyle, cardInsetStyle, chipStyle, panelSurfaceStyle } from "./ui-styles";

export function KnowledgeCard({
  title,
  content,
  type,
  severity,
  example,
  showIcon,
  pinned,
  titleLabel = "知识卡片",
  onDismiss,
  onPin,
}: KnowledgeCardProps) {
  const contentMarkup = type === "formula" ? renderFormulaMarkup(content) : null;
  const exampleMarkup = type === "formula" && example ? renderFormulaMarkup(example) : null;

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
          <span style={chipStyle}>{typeLabels[type]}</span>
          <span style={chipStyle}>{severityLabels[severity]}</span>
          {pinned && <span style={chipStyle}>已固定</span>}
        </div>
      </div>
      {contentMarkup ? (
        <div style={formulaCardStyle} dangerouslySetInnerHTML={{ __html: contentMarkup }} />
      ) : (
        <p style={contentStyle}>{content}</p>
      )}
      {example &&
        (exampleMarkup ? (
          <div style={exampleStyle}>
            <div style={{ marginBottom: 8, fontSize: 12, color: "#5f6f86" }}>示例</div>
            <div dangerouslySetInnerHTML={{ __html: exampleMarkup }} />
          </div>
        ) : (
          <div style={exampleStyle}>示例：{example}</div>
        ))}
      {(onPin || onDismiss) && (
        <div style={footerStyle}>
          {onPin && (
            <button type="button" onClick={onPin} style={actionButtonStyle("secondary")}>
              {pinned ? "取消固定" : "固定卡片"}
            </button>
          )}
          {onDismiss && (
            <button type="button" onClick={onDismiss} style={actionButtonStyle("ghost")}>
              关闭卡片
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function renderFormulaMarkup(expression: string): string | null {
  try {
    return katex.renderToString(expression, {
      displayMode: true,
      throwOnError: false,
      strict: "ignore",
      output: "htmlAndMathml",
    });
  } catch {
    return null;
  }
}

const iconByType = {
  definition: "D",
  theorem: "T",
  formula: "f(x)",
  note: "!",
} as const;

const typeLabels = {
  definition: "定义",
  theorem: "定理",
  formula: "公式",
  note: "备注",
} as const;

const severityLabels = {
  low: "轻度",
  medium: "中等",
  high: "重点",
} as const;

function containerStyle(severity: string): CSSProperties {
  return {
    ...panelSurfaceStyle,
    border:
      severity === "high"
        ? "1px solid rgba(239, 68, 68, 0.18)"
        : "1px solid rgba(18, 32, 56, 0.1)",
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
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

const contentStyle: CSSProperties = {
  marginTop: 14,
  marginBottom: 0,
  fontSize: 14,
  lineHeight: 1.7,
  color: "#203047",
};

const exampleStyle: CSSProperties = {
  ...cardInsetStyle,
  marginTop: 10,
  padding: 12,
  fontSize: 13,
  color: "#4f6078",
};

const formulaCardStyle: CSSProperties = {
  ...cardInsetStyle,
  marginTop: 14,
  padding: 14,
  overflowX: "auto",
};

const footerStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 16,
  flexWrap: "wrap",
};
