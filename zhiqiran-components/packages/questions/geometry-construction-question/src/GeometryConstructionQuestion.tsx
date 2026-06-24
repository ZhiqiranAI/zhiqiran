import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createGeometryConstructionQuestionController } from "./runtime/create-geometry-construction-question";
import type { GeometryConstructionQuestionProps } from "./types/public-types";

interface ConstructionElement {
  readonly id: string;
  readonly type: "point" | "line";
  readonly label?: string;
  readonly position?: { readonly x: number; readonly y: number };
  readonly from?: { readonly x: number; readonly y: number };
  readonly to?: { readonly x: number; readonly y: number };
}

interface ConstructionOption {
  readonly id: string;
  readonly label: string;
  readonly answer: Record<string, unknown>;
  readonly elements?: readonly ConstructionElement[];
}

interface ConstructionSpec {
  readonly requiredTool?: string;
  readonly options?: readonly ConstructionOption[];
  readonly auxiliaryLines?: readonly ConstructionElement[];
  readonly steps?: readonly string[];
}

const SVG_WIDTH = 520;
const SVG_HEIGHT = 320;
const PADDING = 36;
const DEFAULT_BOUNDS = { minX: -8, maxX: 8, minY: -6, maxY: 6 } as const;

function toSvg(x: number, y: number) {
  const usableWidth = SVG_WIDTH - PADDING * 2;
  const usableHeight = SVG_HEIGHT - PADDING * 2;
  return {
    x: PADDING + ((x - DEFAULT_BOUNDS.minX) / (DEFAULT_BOUNDS.maxX - DEFAULT_BOUNDS.minX)) * usableWidth,
    y:
      SVG_HEIGHT -
      PADDING -
      ((y - DEFAULT_BOUNDS.minY) / (DEFAULT_BOUNDS.maxY - DEFAULT_BOUNDS.minY)) * usableHeight,
  };
}

