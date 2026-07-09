import { Component, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ErrorInfo, ReactNode } from "react";

import {
  DEFAULT_QUESTION_PLAYGROUND_PRESET_ID,
  QUESTION_PLAYGROUND_PRESETS,
} from "./fixtures/presets";
import { questionRendererRegistry } from "./registry";
import type {
  QuestionPlaygroundExternalEvaluation,
  QuestionPlaygroundPreset,
  QuestionPlaygroundProps,
  SupportedQuestionDefinition,
  SupportedQuestionType,
} from "./types/public-types";

type ExternalSessionStatus = "idle" | "incorrect" | "correct" | "exhausted";

class PreviewErrorBoundary extends Component<
  {
    readonly resetKey: string;
    readonly children: ReactNode;
  },
  {
    readonly errorMessage: string | null;
  }
> {
  public override state = {
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error) {
    return {
      errorMessage: error.message || "题型预览渲染失败。",
    };
  }

  public override componentDidUpdate(prevProps: Readonly<{ resetKey: string }>): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.errorMessage) {
      this.setState({
        errorMessage: null,
      });
    }
  }

  public override componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {}

  public override render() {
    if (this.state.errorMessage) {
      return (
        <div role="alert" style={errorBannerStyle}>
          题型预览降级中：{this.state.errorMessage}
        </div>
      );
    }

    return this.props.children;
  }
}

function formatPresetJson(definition: SupportedQuestionDefinition): string {
  return JSON.stringify(definition, null, 2);
}

function isSupportedQuestionType(value: unknown): value is SupportedQuestionType {
  return typeof value === "string" && value in questionRendererRegistry;
}

function parseDefinition(json: string): {
  definition: SupportedQuestionDefinition | null;
  error: string | null;
} {
  try {
    const parsed = JSON.parse(json) as { type?: unknown };
    if (!isSupportedQuestionType(parsed.type)) {
      return {
        definition: null,
        error: "当前 JSON 中的 `type` 还未接入 Question Playground。",
      };
    }

    return {
      definition: parsed as SupportedQuestionDefinition,
      error: null,
    };
  } catch (error) {
    return {
      definition: null,
      error: error instanceof Error ? error.message : "JSON 解析失败。",
    };
  }
}

function getPresetById(
  presets: readonly QuestionPlaygroundPreset[],
  presetId: string,
): QuestionPlaygroundPreset {
  return (
    presets.find((preset) => preset.presetId === presetId) ??
    presets[0] ?? {
      presetId: DEFAULT_QUESTION_PLAYGROUND_PRESET_ID,
      title: "默认预设",
      summary: "题型工作台默认题型。",
      definition: QUESTION_PLAYGROUND_PRESETS[0]!.definition,
    }
  );
}

function deriveStatus(
  evaluation: QuestionPlaygroundExternalEvaluation | null,
): ExternalSessionStatus {
  if (!evaluation) {
    return "idle";
  }

  if (evaluation.scoreResult.isCorrect) {
    return "correct";
  }

  if (evaluation.remainingAttempts === 0) {
    return "exhausted";
  }

  return "incorrect";
}

