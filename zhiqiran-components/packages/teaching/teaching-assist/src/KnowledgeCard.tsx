import "katex/dist/katex.min.css";

import katex from "katex";
import type { CSSProperties } from "react";

import type { KnowledgeCardProps } from "./types/public-types";
import { actionButtonStyle, cardInsetStyle, chipStyle, panelSurfaceStyle } from "./ui-styles";

export function KnowledgeCard({
  title,
  content,
  summary,
  bullets,
  pitfalls,
  answerTemplate,
  scenarios,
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
  const hasStructuredContent =
    Boolean(summary) ||
    Boolean(answerTemplate) ||
    Boolean(bullets?.length) ||
    Boolean(pitfalls?.length) ||
    Boolean(scenarios?.length);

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
          {pinned && <span style={chipStyle}>已保留</span>}
        </div>
      </div>
      {summary ? <div style={summaryStyle}>{summary}</div> : null}
      {contentMarkup ? (
        <div style={formulaCardStyle} dangerouslySetInnerHTML={{ __html: contentMarkup }} />
      ) : (
        <p style={hasStructuredContent ? contentSupportingStyle : contentStyle}>{content}</p>
      )}
      {bullets && bullets.length > 0 ? (
        <div style={sectionStyle}>
          <div style={sectionTitleStyle}>关键要点</div>
          <ol style={listStyle}>
            {bullets.map((item, index) => (
              <li key={`${title}-bullet-${index}`}>{item}</li>
            ))}
          </ol>
        </div>
      ) : null}
      {pitfalls && pitfalls.length > 0 ? (
        <div style={sectionStyle}>
          <div style={sectionTitleStyle}>易错提醒</div>
          <ul style={listStyle}>
            {pitfalls.map((item, index) => (
              <li key={`${title}-pitfall-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {answerTemplate ? (
        <div style={templateStyle}>
          <div style={sectionTitleStyle}>答题模板</div>
          <div style={templateTextStyle}>{answerTemplate}</div>
        </div>
      ) : null}
      {example &&
        (exampleMarkup ? (
          <div style={exampleStyle}>
            <div style={{ marginBottom: 8, fontSize: 12, color: "#5f6f86" }}>示例</div>
            <div dangerouslySetInnerHTML={{ __html: exampleMarkup }} />
          </div>
        ) : (
          <div style={exampleStyle}>示例：{example}</div>
        ))}
      {scenarios && scenarios.length > 0 ? (
        <div style={sectionStyle}>
          <div style={sectionTitleStyle}>适用场景</div>
          <div style={scenarioListStyle}>
            {scenarios.map((item, index) => (
              <span key={`${title}-scenario-${index}`} style={scenarioChipStyle}>
                {item}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {(onPin || onDismiss) && (
        <div style={footerStyle}>
          {onPin && !pinned && (
            <button type="button" onClick={onPin} style={actionButtonStyle("secondary")}>
              保留卡片，继续学习
            </button>
          )}
          {onDismiss && (
            <button type="button" onClick={onDismiss} style={actionButtonStyle("ghost")}>
              收起卡片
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

const contentSupportingStyle: CSSProperties = {
  ...contentStyle,
  marginTop: 12,
  color: "#40546d",
};

const summaryStyle: CSSProperties = {
  ...cardInsetStyle,
  marginTop: 14,
  padding: 12,
  fontSize: 13,
  lineHeight: 1.75,
  color: "#114a67",
  fontWeight: 600,
  background: "linear-gradient(180deg, rgba(239, 247, 251, 0.96) 0%, rgba(247, 250, 252, 0.96) 100%)",
  border: "1px solid rgba(14, 116, 144, 0.12)",
};

const sectionStyle: CSSProperties = {
  marginTop: 14,
};

const sectionTitleStyle: CSSProperties = {
  fontSize: 12,
  letterSpacing: "0.04em",
  color: "#5f6f86",
  fontWeight: 700,
};

const listStyle: CSSProperties = {
  margin: "8px 0 0",
  paddingLeft: 18,
  display: "grid",
  gap: 8,
  fontSize: 13,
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

const templateStyle: CSSProperties = {
  ...cardInsetStyle,
  marginTop: 12,
  padding: 12,
};

const templateTextStyle: CSSProperties = {
  marginTop: 8,
  fontSize: 13,
  lineHeight: 1.8,
  color: "#203047",
  whiteSpace: "pre-wrap",
};

const scenarioListStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  marginTop: 8,
};

const scenarioChipStyle: CSSProperties = {
  ...chipStyle,
  minHeight: 30,
  padding: "6px 10px",
};

const footerStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 16,
  flexWrap: "wrap",
};