function GeometryBoardPreview({
  elements,
  auxiliaryLines,
}: {
  elements: readonly ConstructionElement[];
  auxiliaryLines: readonly ConstructionElement[];
}) {
  return (
    <svg viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} style={svgStyle}>
      {Array.from({ length: 17 }, (_, index) => index - 8).map((value) => {
        const { x } = toSvg(value, 0);
        return (
          <line
            key={`gx-${value}`}
            x1={x}
            y1={PADDING}
            x2={x}
            y2={SVG_HEIGHT - PADDING}
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth={value === 0 ? 1.4 : 1}
          />
        );
      })}
      {Array.from({ length: 13 }, (_, index) => index - 6).map((value) => {
        const { y } = toSvg(0, value);
        return (
          <line
            key={`gy-${value}`}
            x1={PADDING}
            y1={y}
            x2={SVG_WIDTH - PADDING}
            y2={y}
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth={value === 0 ? 1.4 : 1}
          />
        );
      })}

      {auxiliaryLines.map((element) => {
        if (!element.from || !element.to) {
          return null;
        }
        const from = toSvg(element.from.x, element.from.y);
        const to = toSvg(element.to.x, element.to.y);
        return (
          <line
            key={`aux-${element.id}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke="#f59e0b"
            strokeWidth={2}
            strokeDasharray="7 6"
          />
        );
      })}

      {elements.map((element) => {
        if (element.type === "point" && element.position) {
          const point = toSvg(element.position.x, element.position.y);
          return (
            <g key={element.id}>
              <circle cx={point.x} cy={point.y} r={6} fill="#2563eb" />
              <text x={point.x + 8} y={point.y - 8} fill="#203047" fontSize={12} fontWeight={600}>
                {element.label ?? element.id}
              </text>
            </g>
          );
        }

        if (element.type === "line" && element.from && element.to) {
          const from = toSvg(element.from.x, element.from.y);
          const to = toSvg(element.to.x, element.to.y);
          return (
            <line
              key={element.id}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="#7c3aed"
              strokeWidth={3}
              strokeLinecap="round"
            />
          );
        }

        return null;
      })}
    </svg>
  );
}

export function GeometryConstructionQuestion({
  title = "geometry_construction_question",
  onEvaluationChange,
  ...definition
}: GeometryConstructionQuestionProps) {
  const controller = useMemo(
    () => createGeometryConstructionQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.taskDescription,
      definition.allowedTools.join("|"),
      JSON.stringify(definition.initialElements),
      JSON.stringify(definition.expectedConstruction),
      definition.showConstructionSteps,
      definition.maxAttempts,
    ],
  );
  const constructionSpec = definition.expectedConstruction as ConstructionSpec;
  const [activeTool, setActiveTool] = useState(definition.allowedTools[0] ?? "");
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [showAuxiliary, setShowAuxiliary] = useState(false);
  const [revision, setRevision] = useState(0);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;

  const initialElements = definition.initialElements as unknown as ConstructionElement[];
  const selectedOption =
    constructionSpec.options?.find((item) => item.id === selectedOptionId) ?? null;
  const renderedElements = [...initialElements, ...(selectedOption?.elements ?? [])];

  function forceRefresh() {
    setRevision((current) => current + 1);
  }

  async function handleSubmit() {
    const answer = {
      ...constructionSpec,
      ...(selectedOption?.answer ?? {}),
      selectedTool: activeTool,
      optionId: selectedOption?.id ?? null,
    };
    const result = await controller.submit(
      JSON.stringify(answer),
    );
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function revealAnswer() {
    controller.revealAnswer();
    forceRefresh();
  }

  function resetQuestion() {
    controller.reset();
    setActiveTool(definition.allowedTools[0] ?? "");
    setSelectedOptionId(null);
    setShowAuxiliary(false);
    forceRefresh();
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>几何构造题</div>
      <p style={stemStyle}>{definition.stem}</p>
      <p style={{ marginTop: -6, color: "#5f6f86" }}>{definition.taskDescription}</p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
        {definition.allowedTools.map((tool) => (
          <button
            key={tool}
            type="button"
            onClick={() => setActiveTool(tool)}
            style={{
              ...toolStyle,
              borderColor: activeTool === tool ? "#2563eb" : "rgba(148, 163, 184, 0.22)",
              background: activeTool === tool ? "rgba(37, 99, 235, 0.08)" : "#ffffff",
            }}
          >
            {tool}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 18 }}>
        <GeometryBoardPreview
          elements={renderedElements}
          auxiliaryLines={showAuxiliary ? constructionSpec.auxiliaryLines ?? [] : []}
        />
      </div>

      {constructionSpec.options && constructionSpec.options.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 13, color: "#53657e", marginBottom: 10 }}>构造动作</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {constructionSpec.options.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setSelectedOptionId(option.id)}
                style={{
                  ...optionStyle,
                  borderColor:
                    selectedOptionId === option.id ? "#7c3aed" : "rgba(148, 163, 184, 0.22)",
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {definition.showConstructionSteps && constructionSpec.steps && (
        <div style={stepsCardStyle}>
          {constructionSpec.steps.map((step, index) => (
            <div key={`${step}-${index}`}>{index + 1}. {step}</div>
          ))}
        </div>
      )}

      <div style={actionsStyle}>
        <button type="button" onClick={() => setShowAuxiliary(true)}>
          show auxiliary
        </button>
        <button type="button" onClick={() => void handleSubmit()}>
          validate
        </button>
        <button type="button" onClick={revealAnswer}>
          reveal
        </button>
        <button type="button" onClick={resetQuestion}>
          reset
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`tool ${activeTool || "none"}`} />
        <StatusChip text={`attempts ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`status ${sessionState.status}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "构造结果正确" : "构造仍需调整"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
        </div>
      )}

      {sessionState.status === "revealed" && (
        <div style={answerCardStyle}>参考构造：{JSON.stringify(definition.expectedConstruction)}</div>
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

const svgStyle: CSSProperties = {
  width: "100%",
  maxWidth: 520,
  background: "#f8fafc",
  borderRadius: 22,
  border: "1px solid rgba(15, 23, 42, 0.08)",
};

const toolStyle: CSSProperties = {
  padding: "10px 14px",
  borderRadius: 999,
  border: "1px solid rgba(148, 163, 184, 0.22)",
  fontWeight: 700,
};

const optionStyle: CSSProperties = {
  padding: "10px 14px",
  borderRadius: 14,
  border: "1px solid rgba(148, 163, 184, 0.22)",
  background: "#faf5ff",
  color: "#5b21b6",
  fontWeight: 600,
};

const stepsCardStyle: CSSProperties = {
  marginTop: 18,
  padding: 14,
  borderRadius: 18,
  background: "#f8fafc",
  color: "#53657e",
  display: "grid",
  gap: 8,
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 18,
  flexWrap: "wrap",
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
  wordBreak: "break-all",
};

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