export function QuestionPlayground({
  title = "题型工作台",
  presets = QUESTION_PLAYGROUND_PRESETS,
  defaultPresetId = DEFAULT_QUESTION_PLAYGROUND_PRESET_ID,
  onStateChange,
}: QuestionPlaygroundProps) {
  const initialPreset = getPresetById(presets, defaultPresetId);
  const [selectedPresetId, setSelectedPresetId] = useState(initialPreset.presetId);
  const [editorValue, setEditorValue] = useState(formatPresetJson(initialPreset.definition));
  const [activeDefinition, setActiveDefinition] = useState<SupportedQuestionDefinition>(
    initialPreset.definition,
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const [lastEvaluation, setLastEvaluation] =
    useState<QuestionPlaygroundExternalEvaluation | null>(null);
  const [rendererRevision, setRendererRevision] = useState(0);

  const activeType = activeDefinition.type as SupportedQuestionType;
  const renderer = questionRendererRegistry[activeType];
  const descriptor = useMemo(
    () => renderer.createDescriptor(activeDefinition as never),
    [activeDefinition, renderer],
  );
  const sessionStatus = deriveStatus(lastEvaluation);

  useEffect(() => {
    onStateChange?.({
      presetId: selectedPresetId,
      activeType,
      descriptor,
      sessionStatus,
      evaluation: lastEvaluation,
    });
  }, [
    activeType,
    descriptor,
    lastEvaluation,
    onStateChange,
    selectedPresetId,
    sessionStatus,
  ]);

  function loadPreset(presetId: string): void {
    const preset = getPresetById(presets, presetId);
    setSelectedPresetId(presetId);
    setEditorValue(formatPresetJson(preset.definition));
    setActiveDefinition(preset.definition);
    setParseError(null);
    setLastEvaluation(null);
    setRendererRevision((current) => current + 1);
  }

  function handleApply(): void {
    const result = parseDefinition(editorValue);
    setParseError(result.error);
    if (!result.definition) {
      return;
    }

    setActiveDefinition(result.definition);
    setLastEvaluation(null);
    setRendererRevision((current) => current + 1);
  }

  function handleFormat(): void {
    const result = parseDefinition(editorValue);
    setParseError(result.error);
    if (!result.definition) {
      return;
    }

    setEditorValue(formatPresetJson(result.definition));
  }

  function handleResetPreset(): void {
    loadPreset(selectedPresetId);
  }

  const preview = renderer.render(activeDefinition as never, (evaluation: QuestionPlaygroundExternalEvaluation) => {
    setLastEvaluation(evaluation);
  });
  const previewResetKey = `${activeDefinition.id}-${rendererRevision}`;

  return (
    <section aria-label="question-playground" style={shellStyle}>
      <div style={heroStyle}>
        <div>
          <div style={eyebrowStyle}>D6 / D7</div>
          <h2 style={titleStyle}>{title}</h2>
          <p style={summaryStyle}>
            复用统一协议、题型组件、JSON 编辑区与结果面板，覆盖出题、作答、评分、反馈闭环。
          </p>
        </div>
        <div style={chipRowStyle}>
          <StatusChip text={`${presets.length} 类题型`} tone="default" />
          <StatusChip text={renderer.title} tone="accent" />
          <StatusChip text={`状态 ${sessionStatusLabel(sessionStatus)}`} tone="soft" />
        </div>
      </div>

      <div style={layoutStyle}>
        <aside aria-label="preset-sidebar" style={sidebarStyle}>
          <div style={panelHeaderStyle}>
            <div style={panelTitleStyle}>题型预设</div>
            <div style={panelMetaStyle}>统一题目 fixture</div>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {presets.map((preset) => {
              const active = preset.presetId === selectedPresetId;
              return (
                <button
                  key={preset.presetId}
                  type="button"
                  onClick={() => loadPreset(preset.presetId)}
                  aria-pressed={active}
                  style={presetButtonStyle(active)}
                >
                  <div style={{ fontWeight: 700 }}>{preset.title}</div>
                  <div style={presetSummaryStyle}>{preset.summary}</div>
                  <div style={presetTypeStyle}>
                    {questionTypeLabel(preset.definition.type as SupportedQuestionType)}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <div style={mainColumnStyle}>
          <section aria-label="json-editor-panel" style={panelStyle}>
            <div style={panelHeaderStyle}>
              <div>
                <div style={panelTitleStyle}>JSON 编辑区</div>
                <div style={panelMetaStyle}>可直接调整题目定义并重新应用</div>
              </div>
              <div style={toolbarStyle}>
                <button type="button" onClick={handleFormat} style={ghostButtonStyle}>
                  格式化
                </button>
                <button type="button" onClick={handleResetPreset} style={ghostButtonStyle}>
                  重置预设
                </button>
                <button type="button" onClick={handleApply} style={primaryButtonStyle}>
                  应用 JSON
                </button>
              </div>
            </div>
            <textarea
              aria-label="question-json-editor"
              value={editorValue}
              onChange={(event) => setEditorValue(event.target.value)}
              style={editorStyle}
            />
            {parseError ? (
              <div role="alert" style={errorBannerStyle}>
                JSON 错误：{parseError}
              </div>
            ) : null}
          </section>

          <section aria-label="question-preview-panel" style={panelStyle}>
            <div style={panelHeaderStyle}>
              <div>
                <div style={panelTitleStyle}>题型预览区</div>
                <div style={panelMetaStyle}>{renderer.description}</div>
              </div>
              <StatusChip text={questionTypeLabel(activeType)} tone="default" />
            </div>
            <div style={previewViewportStyle}>
              <PreviewErrorBoundary resetKey={previewResetKey}>
                <div key={previewResetKey}>{preview}</div>
              </PreviewErrorBoundary>
            </div>
          </section>
        </div>

        <aside aria-label="result-sidebar" style={resultColumnStyle}>
          <section aria-label="result-panel" style={panelStyle}>
            <div style={panelHeaderStyle}>
              <div style={panelTitleStyle}>结果面板</div>
              <div style={panelMetaStyle}>评分、反馈与 descriptor 摘要</div>
            </div>
            <div aria-live="polite" style={metricListStyle}>
              <MetricItem label="当前题型" value={renderer.title} />
              <MetricItem label="题目 ID" value={activeDefinition.id} />
              <MetricItem label="会话状态" value={sessionStatusLabel(sessionStatus)} />
              <MetricItem
                label="剩余次数"
                value={
                  lastEvaluation?.remainingAttempts === null ||
                  typeof lastEvaluation?.remainingAttempts === "undefined"
                    ? "未限制"
                    : String(lastEvaluation.remainingAttempts)
                }
              />
            </div>
          </section>

          <JsonPanel title="组件描述" data={descriptor} />
          <JsonPanel title="最近一次评测" data={lastEvaluation} emptyLabel="尚未提交作答。" />
        </aside>
      </div>
    </section>
  );
}

function sessionStatusLabel(status: ExternalSessionStatus): string {
  const labels: Record<ExternalSessionStatus, string> = {
    idle: "未作答",
    incorrect: "回答错误",
    correct: "回答正确",
    exhausted: "次数用尽",
  };

  return labels[status];
}

function questionTypeLabel(type: SupportedQuestionType): string {
  return questionRendererRegistry[type].title;
}

function JsonPanel({
  title,
  data,
  emptyLabel = "暂无数据。",
}: {
  title: string;
  data: unknown;
  emptyLabel?: string;
}) {
  return (
    <section style={panelStyle}>
      <div style={panelHeaderStyle}>
        <div style={panelTitleStyle}>{title}</div>
      </div>
      <pre style={jsonPanelStyle}>{data ? JSON.stringify(data, null, 2) : emptyLabel}</pre>
    </section>
  );
}

function MetricItem({ label, value }: { label: string; value: string }) {
  return (
    <div style={metricItemStyle}>
      <span style={metricLabelStyle}>{label}</span>
      <span style={metricValueStyle}>{value}</span>
    </div>
  );
}

function StatusChip({
  text,
  tone,
}: {
  text: string;
  tone: "default" | "accent" | "soft";
}) {
  const toneStyle =
    tone === "accent"
      ? accentChipStyle
      : tone === "soft"
        ? softChipStyle
        : defaultChipStyle;

  return <span style={{ ...chipBaseStyle, ...toneStyle }}>{text}</span>;
}

const shellStyle: CSSProperties = {
  display: "grid",
  gap: 20,
  color: "#e2e8f0",
};

const heroStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  flexWrap: "wrap",
  gap: 16,
  padding: 24,
  borderRadius: 28,
  border: "1px solid rgba(148, 163, 184, 0.18)",
  background: "linear-gradient(135deg, rgba(8, 47, 73, 0.92), rgba(15, 23, 42, 0.96))",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  letterSpacing: "0.24em",
  textTransform: "uppercase",
  color: "#67e8f9",
};

const titleStyle: CSSProperties = {
  marginTop: 8,
  marginBottom: 12,
  fontSize: 28,
  fontWeight: 700,
};

const summaryStyle: CSSProperties = {
  maxWidth: 760,
  lineHeight: 1.7,
  color: "#cbd5e1",
};

const chipRowStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
  justifyContent: "flex-end",
};

const layoutStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: 18,
  alignItems: "start",
};

const sidebarStyle: CSSProperties = {
  display: "grid",
  gap: 14,
};

const mainColumnStyle: CSSProperties = {
  display: "grid",
  gap: 18,
  minWidth: 0,
};

const resultColumnStyle: CSSProperties = {
  display: "grid",
  gap: 18,
  minWidth: 0,
};

const panelStyle: CSSProperties = {
  borderRadius: 24,
  border: "1px solid rgba(148, 163, 184, 0.14)",
  background: "rgba(15, 23, 42, 0.78)",
  padding: 18,
  minWidth: 0,
};

const panelHeaderStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  marginBottom: 14,
};

const panelTitleStyle: CSSProperties = {
  fontSize: 16,
  fontWeight: 700,
  color: "#f8fafc",
};

const panelMetaStyle: CSSProperties = {
  marginTop: 4,
  fontSize: 13,
  color: "#94a3b8",
};

const toolbarStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
};

