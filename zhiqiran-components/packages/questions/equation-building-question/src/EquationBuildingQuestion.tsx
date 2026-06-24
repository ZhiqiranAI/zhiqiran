import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createEquationBuildingQuestionController } from "./runtime/create-equation-building-question";
import type { EquationBuildingQuestionProps } from "./types/public-types";

function shuffleTokens(tokens: readonly string[]): string[] {
  if (tokens.length <= 1) {
    return [...tokens];
  }
  return [...tokens.slice(1), tokens[0]!];
}

function buildExpression(
  template: string,
  slotIds: readonly string[],
  values: readonly string[],
): string {
  let output = template;
  slotIds.forEach((slotId, index) => {
    output = output.replaceAll(`{${slotId}}`, values[index] ?? "□");
  });
  return output;
}

export function EquationBuildingQuestion({
  title = "equation_building_question",
  onEvaluationChange,
  ...definition
}: EquationBuildingQuestionProps) {
  const controller = useMemo(
    () => createEquationBuildingQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.template,
      definition.availableTokens.join("|"),
      definition.targetSlots.join("|"),
      definition.correctConstruction,
      definition.randomizeOrder,
      definition.showHints,
      definition.maxAttempts,
    ],
  );
  const [slotValues, setSlotValues] = useState<string[]>(
    () => new Array(definition.targetSlots.length).fill(""),
  );
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);
  const [highlightedSlotIndex, setHighlightedSlotIndex] = useState<number | null>(null);
  const [revealedTokenCount, setRevealedTokenCount] = useState(0);
  const [revision, setRevision] = useState(0);
  const tokenPool = definition.randomizeOrder
    ? shuffleTokens(definition.availableTokens)
    : definition.availableTokens;
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const builtExpression = buildExpression(definition.template, definition.targetSlots, slotValues);

  function forceRefresh() {
    setRevision((current) => current + 1);
  }

  function setSlotValue(token: string) {
    setSlotValues((current) => {
      const next = [...current];
      next[activeSlotIndex] = token;
      return next;
    });
    setActiveSlotIndex((current) => Math.min(definition.targetSlots.length - 1, current + 1));
  }

  async function handleSubmit() {
    const result = await controller.submit(builtExpression.replaceAll("□", "").trim());
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function revealAnswer() {
    controller.revealAnswer();
    forceRefresh();
  }

  function resetQuestion() {
    controller.reset();
    setSlotValues(new Array(definition.targetSlots.length).fill(""));
    setActiveSlotIndex(0);
    setHighlightedSlotIndex(null);
    setRevealedTokenCount(0);
    forceRefresh();
  }

  function revealNextToken() {
    setRevealedTokenCount((current) => Math.min(tokenPool.length, current + 1));
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>结构构造题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <div style={templateCardStyle}>
        <div style={{ fontSize: 12, color: "#6b7280" }}>模板</div>
        <div style={{ marginTop: 8, fontSize: 24, fontWeight: 700 }}>{builtExpression}</div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
        {definition.targetSlots.map((slotId, index) => {
          const active = activeSlotIndex === index || highlightedSlotIndex === index;
          return (
            <button
              key={slotId}
              type="button"
              onClick={() => setActiveSlotIndex(index)}
              style={{
                ...slotStyle,
                borderColor: active ? "#7c3aed" : "rgba(148, 163, 184, 0.28)",
                background: active ? "rgba(124, 58, 237, 0.08)" : "#ffffff",
              }}
            >
              <strong>{slotId}</strong>
              <span>{slotValues[index] || "待填充"}</span>
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 18 }}>
        <div style={{ fontSize: 13, color: "#53657e", marginBottom: 10 }}>token 池</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {tokenPool.map((token, index) => (
            <button
              key={`${token}-${index}`}
              type="button"
              onClick={() => setSlotValue(token)}
              style={{
                ...tokenStyle,
                opacity: index < revealedTokenCount || revealedTokenCount === 0 ? 1 : 0.45,
              }}
            >
              {token}
            </button>
          ))}
        </div>
      </div>

      <div style={actionsStyle}>
        <button type="button" onClick={() => setHighlightedSlotIndex(activeSlotIndex)}>
          highlight slot
        </button>
        <button type="button" onClick={revealNextToken}>
          reveal token
        </button>
        <button type="button" onClick={() => setSlotValues(new Array(definition.targetSlots.length).fill("□"))}>
          insert template
        </button>
        <button type="button" onClick={() => void handleSubmit()}>
          submit
        </button>
        <button type="button" onClick={revealAnswer}>
          reveal
        </button>
        <button type="button" onClick={resetQuestion}>
          reset
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`attempts ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`status ${sessionState.status}`} />
      </div>

      {definition.showHints && sessionState.status !== "correct" && (
        <div style={hintStyle}>提示：先选择槽位，再从 token 池中插入对应结构。</div>
      )}

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "结构构造正确" : "结构仍需调整"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
        </div>
      )}

      {sessionState.status === "revealed" && (
        <div style={answerCardStyle}>参考构造：{definition.correctConstruction}</div>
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

const templateCardStyle: CSSProperties = {
  padding: 14,
  borderRadius: 18,
  background: "#f8fafc",
  border: "1px solid rgba(148, 163, 184, 0.2)",
};

const slotStyle: CSSProperties = {
  display: "grid",
  gap: 6,
  minWidth: 108,
  padding: 12,
  borderRadius: 16,
  border: "1px solid rgba(148, 163, 184, 0.28)",
};

const tokenStyle: CSSProperties = {
  padding: "10px 14px",
  borderRadius: 999,
  background: "#f5f3ff",
  border: "1px solid rgba(124, 58, 237, 0.16)",
  color: "#5b21b6",
  fontWeight: 700,
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 18,
  flexWrap: "wrap",
};

const hintStyle: CSSProperties = {
  marginTop: 16,
  padding: 12,
  borderRadius: 16,
  background: "rgba(14, 165, 233, 0.08)",
  color: "#0f4c81",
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

const answerCardStyle: CSSProperties = {
  marginTop: 18,
  padding: 14,
  borderRadius: 18,
  background: "rgba(124, 58, 237, 0.1)",
  color: "#5b21b6",
  fontWeight: 600,
};

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
