import "katex/dist/katex.min.css";

import katex from "katex";
import type { CSSProperties } from "react";

import { createFormulaEngine } from "@zhiqiran/formula-engine";

import type { FormulaTransformViewProps } from "./types/public-types";

const engine = createFormulaEngine();

function getExpressionParts(expression: string): string[] {
  try {
    return engine.tokenize(expression).map((token) => token.value);
  } catch {
    return [expression];
  }
}

function diffParts(source: string, target: string): Set<string> {
  const sourceParts = new Set(getExpressionParts(source));
  return new Set(getExpressionParts(target).filter((item) => !sourceParts.has(item)));
}

function normalizeForKatex(expression: string): string {
  return expression.replaceAll("*", " \\cdot ");
}

function renderFormulaMarkup(expression: string): string | null {
  if (!expression.trim()) {
    return null;
  }

  try {
    return katex.renderToString(normalizeForKatex(expression), {
      displayMode: true,
      throwOnError: false,
      strict: "ignore",
      output: "htmlAndMathml",
    });
  } catch {
    return null;
  }
}

export function FormulaTransformView({
  sourceExpression,
  targetExpression,
  showStepDiff,
  showHighlight,
  showReasonLabels,
  steps = [],
  title = "公式变形视图",
}: FormulaTransformViewProps) {
  const changedParts = diffParts(sourceExpression, targetExpression);

  return (
    <div style={containerStyle}>
      <div style={headerLabelStyle}>{title === "formula_transform_view" ? "公式变形视图" : title}</div>
      <div style={{ marginTop: 4, fontSize: 20, fontWeight: 700 }}>公式变形对比</div>

      <div style={gridStyle}>
        <ExpressionPanel label="变形前" expression={sourceExpression} />
        <div style={{ fontSize: 32, fontWeight: 700, color: "#2f80ed" }}>→</div>
        <ExpressionPanel
          label="变形后"
          expression={targetExpression}
          highlightValues={showHighlight ? changedParts : undefined}
        />
      </div>

      {showStepDiff && steps.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>变形步骤</div>
          <div style={{ display: "grid", gap: 10 }}>
            {steps.map((step, index) => (
              <div key={step.id} style={stepCardStyle}>
                <div style={stepIndexStyle}>{index + 1}</div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{step.expression}</div>
                  {showReasonLabels && (
                    <div style={{ marginTop: 4, fontSize: 13, color: "#62748c" }}>
                      {step.reason ?? "无原因标签"}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ExpressionPanel({
  label,
  expression,
  highlightValues,
}: {
  label: string;
  expression: string;
  highlightValues?: Set<string>;
}) {
  const parts = getExpressionParts(expression);
  const markup = renderFormulaMarkup(expression);

  return (
    <div style={panelStyle}>
      <div style={headerLabelStyle}>{label}</div>
      {markup ? (
        <div
          style={formulaBlockStyle}
          dangerouslySetInnerHTML={{ __html: markup }}
        />
      ) : (
        <div style={{ marginTop: 10, color: "#8da0bc" }}>当前公式暂无法排版</div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {parts.map((part, index) => {
          const highlighted = highlightValues?.has(part) ?? false;
          return (
            <span
              key={`${part}-${index}`}
              style={{
                padding: "8px 10px",
                borderRadius: 12,
                background: highlighted ? "rgba(47, 128, 237, 0.12)" : "#ffffff",
                border: highlighted
                  ? "1px solid rgba(47, 128, 237, 0.35)"
                  : "1px solid rgba(18, 32, 56, 0.08)",
              }}
            >
              {part}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const containerStyle: CSSProperties = {
  borderRadius: 24,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  padding: 20,
  boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
  color: "#203047",
};

const gridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
  gap: 18,
  alignItems: "center",
  marginTop: 16,
};

const panelStyle: CSSProperties = {
  padding: 18,
  borderRadius: 18,
  background: "#f9fbff",
  border: "1px solid rgba(47, 128, 237, 0.12)",
};

const headerLabelStyle: CSSProperties = {
  fontSize: 12,
  color: "#5b7aa5",
  letterSpacing: "0.08em",
};

const stepCardStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  gap: 12,
  padding: 14,
  borderRadius: 16,
  background: "#f7f9fc",
};

const formulaBlockStyle: CSSProperties = {
  marginTop: 10,
  padding: "14px 16px",
  borderRadius: 14,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
  overflowX: "auto",
};

const stepIndexStyle: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 999,
  background: "#2f80ed",
  color: "#ffffff",
  display: "grid",
  placeItems: "center",
  fontSize: 13,
  fontWeight: 700,
};