const editorStyle: CSSProperties = {
  width: "100%",
  minHeight: 320,
  borderRadius: 18,
  border: "1px solid rgba(148, 163, 184, 0.18)",
  background: "#020617",
  color: "#e2e8f0",
  padding: 16,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  fontSize: 13,
  lineHeight: 1.6,
  resize: "vertical",
};

const previewViewportStyle: CSSProperties = {
  width: "100%",
  overflowX: "auto",
};

const presetSummaryStyle: CSSProperties = {
  marginTop: 6,
  fontSize: 13,
  lineHeight: 1.6,
  color: "#94a3b8",
};

const presetTypeStyle: CSSProperties = {
  marginTop: 10,
  fontSize: 12,
  color: "#67e8f9",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};

function presetButtonStyle(active: boolean): CSSProperties {
  return {
    textAlign: "left",
    padding: 14,
    borderRadius: 18,
    border: active
      ? "1px solid rgba(103, 232, 249, 0.34)"
      : "1px solid rgba(148, 163, 184, 0.14)",
    background: active ? "rgba(8, 145, 178, 0.12)" : "rgba(15, 23, 42, 0.78)",
    color: "#e2e8f0",
  };
}

const ghostButtonStyle: CSSProperties = {
  minHeight: 40,
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid rgba(148, 163, 184, 0.22)",
  background: "linear-gradient(180deg, rgba(30, 41, 59, 0.92), rgba(15, 23, 42, 0.98))",
  color: "#e2e8f0",
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: "0.02em",
  boxShadow: "0 10px 18px rgba(2, 6, 23, 0.22)",
};

