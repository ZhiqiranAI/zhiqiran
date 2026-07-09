import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { FormulaEditorLite } from "@zhiqiran/formula-editor-lite";
import { FormulaTransformView, SymbolPalette } from "@zhiqiran/formula-rendering";

import { createFormulaInputQuestionController } from "./runtime/create-formula-question";
import type { FormulaInputQuestionProps } from "./types/public-types";
import { appendFormulaToken } from "./utils/append-formula-token";
import { createFormulaQuestionVisualFeedback } from "./utils/create-visual-feedback";

const paletteGroups = [
  {
    id: "basic",
    label: "基础",
    symbols: ["x", "y", "+", "-", "*", "/", "(", ")", "^"],
  },
  {
    id: "advanced",
    label: "结构",
    symbols: ["\\frac", "\\sqrt"],
  },
] as const;

const templates = [
  { id: "fraction", label: "分数模板", value: "\\frac{x}{y}" },
  { id: "root", label: "根式模板", value: "\\sqrt{x}" },
] as const;

export function FormulaInputQuestion({
  title = "公式输入题",
  onEvaluationChange,
  ...definition
}: FormulaInputQuestionProps) {
  const controller = useMemo(
    () => createFormulaInputQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.expectedExpression,
      definition.equivalenceRules.join("|"),
      definition.showStructureHint,
      definition.allowSymbolPalette,
      definition.maxAttempts,
    ],
  );
  const [expression, setExpression] = useState("");
  const [revision, setRevision] = useState(0);
  const [recentSymbols, setRecentSymbols] = useState<string[]>([]);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const visualFeedback = createFormulaQuestionVisualFeedback(
    definition.expectedExpression,
    evaluation,
  );

  function forceRefresh(): void {
    setRevision((current) => current + 1);
  }

  async function handleSubmit(): Promise<void> {
    const result = await controller.submit(expression);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function insertSymbol(symbol: string): void {
    setExpression((current) => appendFormulaToken(current, symbol));
    setRecentSymbols((current) => [symbol, ...current.filter((item) => item !== symbol)].slice(0, 4));
  }

  function insertTemplate(templateId: string): void {
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
      return;
    }

    setExpression((current) => appendFormulaToken(current, template.value));
  }

  function resetQuestion(): void {
    controller.reset();
    setExpression("");
    forceRefresh();
  }

  function revealAnswer(): void {
    controller.revealAnswer();
    setExpression(definition.expectedExpression);
    forceRefresh();
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title === "formula_input_question" ? "公式输入题" : title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>公式输入题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <FormulaEditorLite
        initialExpression={expression}
        mode="input"
        showVirtualKeyboard={true}
        allowFractions={true}
        allowRoots={true}
        allowPowers={true}
        allowGreek={false}
        allowFunctions={false}
        allowedSymbols={[]}
        readonly={sessionState.status === "revealed" || sessionState.status === "correct"}
        showPreview={true}
        showStructureHints={definition.showStructureHint}
        onExpressionChange={setExpression}
      />

      {definition.allowSymbolPalette && (
        <div style={{ marginTop: 16 }}>
          <SymbolPalette
            groups={paletteGroups.map((group) => group.id)}
            showSearch={true}
            showRecent={true}
            showTemplates={true}
            paletteGroups={paletteGroups}
            templates={templates}
            recentSymbols={recentSymbols}
            pinnedSymbols={["\\frac", "\\sqrt"]}
            onInsertSymbol={insertSymbol}
            onInsertTemplate={insertTemplate}
          />
        </div>
      )}

      <div style={actionsStyle}>
        <button type="button" onClick={() => void handleSubmit()} style={actionButtonStyle("primary")}>
          提交答案
        </button>
        <button type="button" onClick={revealAnswer} style={actionButtonStyle("secondary")}>
          显示答案
        </button>
        <button type="button" onClick={resetQuestion} style={actionButtonStyle("ghost")}>
          重新作答
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`作答次数 ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`当前状态 ${statusText(sessionState.status)}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "公式等价" : "需要继续修正"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
          {evaluation.feedback.structureIssues && evaluation.feedback.structureIssues.length > 0 && (
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              {evaluation.feedback.structureIssues.map((issue, index) => (
                <div key={`${issue.kind}-${index}`} style={issueStyle}>
                  {issue.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {visualFeedback && (
        <div style={{ marginTop: 18 }}>
          <FormulaTransformView
            sourceExpression={visualFeedback.sourceExpression}
            targetExpression={visualFeedback.targetExpression}
            showStepDiff={true}
            showHighlight={true}
            showReasonLabels={true}
            steps={visualFeedback.structureIssues.map((issue, index) => ({
              id: `issue-${index + 1}`,
              expression: issue.actual ?? issue.expected ?? "structure",
              reason: issue.message,
            }))}
          />
        </div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

function statusText(status: string): string {
  const labels: Record<string, string> = {
    idle: "未作答",
    correct: "回答正确",
    incorrect: "回答错误",
    revealed: "已显示答案",
    exhausted: "次数用尽",
  };

  return labels[status] ?? status;
}

const containerStyle: CSSProperties = {
  borderRadius: 24,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  padding: 20,
  boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
  color: "#203047",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  color: "#5b7aa5",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const stemStyle: CSSProperties = {
  marginTop: 14,
  marginBottom: 18,
  lineHeight: 1.7,
  color: "#40546d",
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 10,
  marginTop: 20,
  flexWrap: "wrap",
};

function actionButtonStyle(variant: "primary" | "secondary" | "ghost"): CSSProperties {
  const base: CSSProperties = {
    minHeight: 42,
    padding: "10px 16px",
    borderRadius: 10,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    fontWeight: 700,
    letterSpacing: "0.02em",
    cursor: "pointer",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(28, 78, 216, 0.2)",
      background: "linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)",
      color: "#f8fbff",
      boxShadow: "0 12px 20px rgba(37, 99, 235, 0.22)",
    };
  }

  if (variant === "secondary") {
    return {
      ...base,
      background: "linear-gradient(180deg, #ffffff 0%, #eef4fb 100%)",
      color: "#203047",
      boxShadow: "0 10px 18px rgba(15, 23, 42, 0.08)",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
  };
}

function feedbackCardStyle(correct: boolean): CSSProperties {
  return {
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    background: correct ? "rgba(5, 150, 105, 0.08)" : "rgba(47, 128, 237, 0.08)",
    border: correct
      ? "1px solid rgba(5, 150, 105, 0.16)"
      : "1px solid rgba(47, 128, 237, 0.16)",
  };
}

const issueStyle: CSSProperties = {
  padding: 10,
  borderRadius: 12,
  background: "rgba(245, 158, 11, 0.12)",
  color: "#8a5a00",
  fontSize: 13,
};

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
