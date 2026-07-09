import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createFractionBuildingQuestionController } from "./runtime/create-fraction-building-question";
import type { FractionBuildingQuestionProps } from "./types/public-types";

export function FractionBuildingQuestion({
  title = "分数构造题",
  onEvaluationChange,
  ...definition
}: FractionBuildingQuestionProps) {
  const controller = useMemo(
    () => createFractionBuildingQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.targetValue,
      definition.numerators.join("|"),
      definition.denominators.join("|"),
      definition.acceptEquivalent,
      definition.simplifyRequired,
      definition.showVisual,
      definition.maxAttempts,
    ],
  );
  const [numerator, setNumerator] = useState("");
  const [denominator, setDenominator] = useState("");
  const [highlightedPart, setHighlightedPart] = useState<"numerator" | "denominator" | null>(null);
  const [revision, setRevision] = useState(0);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const fractionText = numerator && denominator ? `${numerator}/${denominator}` : numerator || denominator ? `${numerator || "□"}/${denominator || "□"}` : "□/□";

  function forceRefresh() {
    setRevision((current) => current + 1);
  }

  async function handleSubmit() {
    const result = await controller.submit(numerator && denominator ? `${numerator}/${denominator}` : "");
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function revealAnswer() {
    controller.revealAnswer();
    forceRefresh();
  }

  function resetQuestion() {
    controller.reset();
    setNumerator("");
    setDenominator("");
    setHighlightedPart(null);
    forceRefresh();
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title === "fraction_building_question" ? "分数构造题" : title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>分数构造题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <div style={fractionCardStyle}>
        <div
          style={{
            ...fractionPartStyle,
            background: highlightedPart === "numerator" ? "rgba(14, 165, 233, 0.12)" : "#ffffff",
          }}
        >
          {numerator || "分子"}
        </div>
        <div style={{ height: 2, background: "#203047", margin: "8px 0" }} />
        <div
          style={{
            ...fractionPartStyle,
            background: highlightedPart === "denominator" ? "rgba(14, 165, 233, 0.12)" : "#ffffff",
          }}
        >
          {denominator || "分母"}
        </div>
        {definition.showVisual && (
          <div style={{ marginTop: 14, color: "#5f6f86", fontSize: 13 }}>当前分数：{fractionText}</div>
        )}
      </div>

      <div style={{ marginTop: 18 }}>
        <div style={labelStyle}>分子候选</div>
        <div style={poolStyle}>
          {definition.numerators.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`选择分子 ${item}`}
              onClick={() => setNumerator(item)}
              style={tokenButtonStyle(numerator === item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <div style={labelStyle}>分母候选</div>
        <div style={poolStyle}>
          {definition.denominators.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`选择分母 ${item}`}
              onClick={() => setDenominator(item)}
              style={tokenButtonStyle(denominator === item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div style={actionsStyle}>
        <button
          type="button"
          onClick={() => setHighlightedPart("numerator")}
          style={actionButtonStyle(highlightedPart === "numerator" ? "secondary" : "ghost")}
        >
          高亮分子
        </button>
        <button
          type="button"
          onClick={() => setHighlightedPart("denominator")}
          style={actionButtonStyle(highlightedPart === "denominator" ? "secondary" : "ghost")}
        >
          高亮分母
        </button>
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

      {definition.acceptEquivalent && (
        <div style={hintStyle}>
          {definition.simplifyRequired
            ? "提示：本题接受等值分数，但提交结果需化简。"
            : "提示：本题接受与目标值等值的分数。"}
        </div>
      )}

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "分数构造正确" : "分数仍需调整"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
        </div>
      )}

      {sessionState.status === "revealed" && (
        <div style={answerCardStyle}>参考答案：{definition.targetValue}</div>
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
};

const stemStyle: CSSProperties = {
  marginTop: 14,
  marginBottom: 18,
  lineHeight: 1.7,
  color: "#40546d",
};

const fractionCardStyle: CSSProperties = {
  width: 180,
  padding: 18,
  borderRadius: 20,
  background: "#f8fafc",
  border: "1px solid rgba(148, 163, 184, 0.2)",
};

const fractionPartStyle: CSSProperties = {
  textAlign: "center",
  padding: 10,
  borderRadius: 12,
  fontSize: 22,
  fontWeight: 700,
};

const labelStyle: CSSProperties = {
  fontSize: 13,
  color: "#53657e",
  marginBottom: 10,
};

const poolStyle: CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 18,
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
    boxShadow: "0 10px 18px rgba(15, 23, 42, 0.08)",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(37, 99, 235, 0.22)",
      background: "linear-gradient(180deg, #2f6df6 0%, #1d4ed8 100%)",
      color: "#f8fbff",
      boxShadow: "0 14px 24px rgba(37, 99, 235, 0.24)",
    };
  }

  if (variant === "secondary") {
    return {
      ...base,
      borderColor: "rgba(14, 116, 144, 0.18)",
      background: "linear-gradient(180deg, #ffffff 0%, #eef7fb 100%)",
      color: "#114a67",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
    boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.72)",
  };
}

function tokenButtonStyle(active: boolean): CSSProperties {
  return {
    minHeight: 40,
    padding: "10px 14px",
    borderRadius: 10,
    background: active
      ? "linear-gradient(180deg, #e0f2fe 0%, #bfdbfe 100%)"
      : "linear-gradient(180deg, #f8fbff 0%, #eaf3ff 100%)",
    border: active
      ? "1px solid rgba(29, 78, 216, 0.3)"
      : "1px solid rgba(59, 130, 246, 0.16)",
    color: "#1d4ed8",
    fontWeight: 700,
    boxShadow: active
      ? "0 12px 20px rgba(37, 99, 235, 0.14)"
      : "0 8px 16px rgba(37, 99, 235, 0.08)",
    cursor: "pointer",
  };
}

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
  background: "rgba(29, 78, 216, 0.08)",
  color: "#1d4ed8",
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
