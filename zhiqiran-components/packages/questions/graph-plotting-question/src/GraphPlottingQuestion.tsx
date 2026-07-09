import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createGraphPlottingQuestionController } from "./runtime/create-graph-plotting-question";
import type { GraphPlottingQuestionProps } from "./types/public-types";

type GraphShape = GraphPlottingQuestionProps["expectedShapes"][number];
interface PointLike {
  readonly x: number;
  readonly y: number;
}

const SVG_WIDTH = 520;
const SVG_HEIGHT = 320;
const PADDING = 36;
const DEFAULT_BOUNDS = { minX: -8, maxX: 8, minY: -6, maxY: 6 } as const;

function toSvg(point: PointLike) {
  const usableWidth = SVG_WIDTH - PADDING * 2;
  const usableHeight = SVG_HEIGHT - PADDING * 2;
  return {
    x: PADDING + ((point.x - DEFAULT_BOUNDS.minX) / (DEFAULT_BOUNDS.maxX - DEFAULT_BOUNDS.minX)) * usableWidth,
    y:
      SVG_HEIGHT -
      PADDING -
      ((point.y - DEFAULT_BOUNDS.minY) / (DEFAULT_BOUNDS.maxY - DEFAULT_BOUNDS.minY)) * usableHeight,
  };
}

function cloneShapes(shapes: readonly GraphShape[]): GraphPlottingQuestionProps["expectedShapes"] {
  return shapes.map((shape) => ({
    ...shape,
    position: shape.position ? { ...shape.position } : undefined,
    from: shape.from ? { ...shape.from } : undefined,
    to: shape.to ? { ...shape.to } : undefined,
    center: shape.center ? { ...shape.center } : undefined,
    vertices: shape.vertices ? shape.vertices.map((vertex) => ({ ...vertex })) : undefined,
  }));
}

function createInitialShapes(definition: GraphPlottingQuestionProps): GraphPlottingQuestionProps["expectedShapes"] {
  const snapStep = definition.snapRules.gridStep ?? 1;

  return definition.expectedShapes.map((shape, index) => {
    if (shape.position) {
      return { ...shape, position: { x: index * snapStep, y: 0 } };
    }

    if (shape.from && shape.to) {
      return {
        ...shape,
        from: { x: -snapStep, y: 0 },
        to: { x: snapStep, y: index + 1 },
      };
    }

    if (shape.center && typeof shape.radius === "number") {
      return {
        ...shape,
        center: { x: 0, y: 0 },
        radius: Math.max(1, shape.radius / 2),
      };
    }

    if (shape.vertices) {
      return {
        ...shape,
        vertices: shape.vertices.map((_, vertexIndex) => ({
          x: vertexIndex,
          y: vertexIndex % 2 === 0 ? 0 : 1,
        })),
      };
    }

    return { ...shape };
  });
}

function getThemeColors(theme: GraphPlottingQuestionProps["graphConfig"]["theme"]) {
  if (theme === "contrast") {
    return {
      surface: "#0f172a",
      panel: "#111827",
      stroke: "#f8fafc",
      accent: "#38bdf8",
      accentAlt: "#f97316",
      muted: "#94a3b8",
      fill: "rgba(56, 189, 248, 0.18)",
      point: "#f8fafc",
      text: "#f8fafc",
    };
  }

  if (theme === "soft") {
    return {
      surface: "#f8fafc",
      panel: "#eef2ff",
      stroke: "#334155",
      accent: "#6366f1",
      accentAlt: "#ec4899",
      muted: "#64748b",
      fill: "rgba(99, 102, 241, 0.12)",
      point: "#312e81",
      text: "#0f172a",
    };
  }

  return {
    surface: "#ffffff",
    panel: "#f8fafc",
    stroke: "#1f2937",
    accent: "#4f46e5",
    accentAlt: "#f59e0b",
    muted: "#64748b",
    fill: "rgba(79, 70, 229, 0.12)",
    point: "#111827",
    text: "#111827",
  };
}

