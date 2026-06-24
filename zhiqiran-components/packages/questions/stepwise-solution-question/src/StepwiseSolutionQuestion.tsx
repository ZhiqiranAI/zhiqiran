import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { StepsPanel } from "@zhiqiran/teaching-assist";

import { createStepwiseSolutionQuestionController } from "./runtime/create-stepwise-solution-question";
import type { StepwiseSolutionQuestionProps } from "./types/public-types";

interface StepDefinitionView {
  readonly id: string;
  readonly prompt: string;
  readonly expectedAnswer?: string;
  readonly keywords: readonly string[];
  readonly hint?: string;
}

function normalizeStep(step: StepwiseSolutionQuestionProps["steps"][number], index: number): StepDefinitionView {
  if (typeof step === "string") {
    return {
      id: `step-${index + 1}`,
      prompt: step,
      keywords: [],
    };
  }

  return {
    id: step.id,
    prompt: step.prompt,
    expectedAnswer: step.expectedAnswer,
    keywords: step.keywords ?? [],
    hint: step.hint,
  };
}

function buildRevealText(step: StepDefinitionView): string {
  if (step.expectedAnswer) {
    return step.expectedAnswer;
  }

  return step.keywords.join("、") || step.prompt;
}

export function StepwiseSolutionQuestion({
  title = "stepwise_solution_question",
  onEvaluationChange,
  ...definition
}: StepwiseSolutionQuestionProps) {
  const steps = useMemo(
    () => definition.steps.map((item, index) => normalizeStep(item, index)),
    [definition.steps],
  );
  const controller = useMemo(
    () => createStepwiseSolutionQuestionController(definition),
    [
      definition.id,
      definition.stem,
      JSON.stringify(definition.steps),
      definition.validationPerStep,
      definition.allowBacktrack,
      definition.showStepHints,
      definition.showStepScore,
      definition.maxAttempts,
    ],
  );
  const [responses, setResponses] = useState<string[]>(() => steps.map(() => ""));
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [unlockedStepCount, setUnlockedStepCount] = useState(1);
  const [visibleHints, setVisibleHints] = useState<boolean[]>(() => steps.map(() => false));
  const [revision, setRevision] = useState(0);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const breakdown = evaluation?.scoreResult.breakdown ?? [];

  function forceRefresh() {
    setRevision((current) => current + 1);
  }

  function updateResponse(index: number, nextValue: string) {
    setResponses((current) => current.map((item, itemIndex) => (itemIndex === index ? nextValue : item)));
  }

  async function submitResponses() {
    const result = await controller.submit(responses);
    onEvaluationChange?.(result);
    forceRefresh();
    return result;
  }

  async function validateCurrentStep() {
    const result = await submitResponses();
    if (!definition.validationPerStep) {
      return;
    }

    const currentBreakdown = result.scoreResult.breakdown?.[currentStepIndex];
    if (currentBreakdown?.matched) {
      const nextUnlocked = Math.min(steps.length, currentStepIndex + 2);
      setUnlockedStepCount(nextUnlocked);
      setCurrentStepIndex((current) => Math.min(steps.length - 1, current + 1));
    }
  }

  function showHintForCurrentStep() {
    setVisibleHints((current) =>
      current.map((item, index) => (index === currentStepIndex ? !item : item)),
    );
  }

  function resetQuestion() {
    controller.reset();
    setResponses(steps.map(() => ""));
    setCurrentStepIndex(0);
    setUnlockedStepCount(1);
    setVisibleHints(steps.map(() => false));
    forceRefresh();
  }

  function revealAnswers() {
    controller.revealAnswer();
    setResponses(steps.map((step) => buildRevealText(step)));
    setUnlockedStepCount(steps.length);
    setCurrentStepIndex(steps.length - 1);
    forceRefresh();
  }

  const stepsPanelRecords = steps.map((step, index) => {
    const status: "pending" | "current" | "completed" =
      index < currentStepIndex
        ? "completed"
        : index === currentStepIndex
          ? "current"
          : "pending";
    const breakdownItem = breakdown[index];
    const reason = visibleHints[index]
      ? step.hint ?? (step.keywords.length > 0 ? `关键词：${step.keywords.join("、")}` : "请补充关键推理。")
      : breakdownItem?.feedback;
    return {
      id: step.id,
      content: step.prompt,
      status,
      reason,
    };
  });

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>分步解题题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <div style={layoutStyle}>
        <StepsPanel
          title="steps_panel"
          steps={stepsPanelRecords}
          showNumbers={true}
          collapsible={true}
          highlightCurrentStep={true}
          allowReplay={true}
          onReplay={() => setCurrentStepIndex(0)}
        />

        <div style={{ display: "grid", gap: 12 }}>
          {steps.map((step, index) => {
            const unlocked = index < unlockedStepCount;
            const readonly =
              !unlocked ||
              sessionState.status === "revealed" ||
              (!definition.allowBacktrack && index < currentStepIndex);
            const breakdownItem = breakdown[index];
            return (
              <div key={step.id} style={stepCardStyle(index === currentStepIndex)}>
                <div style={{ fontWeight: 700 }}>步骤 {index + 1}</div>
                <div style={{ marginTop: 6, color: "#40546d" }}>{step.prompt}</div>
                <textarea
                  aria-label={`step-response-${index + 1}`}
                  value={responses[index]}
                  onChange={(event) => updateResponse(index, event.target.value)}
                  disabled={readonly}
                  style={stepEditorStyle}
                />
                {definition.showStepHints && visibleHints[index] && (
                  <div style={hintCardStyle}>
                    {step.hint ?? (step.keywords.length > 0 ? `关键词：${step.keywords.join("、")}` : "请说明本步理由。")}
                  </div>
                )}
                {definition.showStepScore && breakdownItem && (
                  <div style={{ color: "#0f4c81", fontSize: 13 }}>
                    本步评分：{breakdownItem.awardedScore}/{breakdownItem.maxScore}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div style={actionsStyle}>
        <button type="button" onClick={() => void validateCurrentStep()}>
          validate current step
        </button>
        <button type="button" onClick={showHintForCurrentStep}>
          show step hint
        </button>
        <button
          type="button"
          onClick={() =>
            setCurrentStepIndex((current) => Math.min(steps.length - 1, current + 1))
          }
          disabled={currentStepIndex >= steps.length - 1}
        >
          unlock next step
        </button>
        <button type="button" onClick={() => void submitResponses()}>
          submit all
        </button>
        <button type="button" onClick={revealAnswers}>
          reveal
        </button>
        <button type="button" onClick={resetQuestion}>
          reset
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`attempts ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`current step ${currentStepIndex + 1}/${steps.length}`} />
        <StatusChip text={`status ${sessionState.status}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "分步解题完成" : "继续完善步骤"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
          {evaluation.scoreResult.breakdown && evaluation.scoreResult.breakdown.length > 0 && (
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              {evaluation.scoreResult.breakdown.map((item, index) => (
                <div key={item.criterionId} style={stepBreakdownStyle(item.matched)}>
                  <div style={{ fontWeight: 600 }}>{index + 1}. {item.label}</div>
                  <div style={{ marginTop: 4, fontSize: 13 }}>
                    {item.awardedScore}/{item.maxScore} · {item.feedback}
                  </div>
                </div>
              ))}
            </div>
          )}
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

const layoutStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(280px, 0.9fr) minmax(0, 1.2fr)",
  gap: 16,
  alignItems: "start",
};

function stepCardStyle(active: boolean): CSSProperties {
  return {
    padding: 14,
    borderRadius: 18,
    background: active ? "rgba(47, 128, 237, 0.08)" : "#f8fafc",
    border: active ? "1px solid rgba(47, 128, 237, 0.16)" : "1px solid rgba(18, 32, 56, 0.08)",
  };
}

const stepEditorStyle: CSSProperties = {
  width: "100%",
  minHeight: 96,
  marginTop: 10,
  borderRadius: 14,
  border: "1px solid rgba(148, 163, 184, 0.28)",
  padding: 12,
  resize: "vertical",
  font: "inherit",
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 18,
  flexWrap: "wrap",
};

const hintCardStyle: CSSProperties = {
  marginTop: 10,
  padding: 10,
  borderRadius: 14,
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

function stepBreakdownStyle(matched: boolean): CSSProperties {
  return {
    padding: 12,
    borderRadius: 16,
    background: matched ? "rgba(5, 150, 105, 0.08)" : "#ffffff",
  };
}

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
