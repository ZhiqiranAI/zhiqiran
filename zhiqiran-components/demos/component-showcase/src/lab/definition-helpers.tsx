import { createElement } from "react";

import {
  AiHintBubble,
  KnowledgeCard,
  StepsPanel,
} from "@zhiqiran/teaching-assist";
import { TEACHING_ASSIST_COMMAND_TYPES } from "@zhiqiran/protocol";

import type {
  LabCommandEnvelope,
  LabCommandResult,
  LabComponentDefinition,
  LabComponentState,
  LabDemoConfig,
  TeachingDemoConfig,
} from "./types";

export function defineComponent<TConfig extends LabDemoConfig>(
  definition: LabComponentDefinition<TConfig>,
): LabComponentDefinition<TConfig> {
  return definition;
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function stringify(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function createComponentState(
  component: LabComponentDefinition,
): LabComponentState {
  return {
    config: clone(component.defaultConfig),
    configDraft: stringify(component.defaultConfig),
    configError: null,
    command: clone(component.defaultCommand),
    commandDraft: stringify(component.defaultCommand),
    commandError: null,
    previewSeed: 0,
    logs: [],
    commandHistory: [],
  };
}

export function createCommandEnvelope(input: {
  commandId: string;
  targetComponentId: string;
  componentType: LabCommandEnvelope["componentType"];
  type: LabCommandEnvelope["type"];
  params: Record<string, unknown>;
}): LabCommandEnvelope {
  return {
    commandId: input.commandId,
    targetComponentId: input.targetComponentId,
    componentType: input.componentType,
    type: input.type,
    params: input.params,
    idempotencyKey: `${input.commandId}-key`,
    schemaVersion: "1.0.0",
    ttlMs: 5000,
  };
}

export function createLocalDescriptor(
  componentType: string,
  config: unknown,
  extras: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    componentType,
    schemaVersion: "1.0.0",
    snapshot: config,
    ...extras,
  };
}

export function success<TConfig extends LabDemoConfig>(
  nextConfig: TConfig,
  title: string,
  message: string,
  bumpPreview = false,
): LabCommandResult<TConfig> {
  return {
    nextConfig,
    title,
    message,
    status: "success",
    bumpPreview,
  };
}

export function unknownCommand<TConfig extends LabDemoConfig>(
  config: TConfig,
  scope: string,
  type: string,
): LabCommandResult<TConfig> {
  return {
    nextConfig: config,
    title: "未知指令",
    message: `未识别的${scope}指令：${type || "empty"}`,
    status: "error",
  };
}

export function TeachingAssistPreview({ config }: { config: TeachingDemoConfig }) {
  return createElement(
    "div",
    { className: "lab-teaching-preview" },
    config.aiHintBubble ? createElement(AiHintBubble, config.aiHintBubble) : null,
    createElement(StepsPanel, config.stepsPanel),
    config.knowledgeCard ? createElement(KnowledgeCard, config.knowledgeCard) : null,
    createElement(
      "div",
      { className: "lab-inline-note-strip" },
      ...config.inlineAnnotations.map((item, index) =>
        createElement(
          "div",
          { key: `${item.text}-${index}`, className: "lab-inline-note" },
          item.text,
        ),
      ),
    ),
  );
}

export function executeTeachingCommand(
  command: LabCommandEnvelope,
  config: TeachingDemoConfig,
): LabCommandResult<TeachingDemoConfig> {
  const type = String(command.type ?? "");
  const params = asObject(command.params);

  if (type === TEACHING_ASSIST_COMMAND_TYPES.appendStep) {
    return success(
      {
        ...config,
        stepsPanel: {
          ...config.stepsPanel,
          steps: [
            ...config.stepsPanel.steps,
            {
              id: `step-${config.stepsPanel.steps.length + 1}`,
              content: String(params.content ?? "新增步骤"),
              reason: String(params.reason ?? ""),
              status: "current",
            },
          ],
        },
      },
      "步骤已追加",
      "教学步骤面板已插入新的讲解节点。",
    );
  }

  if (type === TEACHING_ASSIST_COMMAND_TYPES.highlightStep) {
    return success(
      {
        ...config,
        stepsPanel: {
          ...config.stepsPanel,
          steps: config.stepsPanel.steps.map((step) => ({
            ...step,
            status:
              step.id === String(params.stepId ?? "")
                ? "current"
                : step.status === "current"
                  ? "completed"
                  : step.status,
          })),
        },
      },
      "步骤已高亮",
      "当前步骤状态已切换。",
    );
  }

  if (type === TEACHING_ASSIST_COMMAND_TYPES.showHintBubble) {
    return success(
      {
        ...config,
        aiHintBubble: {
          ...config.aiHintBubble,
          title: "ai_hint_bubble",
          content: String(params.content ?? "请先观察变化趋势。"),
          position: { x: 0, y: 0 },
          tone: "probing",
          dismissible: true,
        },
      },
      "提示气泡已显示",
      "新的 AI 提示已经同步到预览区域。",
    );
  }

  if (type === TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard) {
    return success(
      {
        ...config,
        knowledgeCard: {
          titleLabel: "knowledge_card",
          title: "课堂补充",
          content: String(params.content ?? "这里展示一个新的知识要点。"),
          type: "note",
          severity: "medium",
          example: String(params.reason ?? "可在 UI 模式中继续微调。"),
          showIcon: true,
          pinned: false,
        },
      },
      "知识卡片已显示",
      "知识卡片内容已更新。",
    );
  }

  if (type === TEACHING_ASSIST_COMMAND_TYPES.clearSteps) {
    return success(
      {
        ...config,
        stepsPanel: {
          ...config.stepsPanel,
          steps: [],
        },
      },
      "步骤已清空",
      "步骤面板已重置为空状态。",
    );
  }

  return unknownCommand(config, "教学辅助", type);
}