function GraphBoardPreview({
  config,
  referencePoints,
  shapes,
}: {
  config: GraphPlottingQuestionProps["graphConfig"];
  referencePoints: readonly NonNullable<GraphPlottingQuestionProps["referencePoints"]>[number][];
  shapes: readonly GraphShape[];
}) {
  const colors = getThemeColors(config.theme);
  const elements: readonly GraphShape[] = [
    ...referencePoints.map((point) => ({
      id: point.id,
      type: "point" as const,
      label: point.label,
      position: point.position,
      color: point.color ?? "#9db4d8",
      highlighted: true,
    })),
    ...shapes,
  ];

  return (
    <svg
      viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
      style={{
        width: "100%",
        maxWidth: config.width ?? SVG_WIDTH,
        background: colors.panel,
        borderRadius: 22,
        border: "1px solid rgba(15, 23, 42, 0.08)",
      }}
    >
      {config.showGrid &&
        Array.from({ length: 17 }, (_, index) => index - 8).map((value) => {
          const x = toSvg({ x: value, y: 0 }).x;
          return (
            <line
              key={`vx-${value}`}
              x1={x}
              y1={PADDING}
              x2={x}
              y2={SVG_HEIGHT - PADDING}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={value === 0 ? 1.6 : 1}
            />
          );
        })}
      {config.showGrid &&
        Array.from({ length: 13 }, (_, index) => index - 6).map((value) => {
          const y = toSvg({ x: 0, y: value }).y;
          return (
            <line
              key={`hy-${value}`}
              x1={PADDING}
              y1={y}
              x2={SVG_WIDTH - PADDING}
              y2={y}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={value === 0 ? 1.6 : 1}
            />
          );
        })}
      <rect
        x={PADDING}
        y={PADDING}
        width={SVG_WIDTH - PADDING * 2}
        height={SVG_HEIGHT - PADDING * 2}
        fill="transparent"
        stroke={colors.stroke}
        strokeOpacity={0.12}
        rx={18}
      />
      {elements.map((element) => {
        if (element.position) {
          const point = toSvg(element.position);
          return (
            <g key={element.id}>
              <circle
                cx={point.x}
                cy={point.y}
                r={6}
                fill={element.highlighted ? colors.accentAlt : element.color ?? colors.point}
              />
              <text x={point.x + 10} y={point.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
                {element.label ?? element.id}
                {config.showCoordinates ? ` (${element.position.x}, ${element.position.y})` : ""}
              </text>
            </g>
          );
        }

        if (element.from && element.to) {
          const from = toSvg(element.from);
          const to = toSvg(element.to);
          return (
            <g key={element.id}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={element.color ?? colors.accent}
                strokeWidth={3}
                strokeLinecap="round"
              />
            </g>
          );
        }

        if (element.center && typeof element.radius === "number") {
          const center = toSvg(element.center);
          const edge = toSvg({ x: element.center.x + element.radius, y: element.center.y });
          return (
            <g key={element.id}>
              <circle
                cx={center.x}
                cy={center.y}
                r={Math.abs(edge.x - center.x)}
                fill={colors.fill}
                stroke={element.color ?? colors.accentAlt}
                strokeWidth={3}
              />
            </g>
          );
        }

        if (element.vertices) {
          const points = element.vertices.map((vertex) => {
            const svg = toSvg(vertex);
            return `${svg.x},${svg.y}`;
          });
          return (
            <polygon
              key={element.id}
              points={points.join(" ")}
              fill={colors.fill}
              stroke={element.color ?? colors.accent}
              strokeWidth={3}
            />
          );
        }

        return null;
      })}
    </svg>
  );
}

export function GraphPlottingQuestion({
  title = "graph_plotting_question",
  onEvaluationChange,
  ...definition
}: GraphPlottingQuestionProps) {
  const controller = useMemo(
    () => createGraphPlottingQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.maxAttempts,
      definition.tolerance,
      definition.allowFreehand,
      definition.expectedShapes.map((shape) => shape.id).join("|"),
    ],
  );
  const [shapes, setShapes] = useState<GraphPlottingQuestionProps["expectedShapes"]>(() =>
    createInitialShapes({ title, onEvaluationChange, ...definition }),
  );
  const [revision, setRevision] = useState(0);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;

  function forceRefresh(): void {
    setRevision((current) => current + 1);
  }

  function updateShape(index: number, next: Partial<GraphShape>): void {
    setShapes((current) =>
      current.map((shape, shapeIndex) => (shapeIndex === index ? { ...shape, ...next } : shape)),
    );
  }

  function updateVertex(
    shapeIndex: number,
    vertexIndex: number,
    axis: "x" | "y",
    value: number,
  ): void {
    setShapes((current) =>
      current.map((shape, currentIndex) => {
        if (currentIndex !== shapeIndex || !shape.vertices) {
          return shape;
        }

        return {
          ...shape,
          vertices: shape.vertices.map((vertex, currentVertexIndex) =>
            currentVertexIndex === vertexIndex ? { ...vertex, [axis]: value } : vertex,
          ),
        };
      }),
    );
  }

  async function handleSubmit(): Promise<void> {
    const result = await controller.submit(shapes);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function handleReset(): void {
    controller.reset();
    setShapes(createInitialShapes({ title, onEvaluationChange, ...definition }));
    forceRefresh();
  }

  function handleReveal(): void {
    controller.revealAnswer();
    setShapes(cloneShapes(definition.expectedShapes));
    forceRefresh();
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{formatTitle(title)}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>图形作答题</div>
      <p style={stemStyle}>{definition.stem}</p>
      <div style={supportStyle}>{definition.taskDescription}</div>

      <div style={{ marginTop: 16 }}>
        <GraphBoardPreview
          config={definition.graphConfig}
          referencePoints={definition.referencePoints ?? []}
          shapes={shapes}
        />
      </div>

      <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
        {shapes.map((shape, index) => (
          <div key={shape.id} style={editorCardStyle}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>
              图形 {index + 1} · {shapeTypeLabel(shape.type)}
            </div>
            {shape.position && (
              <div style={editorGridStyle}>
                <input
                  aria-label={`shape-${index + 1}-x`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.position.x}
                  onChange={(event) =>
                    updateShape(index, {
                      position: { ...shape.position!, x: Number(event.target.value || 0) },
                    })
                  }
                />
                <input
                  aria-label={`shape-${index + 1}-y`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.position.y}
                  onChange={(event) =>
                    updateShape(index, {
                      position: { ...shape.position!, y: Number(event.target.value || 0) },
                    })
                  }
                />
              </div>
            )}
            {shape.from && shape.to && (
              <div style={editorGridStyle}>
                <input
                  aria-label={`shape-${index + 1}-x1`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.from.x}
                  onChange={(event) =>
                    updateShape(index, { from: { ...shape.from!, x: Number(event.target.value || 0) } })
                  }
                />
                <input
                  aria-label={`shape-${index + 1}-y1`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.from.y}
                  onChange={(event) =>
                    updateShape(index, { from: { ...shape.from!, y: Number(event.target.value || 0) } })
                  }
                />
                <input
                  aria-label={`shape-${index + 1}-x2`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.to.x}
                  onChange={(event) =>
                    updateShape(index, { to: { ...shape.to!, x: Number(event.target.value || 0) } })
                  }
                />
                <input
                  aria-label={`shape-${index + 1}-y2`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.to.y}
                  onChange={(event) =>
                    updateShape(index, { to: { ...shape.to!, y: Number(event.target.value || 0) } })
                  }
                />
              </div>
            )}
            {shape.center && typeof shape.radius === "number" && (
              <div style={editorGridStyle}>
                <input
                  aria-label={`shape-${index + 1}-center-x`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.center.x}
                  onChange={(event) =>
                    updateShape(index, {
                      center: { ...shape.center!, x: Number(event.target.value || 0) },
                    })
                  }
                />
                <input
                  aria-label={`shape-${index + 1}-center-y`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.center.y}
                  onChange={(event) =>
                    updateShape(index, {
                      center: { ...shape.center!, y: Number(event.target.value || 0) },
                    })
                  }
                />
                <input
                  aria-label={`shape-${index + 1}-radius`}
                  type="number"
                  step={definition.snapRules.gridStep ?? 0.5}
                  value={shape.radius}
                  onChange={(event) =>
                    updateShape(index, { radius: Number(event.target.value || 0) })
                  }
                />
              </div>
            )}
            {shape.vertices && (
              <div style={{ display: "grid", gap: 8 }}>
                {shape.vertices.map((vertex, vertexIndex) => (
                  <div key={`${shape.id}-v-${vertexIndex + 1}`} style={editorGridStyle}>
                    <input
                      aria-label={`shape-${index + 1}-v${vertexIndex + 1}-x`}
                      type="number"
                      step={definition.snapRules.gridStep ?? 0.5}
                      value={vertex.x}
                      onChange={(event) =>
                        updateVertex(index, vertexIndex, "x", Number(event.target.value || 0))
                      }
                    />
                    <input
                      aria-label={`shape-${index + 1}-v${vertexIndex + 1}-y`}
                      type="number"
                      step={definition.snapRules.gridStep ?? 0.5}
                      value={vertex.y}
                      onChange={(event) =>
                        updateVertex(index, vertexIndex, "y", Number(event.target.value || 0))
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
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
        <StatusChip text={`容差 ${definition.tolerance ?? 0}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "回答正确" : "继续作图"}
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

function formatTitle(title: string): string {
  return title === "graph_plotting_question" ? "图形作答题" : title;
}

function shapeTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    point: "点",
    line: "线段",
    circle: "圆",
    polygon: "多边形",
  };

  return labels[type] ?? type;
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
  marginBottom: 8,
  lineHeight: 1.7,
  color: "#40546d",
};

const supportStyle: CSSProperties = {
  color: "#53657e",
  lineHeight: 1.7,
};

const editorCardStyle: CSSProperties = {
  padding: 14,
  borderRadius: 18,
  background: "#f7f9fc",
  border: "1px solid rgba(18, 32, 56, 0.08)",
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
      borderColor: "rgba(99, 102, 241, 0.18)",
      background: "linear-gradient(180deg, #ffffff 0%, #eef2ff 100%)",
      color: "#4338ca",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
    boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.72)",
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

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
