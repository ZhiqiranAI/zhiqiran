import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createMultipleChoiceQuestionController } from "./runtime/create-multiple-choice-question";
import type { MultipleChoiceQuestionProps } from "./types/public-types";
import { orderChoiceOptions } from "./utils/order-options";

export function MultipleChoiceQuestion({
  title = "multiple_choice_question",
  onEvaluationChange,
  ...definition
}: MultipleChoiceQuestionProps) {
  const controller = useMemo(
    () => createMultipleChoiceQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.question,
      definition.correctOptionIds.join("|"),
      definition.shuffleOptions,
      definition.maxSelections,
      definition.maxAttempts,
      definition.options.map((item) => item.id).join("|"),
    ],
  );
  const orderedOptions = useMemo(
    () => orderChoiceOptions(definition.options, definition.shuffleOptions, definition.id),
    [definition.id, definition.options, definition.shuffleOptions],
  );
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const [revealedAnswer, setRevealedAnswer] = useState<readonly string[] | null>(null);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const lockedOptionIds = new Set(definition.lockedOptionIds ?? []);
  const highlightedOptionIds = new Set([
    ...(definition.highlightedOptionIds ?? []),
    ...(revealedAnswer ?? []),
  ]);
  const atSelectionLimit =
    typeof definition.maxSelections === "number" &&
    selectedOptionIds.length >= definition.maxSelections;

  function forceRefresh(): void {
    setRevision((current) => current + 1);
  }

  function toggleOption(optionId: string): void {
    setSelectedOptionIds((current) => {
      if (current.includes(optionId)) {
        return current.filter((item) => item !== optionId);
      }

      if (typeof definition.maxSelections === "number" && current.length >= definition.maxSelections) {
        return current;
      }

      return [...current, optionId];
    });
  }

  async function handleSubmit(): Promise<void> {
    const result = await controller.submit(selectedOptionIds);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function handleReset(): void {
    controller.reset();
    setSelectedOptionIds([]);
    setRevealedAnswer(null);
    forceRefresh();
  }

  function handleReveal(): void {
    const nextState = controller.revealAnswer();
    const answer = (nextState.revealedAnswer as readonly string[] | undefined) ?? null;
    setSelectedOptionIds(answer ? [...answer] : []);
    setRevealedAnswer(answer);
    forceRefresh();
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>多选题</div>
      <p style={stemStyle}>{definition.stem}</p>
      <div style={questionStyle}>{definition.question}</div>

      <div style={{ marginBottom: 14, color: "#62748c", fontSize: 13 }}>
        最多选择：{definition.maxSelections ?? "不限"}
      </div>

      <div style={optionGridStyle}>
        {orderedOptions.map((option) => {
          const selected = selectedOptionIds.includes(option.id);
          const highlighted = highlightedOptionIds.has(option.id);
          const locked = lockedOptionIds.has(option.id);
          const disabled =
            locked ||
            sessionState.status === "revealed" ||
            sessionState.status === "correct" ||
            (!selected && atSelectionLimit);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => toggleOption(option.id)}
              style={optionButtonStyle(selected, highlighted, locked)}
            >
              <div style={optionLabelStyle}>{option.label}</div>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>{option.text}</div>
              {locked && <span style={pillStyle}>locked</span>}
              {highlighted && !locked && <span style={pillStyle}>highlight</span>}
            </button>
          );
        })}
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
        <StatusChip text={`selected ${selectedOptionIds.length}`} />
        <StatusChip text={`status ${sessionState.status}`} />
      </div>

      {definition.feedback && <div style={supportStyle}>提示：{definition.feedback}</div>}

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "回答正确" : "继续筛选"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
        </div>
      )}

      {revealedAnswer && (
        <div style={answerRevealStyle}>
          正确答案：
          {orderedOptions
            .filter((option) => revealedAnswer.includes(option.id))
            .map((option) => option.label)
            .join("，")}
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
  marginBottom: 8,
  lineHeight: 1.7,
  color: "#40546d",
};

const questionStyle: CSSProperties = {
  marginBottom: 12,
  fontSize: 16,
  fontWeight: 600,
};

const optionGridStyle: CSSProperties = {
  display: "grid",
  gap: 12,
};

function optionButtonStyle(selected: boolean, highlighted: boolean, locked: boolean): CSSProperties {
  return {
    display: "grid",
    gap: 8,
    textAlign: "left",
    padding: 16,
    borderRadius: 18,
    border: selected
      ? "1px solid rgba(47, 128, 237, 0.32)"
      : highlighted
        ? "1px solid rgba(245, 158, 11, 0.28)"
        : "1px solid rgba(18, 32, 56, 0.1)",
    background: locked
      ? "#f3f5f8"
      : selected
        ? "rgba(47, 128, 237, 0.08)"
        : highlighted
          ? "rgba(245, 158, 11, 0.08)"
          : "#ffffff",
    color: locked ? "#7a8699" : "#203047",
    cursor: locked ? "not-allowed" : "pointer",
  };
}

const optionLabelStyle: CSSProperties = {
  fontSize: 13,
  fontWeight: 700,
  color: "#5b7aa5",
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

const supportStyle: CSSProperties = {
  marginTop: 14,
  padding: 12,
  borderRadius: 14,
  background: "#f7f9fc",
  color: "#53657e",
};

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

const pillStyle: CSSProperties = {
  justifySelf: "start",
  padding: "4px 8px",
  borderRadius: 999,
  background: "rgba(18, 32, 56, 0.08)",
  fontSize: 12,
  color: "#5f6f86",
};
