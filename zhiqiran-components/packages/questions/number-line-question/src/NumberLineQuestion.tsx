import { useMemo, useState } from "react";
import type { CSSProperties, ReactElement } from "react";

import { createNumberLineQuestionController } from "./runtime/create-number-line-question";
import type { NumberLineQuestionProps } from "./types/public-types";

type NumberLineElement = NumberLineQuestionProps["expectedAnswer"][number];
type NumberLinePoint = Extract<NumberLineElement, { readonly type: "point" }>;
type NumberLineInterval = Extract<NumberLineElement, { readonly type: "interval" }>;

function cloneAnswerElements(
  elements: readonly NumberLineElement[],
): NumberLineQuestionProps["expectedAnswer"] {
  return elements.map((element) => {
    if (element.type === "point") {
      return { ...element };
    }

    return { ...element, range: [...element.range] as typeof element.range };
  });
}

function createInitialAnswers(definition: NumberLineQuestionProps): NumberLineQuestionProps["expectedAnswer"] {
  const [min, max] = definition.numberLineConfig.range;
  const center = Number(((min + max) / 2).toFixed(2));
  const step = definition.numberLineConfig.tickStep || 1;

  return definition.expectedAnswer.map((element, index) => {
    if (element.type === "point") {
      return {
        ...element,
        value: center + index * step,
        endpointStyle: element.endpointStyle ?? "closed",
      };
    }

    return {
      ...element,
      range: [center - step, center + step],
      leftEndpointStyle: element.leftEndpointStyle ?? "closed",
      rightEndpointStyle: element.rightEndpointStyle ?? "closed",
    };
  });
}

function toDisplayElements(
  answers: readonly NumberLineElement[],
  referencePoints: readonly NumberLineElement[],
): readonly NumberLineElement[] {
  return [
    ...referencePoints.map((element) =>
      element.type === "point"
        ? { ...element, color: element.color ?? "#9db4d8" }
        : { ...element, color: element.color ?? "#d8e2f2" },
    ),
    ...answers.map((element) =>
      element.type === "point"
        ? { ...element, color: element.color ?? "#2f80ed" }
        : { ...element, color: element.color ?? "#78a6ff" },
    ),
  ];
}

function getPointX(value: number, min: number, max: number): number {
  return 40 + ((value - min) / (max - min)) * 560;
}

function renderEndpoint(
  x: number,
  y: number,
  style: "open" | "closed",
  color: string,
): ReactElement {
  if (style === "open") {
    return <circle cx={x} cy={y} r={8} fill="#ffffff" stroke={color} strokeWidth={3} />;
  }

  return <circle cx={x} cy={y} r={8} fill={color} stroke="#ffffff" strokeWidth={2} />;
}

function NumberLinePreview({
  config,
  elements,
}: {
  config: NumberLineQuestionProps["numberLineConfig"];
  elements: readonly NumberLineElement[];
}) {
  const [min, max] = config.range;
  const ticks: number[] = [];
  for (let value = min; value <= max + 1e-6; value += config.tickStep) {
    ticks.push(Number(value.toFixed(6)));
  }

  return (
    <svg
      viewBox="0 0 640 180"
      style={{
        width: "100%",
        display: "block",
        borderRadius: 18,
        background: "#f7f9fc",
        border: "1px solid rgba(18, 32, 56, 0.08)",
      }}
    >
      <line x1={40} y1={90} x2={600} y2={90} stroke="#3d4c63" strokeWidth={3} strokeLinecap="round" />
      {config.showArrows && (
        <>
          <path d="M 590 82 L 600 90 L 590 98" fill="none" stroke="#3d4c63" strokeWidth={3} />
          <path d="M 50 82 L 40 90 L 50 98" fill="none" stroke="#3d4c63" strokeWidth={3} />
        </>
      )}
      {ticks.map((value) => {
        const x = getPointX(value, min, max);
        return (
          <g key={value}>
            <line x1={x} y1={82} x2={x} y2={98} stroke="#3d4c63" strokeWidth={2} />
            {config.showTickLabels && (
              <text x={x} y={120} textAnchor="middle" fill="#51627b" fontSize={13}>
                {value}
              </text>
            )}
          </g>
        );
      })}
      {config.showZero && min <= 0 && max >= 0 && (
        <circle cx={getPointX(0, min, max)} cy={90} r={6} fill="#2f80ed" />
      )}
      {config.showIntervals &&
        elements
          .filter((element): element is NumberLineInterval => element.type === "interval")
          .map((element) => {
            const x1 = getPointX(element.range[0], min, max);
            const x2 = getPointX(element.range[1], min, max);
            const color = element.color ?? "#78a6ff";
            return (
              <g key={element.id}>
                <line
                  x1={x1}
                  y1={90}
                  x2={x2}
                  y2={90}
                  stroke={color}
                  strokeWidth={8}
                  strokeLinecap="round"
                  opacity={0.6}
                />
                {renderEndpoint(x1, 90, element.leftEndpointStyle ?? "closed", color)}
                {renderEndpoint(x2, 90, element.rightEndpointStyle ?? "closed", color)}
              </g>
            );
          })}
      {elements
        .filter((element): element is NumberLinePoint => element.type === "point")
        .map((element) => {
          const x = getPointX(element.value, min, max);
          const color = element.color ?? "#2f80ed";
          return (
            <g key={element.id}>
              {renderEndpoint(x, 90, element.endpointStyle ?? "closed", color)}
              {element.label && (
                <text x={x} y={62} textAnchor="middle" fill="#203047" fontSize={13}>
                  {element.label}
                </text>
              )}
            </g>
          );
        })}
    </svg>
  );
}