const primaryButtonStyle: CSSProperties = {
  minHeight: 40,
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid rgba(34, 211, 238, 0.2)",
  background: "linear-gradient(180deg, #7dd3fc 0%, #38bdf8 100%)",
  color: "#082f49",
  fontWeight: 700,
  fontSize: 13,
  letterSpacing: "0.02em",
  boxShadow: "0 12px 20px rgba(14, 165, 233, 0.26)",
};

const errorBannerStyle: CSSProperties = {
  marginTop: 12,
  padding: 12,
  borderRadius: 14,
  background: "rgba(127, 29, 29, 0.32)",
  color: "#fecaca",
  border: "1px solid rgba(248, 113, 113, 0.2)",
};

const metricListStyle: CSSProperties = {
  display: "grid",
  gap: 12,
};

const metricItemStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  fontSize: 13,
};

const metricLabelStyle: CSSProperties = {
  color: "#94a3b8",
};

const metricValueStyle: CSSProperties = {
  color: "#f8fafc",
  fontWeight: 600,
  textAlign: "right",
};

const jsonPanelStyle: CSSProperties = {
  margin: 0,
  padding: 14,
  borderRadius: 18,
  background: "#020617",
  color: "#cbd5e1",
  fontSize: 12,
  lineHeight: 1.6,
  overflowX: "auto",
};

const chipBaseStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 600,
};

const defaultChipStyle: CSSProperties = {
  background: "rgba(255, 255, 255, 0.08)",
  color: "#e2e8f0",
};

const accentChipStyle: CSSProperties = {
  background: "rgba(103, 232, 249, 0.16)",
  color: "#cffafe",
};

const softChipStyle: CSSProperties = {
  background: "rgba(148, 163, 184, 0.16)",
  color: "#cbd5e1",
};
