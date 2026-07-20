import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createSingleChoiceQuestionController } from "./runtime/create-single-choice-question";
import type { SingleChoiceQuestionProps } from "./types/public-types";
import { orderChoiceOptions } from "./utils/order-options";

export function SingleChoiceQuestion({
  title = "单选题",
  onEvaluationChange,
  ...definition
}: SingleChoiceQuestionProps) {
  const displayTitle = formatTitle(title);
  const displayStem = definition.stem.trim();
  const displayQuestion = definition.question.trim();
  const showTitle = shouldRenderSupplementaryText(displayTitle, [displayStem, displayQuestion]);
  const showStem = shouldRenderSupplementaryText(displayStem, [displayQuestion]);
  const controller = useMemo(
    () => createSingleChoiceQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.question,
      definition.correctOptionId,
      definition.shuffleOptions,
      definition.displayMode,
      definition.maxAttempts,
      definition.options.map((item) => item.id).join("|"),
    ],
  );
  const orderedOptions = useMemo(
    () => orderChoiceOptions(definition.options, definition.shuffleOptions, definition.id),
    [definition.id, definition.options, definition.shuffleOptions],
  );
  const [selectedOptionId, setSelectedOptionId] = useState("");
  const [revision, setRevision] = useState(0);
  const [revealedAnswer, setRevealedAnswer] = useState<string | null>(null);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const lockedOptionIds = new Set(definition.lockedOptionIds ?? []);
  const highlightedOptionIds = new Set([
    ...(definition.highlightedOptionIds ?? []),
    ...(revealedAnswer ? [revealedAnswer] : []),
  ]);

  function forceRefresh(): void {
    setRevision((current) => current + 1);
  }

  async function handleSubmit(): Promise<void> {
    const result = await controller.submit(selectedOptionId);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function handleReset(): void {
    controller.reset();
    setSelectedOptionId("");
    setRevealedAnswer(null);
    forceRefresh();
  }

  function handleReveal(): void {
    const nextState = controller.revealAnswer();
    const answer = (nextState.revealedAnswer as string | undefined) ?? null;
    setSelectedOptionId(answer ?? "");
    setRevealedAnswer(answer);
    forceRefresh();
  }

  return (
    <section key={revision} style={containerStyle}>
      {showTitle ? <div style={eyebrowStyle}>{displayTitle}</div> : null}
      {showStem ? <p style={stemStyle}>{displayStem}</p> : null}
      <div style={questionStyle(showTitle || showStem)}>{displayQuestion}</div>

      <div style={optionGridStyle(definition.displayMode)}>
        {orderedOptions.map((option) => {
          const selected = selectedOptionId === option.id;
          const highlighted = highlightedOptionIds.has(option.id);
          const locked = lockedOptionIds.has(option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              disabled={
                locked ||
                sessionState.status === "revealed" ||
                sessionState.status === "correct"
              }
              onClick={() => setSelectedOptionId(option.id)}
              style={optionButtonStyle(selected, highlighted, locked)}
            >
              <div style={optionLabelStyle}>{option.label}</div>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>{option.text}</div>
              {locked && <span style={pillStyle}>已锁定</span>}
              {highlighted && !locked && <span style={pillStyle}>高亮提示</span>}
            </button>
          );
        })}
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

      {definition.feedback && <div style={supportStyle}>提示：{definition.feedback}</div>}

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "回答正确" : "继续判断"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
        </div>
      )}

      {revealedAnswer && (
        <div style={answerRevealStyle}>
          正确答案：{orderedOptions.find((option) => option.id === revealedAnswer)?.label ?? revealedAnswer}
        </div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

function formatTitle(title: string): string {
  return title === "single_choice_question" ? "单选题" : title;
}

function shouldRenderSupplementaryText(text: string, comparedValues: string[]): boolean {
  const normalizedText = normalizeDisplayText(text);
  if (!normalizedText) {
    return false;
  }

  return comparedValues.every((value) => normalizeDisplayText(value) !== normalizedText);
}

function normalizeDisplayText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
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
  border: "2px solid rgba(12, 43, 84, 0.72)",
  background: "#ffffff",
  padding: 20,
  boxShadow: "8px 8px 0 rgba(13, 53, 103, 0.1)",
  color: "#08111b",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  color: "#2a5f9b",
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  fontWeight: 700,
};

const stemStyle: CSSProperties = {
  marginTop: 14,
  marginBottom: 8,
  lineHeight: 1.7,
  color: "#24415f",
};

function questionStyle(hasContextAbove: boolean): CSSProperties {
  return {
    marginTop: hasContextAbove ? 10 : 0,
    marginBottom: 16,
    fontSize: 16,
    fontWeight: 600,
  };
}

function optionGridStyle(displayMode: "list" | "grid"): CSSProperties {
  return {
    display: "grid",
    gap: 12,
    gridTemplateColumns: displayMode === "grid" ? "repeat(2, minmax(0, 1fr))" : "1fr",
  };
}

function optionButtonStyle(selected: boolean, highlighted: boolean, locked: boolean): CSSProperties {
  return {
    display: "grid",
    gap: 8,
    textAlign: "left",
    padding: 18,
    borderRadius: 22,
    border: selected
      ? "2px solid rgba(13, 53, 103, 0.92)"
      : highlighted
        ? "2px solid rgba(42, 111, 219, 0.7)"
        : "2px solid rgba(12, 43, 84, 0.26)",
    background: locked
      ? "#f3f5f8"
      : selected
        ? "linear-gradient(180deg, rgba(221, 234, 251, 1) 0%, rgba(241, 247, 255, 1) 100%)"
        : highlighted
          ? "linear-gradient(180deg, rgba(236, 244, 255, 1) 0%, rgba(249, 252, 255, 1) 100%)"
          : "linear-gradient(180deg, #ffffff 0%, #f7faff 100%)",
    color: locked ? "#7a8699" : "#08111b",
    cursor: locked ? "not-allowed" : "pointer",
    boxShadow: locked
      ? "none"
      : selected
        ? "6px 6px 0 rgba(13,53,103,0.18)"
        : "4px 4px 0 rgba(13,53,103,0.08)",
  };
}

const optionLabelStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: "#2a5f9b",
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
    border: "2px solid rgba(12, 43, 84, 0.3)",
    fontWeight: 700,
    letterSpacing: "0.02em",
    cursor: "pointer",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(8, 17, 27, 0.9)",
      background: "linear-gradient(180deg, #134789 0%, #0d3567 100%)",
      color: "#f8fbff",
      boxShadow: "5px 5px 0 rgba(13,53,103,0.2)",
    };
  }

  if (variant === "secondary") {
    return {
      ...base,
      background: "#edf4ff",
      color: "#0d3567",
      boxShadow: "4px 4px 0 rgba(13,53,103,0.12)",
    };
  }

  return {
    ...base,
    background: "#ffffff",
    color: "#20344f",
    boxShadow: "4px 4px 0 rgba(8,17,27,0.08)",
  };
}