export function NumberLineQuestion({
  title = "number_line_question",
  onEvaluationChange,
  ...definition
}: NumberLineQuestionProps) {
  const controller = useMemo(
    () => createNumberLineQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.maxAttempts,
      definition.tolerance,
      definition.expectedAnswer.map((item) => item.id).join("|"),
      (definition.referencePoints ?? []).map((item) => item.id).join("|"),
    ],
  );
  const [answers, setAnswers] = useState<NumberLineQuestionProps["expectedAnswer"]>(() =>
    createInitialAnswers({ title, onEvaluationChange, ...definition }),
  );
  const [revision, setRevision] = useState(0);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;

  function forceRefresh(): void {
    setRevision((current) => current + 1);
  }

  function updatePoint(index: number, next: Partial<NumberLinePoint>): void {
    setAnswers((current) =>
      current.map((element, elementIndex) => {
        if (elementIndex !== index || element.type !== "point") {
          return element;
        }
        return { ...element, ...next };
      }),
    );
  }

  function updateInterval(index: number, next: Partial<NumberLineInterval>): void {
    setAnswers((current) =>
      current.map((element, elementIndex) => {
        if (elementIndex !== index || element.type !== "interval") {
          return element;
        }
        return { ...element, ...next };
      }),
    );
  }

  async function handleSubmit(): Promise<void> {
    const result = await controller.submit(answers);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function handleReset(): void {
    controller.reset();
    setAnswers(createInitialAnswers({ title, onEvaluationChange, ...definition }));
    forceRefresh();
  }

  function handleReveal(): void {
    controller.revealAnswer();
    setAnswers(cloneAnswerElements(definition.expectedAnswer));
    forceRefresh();
  }

  const displayElements = toDisplayElements(answers, definition.referencePoints ?? []);

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title === "number_line_question" ? "数轴作答题" : title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>数轴作答题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <NumberLinePreview config={definition.numberLineConfig} elements={displayElements} />

      {definition.numberLineConfig.showDirectionHint && (
        <div style={supportStyle}>向右表示数值增大，向左表示数值减小。</div>
      )}

      <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
        {answers.map((element, index) =>
          element.type === "point" ? (
            <label key={element.id} style={fieldStyle}>
              <span>点 {index + 1}</span>
              <div style={editorRowStyle}>
                <input
                  aria-label={`point-${index + 1}`}
                  type="number"
                  step={definition.tolerance ?? 0.1}
                  value={element.value}
                  onChange={(event) =>
                    updatePoint(index, { value: Number(event.target.value || 0) })
                  }
                />
                <select
                  aria-label={`point-style-${index + 1}`}
                  value={element.endpointStyle ?? "closed"}
                  onChange={(event) =>
                    updatePoint(index, {
                      endpointStyle: event.target.value as NumberLinePoint["endpointStyle"],
                    })
                  }
                >
                  <option value="closed">实心点</option>
                  <option value="open">空心点</option>
                </select>
              </div>
            </label>
          ) : (
            <div key={element.id} style={fieldStyle}>
              <span>区间 {index + 1}</span>
              <div style={editorGridStyle}>
                <input
                  aria-label={`interval-${index + 1}-start`}
                  type="number"
                  step={definition.tolerance ?? 0.1}
                  value={element.range[0]}
                  onChange={(event) =>
                    updateInterval(index, {
                      range: [Number(event.target.value || 0), element.range[1]],
                    })
                  }
                />
                <input
                  aria-label={`interval-${index + 1}-end`}
                  type="number"
                  step={definition.tolerance ?? 0.1}
                  value={element.range[1]}
                  onChange={(event) =>
                    updateInterval(index, {
                      range: [element.range[0], Number(event.target.value || 0)],
                    })
                  }
                />
                <select
                  aria-label={`interval-${index + 1}-left-style`}
                  value={element.leftEndpointStyle ?? "closed"}
                  onChange={(event) =>
                    updateInterval(index, {
                      leftEndpointStyle: event.target.value as NumberLineInterval["leftEndpointStyle"],
                    })
                  }
                >
                  <option value="closed">左端实心</option>
                  <option value="open">左端空心</option>
                </select>
                <select
                  aria-label={`interval-${index + 1}-right-style`}
                  value={element.rightEndpointStyle ?? "closed"}
                  onChange={(event) =>
                    updateInterval(index, {
                      rightEndpointStyle:
                        event.target.value as NumberLineInterval["rightEndpointStyle"],
                    })
                  }
                >
                  <option value="closed">右端实心</option>
                  <option value="open">右端空心</option>
                </select>
              </div>
            </div>
          ),
        )}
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
        <StatusChip text={`容差 ${definition.tolerance ?? 0}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "回答正确" : "继续定位"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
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

const fieldStyle: CSSProperties = {
  display: "grid",
  gap: 6,
};

const editorRowStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 160px",
  gap: 8,
};

const editorGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 8,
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

const supportStyle: CSSProperties = {
  marginTop: 14,
  fontSize: 13,
  color: "#62748c",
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

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
