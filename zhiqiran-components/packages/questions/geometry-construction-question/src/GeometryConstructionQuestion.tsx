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
  title = "几何构造题",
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
      <div style={eyebrowStyle}>{formatTitle(title)}</div>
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
              ...toolButtonStyle(activeTool === tool),
            }}
          >
            {toolLabel(tool)}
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
                  ...optionButtonStyle(selectedOptionId === option.id),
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
        <button
          type="button"
          onClick={() => setShowAuxiliary((current) => !current)}
          style={actionButtonStyle(showAuxiliary ? "secondary" : "ghost")}
        >
          {showAuxiliary ? "隐藏辅助线" : "显示辅助线"}
        </button>
        <button type="button" onClick={() => void handleSubmit()} style={actionButtonStyle("primary")}>
          校验构造
        </button>
        <button type="button" onClick={revealAnswer} style={actionButtonStyle("secondary")}>
          显示答案
        </button>
        <button type="button" onClick={resetQuestion} style={actionButtonStyle("ghost")}>
          重新作答
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`当前工具 ${activeTool ? toolLabel(activeTool) : "未选择"}`} />
        <StatusChip text={`作答次数 ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`当前状态 ${statusText(sessionState.status)}`} />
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
        <div style={answerCardStyle}>
          <div style={{ fontWeight: 700 }}>参考构造方案</div>
          {constructionSpec.requiredTool && (
            <div style={{ marginTop: 6 }}>推荐工具：{toolLabel(constructionSpec.requiredTool)}</div>
          )}
          {constructionSpec.steps && constructionSpec.steps.length > 0 ? (
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              {constructionSpec.steps.map((step, index) => (
                <div key={`answer-step-${index + 1}`}>{index + 1}. {step}</div>
              ))}
            </div>
          ) : (
            <div style={{ marginTop: 6 }}>请按构造逻辑依次完成选点、连线与验证。</div>
          )}
        </div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

function formatTitle(title: string): string {
  return title === "geometry_construction_question" ? "几何构造题" : title;
}

function toolLabel(tool: string): string {
  const labels: Record<string, string> = {
    point: "点",
    segment: "线段",
    line: "直线",
    ray: "射线",
    circle: "圆",
    perpendicular_bisector: "中垂线",
    angle_bisector: "角平分线",
    perpendicular: "垂线",
    parallel: "平行线",
    polygon: "多边形",
  };

  return labels[tool] ?? tool;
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

const svgStyle: CSSProperties = {
  width: "100%",
  maxWidth: 520,
  background: "#f8fafc",
  borderRadius: 22,
  border: "1px solid rgba(15, 23, 42, 0.08)",
};

const toolStyle: CSSProperties = {
  minHeight: 40,
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid rgba(148, 163, 184, 0.22)",
  fontWeight: 700,
  color: "#203047",
  boxShadow: "0 8px 16px rgba(15, 23, 42, 0.06)",
};

const optionStyle: CSSProperties = {
  minHeight: 40,
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid rgba(148, 163, 184, 0.22)",
  background: "#faf5ff",
  color: "#5b21b6",
  fontWeight: 600,
  boxShadow: "0 10px 18px rgba(91, 33, 182, 0.08)",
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
      borderColor: "rgba(124, 58, 237, 0.16)",
      background: "linear-gradient(180deg, #ffffff 0%, #f4efff 100%)",
      color: "#5b21b6",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
    boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.72)",
  };
}

function toolButtonStyle(active: boolean): CSSProperties {
  return {
    ...toolStyle,
    cursor: "pointer",
    borderColor: active ? "rgba(37, 99, 235, 0.24)" : "rgba(148, 163, 184, 0.22)",
    background: active
      ? "linear-gradient(180deg, #eef5ff 0%, #dbeafe 100%)"
      : "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
  };
}

function optionButtonStyle(active: boolean): CSSProperties {
  return {
    ...optionStyle,
    cursor: "pointer",
    borderColor: active ? "rgba(124, 58, 237, 0.26)" : "rgba(148, 163, 184, 0.22)",
    background: active
      ? "linear-gradient(180deg, #fbf7ff 0%, #f2e8ff 100%)"
      : "linear-gradient(180deg, #ffffff 0%, #faf5ff 100%)",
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
