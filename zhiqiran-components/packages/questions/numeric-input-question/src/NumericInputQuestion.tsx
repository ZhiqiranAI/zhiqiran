import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createNumericInputQuestionController } from "./runtime/create-numeric-question";
import type { NumericInputQuestionProps } from "./types/public-types";

export function NumericInputQuestion({
  title = "数字填空题",
  onEvaluationChange,
  ...definition
}: NumericInputQuestionProps) {
  const controller = useMemo(
    () => createNumericInputQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.maxAttempts,
      definition.feedbackMode,
      definition.showUnits,
      definition.tolerance,
      definition.acceptEquivalent,
      definition.blanks.join("|"),
      definition.correctAnswers.join("|"),
    ],
  );
  const [answers, setAnswers] = useState<string[]>(() => definition.blanks.map(() => ""));
  const [revision, setRevision] = useState(0);
  const [revealedAnswer, setRevealedAnswer] = useState<readonly (number | string)[] | null>(null);
  const sessionState = controller.getState();

  function forceRefresh(): void {
    setRevision((current) => current + 1);
  }

  async function handleSubmit(): Promise<void> {
    const result = await controller.submit(answers);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function handleReset(): void {
    controller.reset();
    setAnswers(definition.blanks.map(() => ""));
    setRevealedAnswer(null);
    forceRefresh();
  }

  function handleReveal(): void {
    const nextState = controller.revealAnswer();
    setRevealedAnswer((nextState.revealedAnswer as readonly (number | string)[] | undefined) ?? null);
    forceRefresh();
  }

  const evaluation = sessionState.lastEvaluation;
  const shouldShowDetailedFeedback =
    definition.feedbackMode !== "deferred" ||
    sessionState.status === "correct" ||
    sessionState.status === "exhausted";

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{formatTitle(title)}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>数字填空题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <div style={{ display: "grid", gap: 12 }}>
        {definition.blanks.map((blank, index) => (
          <label key={blank} style={fieldStyle}>
            <span style={{ fontSize: 13, color: "#5f6f86" }}>{blank}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                aria-label={blank}
                value={answers[index] ?? ""}
                disabled={sessionState.status === "revealed" || sessionState.status === "correct"}
                onChange={(event) => {
                  const next = [...answers];
                  next[index] = event.target.value;
                  setAnswers(next);
                }}
                style={inputStyle}
              />
              {definition.showUnits && <span style={{ color: "#62748c", fontSize: 13 }}>单位</span>}
            </div>
          </label>
        ))}
      </div>

      <div style={actionsStyle}>
        <button type="button" onClick={() => void handleSubmit()} style={actionButtonStyle("primary")}>
          提交答案
        </button>
        <button type="button" onClick={handleReveal} style={actionButtonStyle("secondary")}>
          显示答案
        </button>
        <button type="button" onClick={handleReset} style={actionButtonStyle("ghost")}>
          重新作答
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`作答次数 ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`当前状态 ${statusText(sessionState.status)}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>{evaluation.scoreResult.isCorrect ? "回答正确" : "继续作答"}</div>
          <div style={{ marginTop: 6, color: "#53657e" }}>
            {shouldShowDetailedFeedback ? evaluation.feedback.message : "已记录本次作答。"}
          </div>
          {shouldShowDetailedFeedback && evaluation.remainingAttempts !== null && (
            <div style={{ marginTop: 8, fontSize: 13, color: "#62748c" }}>
              剩余次数：{evaluation.remainingAttempts}
            </div>
          )}
        </div>
      )}

      {revealedAnswer && (
        <div style={answerRevealStyle}>
          正确答案：{revealedAnswer.join("，")}
        </div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

function formatTitle(title: string): string {
  return title === "numeric_input_question" ? "数字填空题" : title;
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

const fieldStyle: CSSProperties = {
  display: "grid",
  gap: 6,
};

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 14,
  border: "1px solid rgba(18, 32, 56, 0.1)",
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

const answerRevealStyle: CSSProperties = {
  marginTop: 16,
  padding: 12,
  borderRadius: 14,
  background: "#f7f9fc",
  color: "#43556f",
};

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