function feedbackCardStyle(correct: boolean): CSSProperties {
  return {
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    background: correct ? "rgba(221, 234, 251, 0.9)" : "rgba(236, 244, 255, 0.9)",
    border: correct
      ? "2px solid rgba(13, 53, 103, 0.22)"
      : "2px solid rgba(42, 111, 219, 0.22)",
  };
}

const supportStyle: CSSProperties = {
  marginTop: 14,
  padding: 12,
  borderRadius: 14,
  background: "#edf4ff",
  border: "2px solid rgba(42, 111, 219, 0.24)",
  color: "#24415f",
};

const answerRevealStyle: CSSProperties = {
  marginTop: 16,
  padding: 12,
  borderRadius: 14,
  background: "#f8fbff",
  border: "2px solid rgba(12, 43, 84, 0.16)",
  color: "#20344f",
};

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#edf4ff",
  border: "2px solid rgba(42, 111, 219, 0.22)",
  color: "#24415f",
  fontSize: 12,
  fontWeight: 600,
};

const pillStyle: CSSProperties = {
  justifySelf: "start",
  padding: "4px 8px",
  borderRadius: 999,
  background: "#edf4ff",
  border: "2px solid rgba(42, 111, 219, 0.22)",
  fontSize: 12,
  color: "#24415f",
};
