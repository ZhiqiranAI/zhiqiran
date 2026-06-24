import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createNumericInputQuestionController } from "./runtime/create-numeric-question";
import type { NumericInputQuestionProps } from "./types/public-types";

export function NumericInputQuestion({
  title = "numeric_input_question",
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
      <div style={eyebrowStyle}>{title}</div>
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
              {definition.showUnits && <span style={{ color: "#62748c", fontSize: 13 }}>unit</span>}
            </div>
          </label>
        ))}
      </div>

      <div style={actionsStyle}>
        <button type="button" onClick={() => void handleSubmit()}>
          submit
        </button>
        <button type="button" onClick={handleReveal}>
          reveal
        </button>
        <button type="button" onClick={handleReset}>
          reset
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`attempts ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`status ${sessionState.status}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>{evaluation.scoreResult.isCorrect ? "回答正确" : "继续作答"}</div>
          <div style={{ marginTop: 6, color: "#53657e" }}>
            {shouldShowDetailedFeedback ? evaluation.feedback.message : "已记录本次作答。"}
          </div>
          {shouldShowDetailedFeedback && evaluation.remainingAttempts !== null && (
            <div style={{ marginTop: 8, fontSize: 13, color: "#62748c" }}>
              remaining attempts: {evaluation.remainingAttempts}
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
  gap: 8,
  marginTop: 18,
};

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
