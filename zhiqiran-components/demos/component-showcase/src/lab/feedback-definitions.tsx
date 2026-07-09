import { createElement } from "react";
import type { ReactNode } from "react";

import {
  AiHintBubble,
  FocusHighlight,
  InlineAnnotation,
  KnowledgeCard,
  StepsPanel,
} from "@zhiqiran/teaching-assist";
import {
  TEACHING_ASSIST_COMMAND_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "@zhiqiran/protocol";

import {
  asObject,
  createCommandEnvelope,
  createLocalDescriptor,
  defineComponent,
  success,
  unknownCommand,
} from "./definition-helpers";
import type {
  AiHintBubbleDemoConfig,
  FocusHighlightDemoConfig,
  InlineAnnotationDemoConfig,
  KnowledgeCardDemoConfig,
  LabComponentDefinition,
  StepsPanelDemoConfig,
} from "./types";

const aiHintBubbleConfig: AiHintBubbleDemoConfig = {
  title: "AI 提示",
  content: "先不要急着代值，先观察图像的变化趋势。",
  position: { x: 0, y: 0 },
  tone: "encouraging",
  dismissible: true,
  targetElementId: "函数图像",
};

const stepsPanelConfig: StepsPanelDemoConfig = {
  title: "步骤面板",
  steps: [
    { id: "step-1", content: "读取题干中的已知量", status: "completed" },
    { id: "step-2", content: "建立表达式或图像", status: "current", reason: "把条件转成可计算对象" },
    { id: "step-3", content: "代入并核验结论", status: "pending" },
  ],
  showNumbers: true,
  collapsible: true,
  highlightCurrentStep: true,
  allowReplay: true,
  collapsed: false,
};

type StepsPanelStatus = NonNullable<StepsPanelDemoConfig["steps"][number]["status"]>;

const knowledgeCardConfig: KnowledgeCardDemoConfig = {
  titleLabel: "知识卡片",
  title: "一次函数判别",
  content: "当斜率大于 0 时，函数在定义域内整体上升。",
  type: "definition",
  severity: "medium",
  example: "y = 2x + 1 的斜率为 2，因此图像向右上方倾斜。",
  showIcon: true,
  pinned: false,
};

const inlineAnnotationConfig: InlineAnnotationDemoConfig = {
  title: "行内批注",
  text: "这里是判断正负变化的关键位置。",
  position: { x: 16, y: 14 },
  temporary: false,
  dismissible: true,
  arrow: true,
  authorType: "teacher",
};

const focusHighlightConfig: FocusHighlightDemoConfig = {
  title: "聚焦高亮",
  targetElementId: "关键顶点",
  highlightStyle: "outline",
  pulse: true,
  overlayMode: "overlay",
  duration: 1600,
  text: "先关注顶点，再看开口方向。",
};

const aiHintBubbleDefinition = defineComponent<AiHintBubbleDemoConfig>({
  id: "ai-hint-bubble",
  title: "AI 提示气泡",
  group: "教学辅助",
  packageName: "@zhiqiran/teaching-assist",
  componentType: TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble,
  description: "向学生输出轻量提示，适合引导下一步观察或操作。",
  focus: "即时提示反馈",
  coverage: ["content", "tone", "targetElementId", "dismissible"],
  planReference: "11.3",
  tags: ["提示", "反馈", "引导"],
  defaultConfig: aiHintBubbleConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-hint-show",
    targetComponentId: "ai_hint_bubble",
    componentType: TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble,
    type: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble,
    params: { content: "先比较图像与表达式是否一致。", tone: "probing" },
  }),
  configFields: [
    { path: "content", label: "提示内容", description: "气泡中展示的引导文本。", kind: "textarea" },
    {
      path: "tone",
      label: "提示语气",
      description: "控制提示更像鼓励、追问或中性说明。",
      kind: "select",
      options: [
        { label: "鼓励", value: "encouraging" },
        { label: "追问", value: "probing" },
        { label: "中性", value: "neutral" },
      ],
    },
    { path: "targetElementId", label: "目标元素", description: "被提示关联的元素 ID。", kind: "text" },
  ],
  commandFields: [
    {
      path: "type",
      label: "指令类型",
      description: "显示、更新或收起提示气泡。",
      kind: "select",
      options: [
        { label: "显示提示", value: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble },
        { label: "更新提示", value: TEACHING_ASSIST_COMMAND_TYPES.updateHintBubble },
        { label: "收起提示", value: TEACHING_ASSIST_COMMAND_TYPES.dismissHintBubble },
      ],
    },
    { path: "params.content", label: "提示内容", description: "新的提示文案。", kind: "textarea" },
    {
      path: "params.tone",
      label: "提示语气",
      description: "调整提示的表达方式。",
      kind: "select",
      options: [
        { label: "鼓励", value: "encouraging" },
        { label: "追问", value: "probing" },
        { label: "中性", value: "neutral" },
      ],
    },
  ],
  commandTemplates: [
    {
      id: "hint-probing",
      title: "改为追问式提示",
      description: "用更适合课堂追问的文案替换当前提示。",
      payload: createCommandEnvelope({
        commandId: "cmd-hint-probing",
        targetComponentId: "ai_hint_bubble",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble,
        type: TEACHING_ASSIST_COMMAND_TYPES.updateHintBubble,
        params: { content: "如果斜率为负，图像会朝哪个方向变化？", tone: "probing" },
      }),
    },
  ],
  renderPreview(config) {
    if (!config.content.trim()) {
      return createPlaceholder("提示气泡已收起，可通过模板或指令重新显示。");
    }
    return renderFeedbackSurface(createElement(AiHintBubble, config), {
      scale: 1.65,
      baseWidth: 320,
      baseHeight: 164,
      align: "start",
    });
  },
  createDescriptor(config) {
    return createLocalDescriptor(TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble, config, {
      feedbackRole: "student-guidance",
    });
  },
  createSummary(config) {
    return [
      { label: "语气", value: hintToneLabel(config.tone) },
      { label: "目标元素", value: config.targetElementId ?? "未绑定" },
      { label: "提示状态", value: config.content.trim() ? "显示中" : "已收起" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (
      type === TEACHING_ASSIST_COMMAND_TYPES.showHintBubble ||
      type === TEACHING_ASSIST_COMMAND_TYPES.updateHintBubble
    ) {
      return success(
        {
          ...config,
          content: String(params.content ?? config.content),
          tone: (String(params.tone ?? config.tone) as AiHintBubbleDemoConfig["tone"]),
        },
        "提示已更新",
        "预览区中的提示文案已经同步。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.dismissHintBubble) {
      return success(
        { ...config, content: "" },
        "提示已收起",
        "当前提示气泡从预览区隐藏。",
      );
    }
    return unknownCommand(config, "AI 提示气泡", type);
  },
});

const stepsPanelDefinition = defineComponent<StepsPanelDemoConfig>({
  id: "steps-panel",
  title: "步骤面板",
  group: "教学辅助",
  packageName: "@zhiqiran/teaching-assist",
  componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
  description: "按教学流程展示步骤推进状态，适合分步讲解和结果核验。",
  focus: "步骤式反馈",
  coverage: ["steps", "highlightCurrentStep", "allowReplay"],
  planReference: "11.4",
  tags: ["步骤", "分步反馈", "回放"],
  defaultConfig: stepsPanelConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-steps-append",
    targetComponentId: "steps_panel",
    componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
    type: TEACHING_ASSIST_COMMAND_TYPES.appendStep,
    params: { content: "检查答案是否满足题目条件", reason: "形成闭环验证" },
  }),
  configFields: [
    { path: "title", label: "标题标识", description: "面板顶部的组件标识。", kind: "text" },
    { path: "steps", label: "步骤列表", description: "支持直接编辑步骤数组。", kind: "list" },
    { path: "highlightCurrentStep", label: "高亮当前步骤", description: "突出正在进行的步骤。", kind: "switch" },
  ],
  commandFields: [
    {
      path: "type",
      label: "指令类型",
      description: "向步骤面板追加、聚焦或清空内容。",
      kind: "select",
      options: [
        { label: "追加步骤", value: TEACHING_ASSIST_COMMAND_TYPES.appendStep },
        { label: "高亮步骤", value: TEACHING_ASSIST_COMMAND_TYPES.highlightStep },
        { label: "清空步骤", value: TEACHING_ASSIST_COMMAND_TYPES.clearSteps },
      ],
    },
    { path: "params.content", label: "步骤内容", description: "新步骤的主体文案。", kind: "textarea" },
    { path: "params.reason", label: "步骤说明", description: "附加的教师说明。", kind: "text" },
    { path: "params.stepId", label: "步骤 ID", description: "需要高亮的步骤 ID。", kind: "text" },
  ],
  commandTemplates: [
    {
      id: "steps-highlight",
      title: "切换当前步骤",
      description: "把焦点移动到第三步，模拟教学推进。",
      payload: createCommandEnvelope({
        commandId: "cmd-steps-highlight",
        targetComponentId: "steps_panel",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
        type: TEACHING_ASSIST_COMMAND_TYPES.highlightStep,
        params: { stepId: "step-3" },
      }),
    },
  ],
  renderPreview(config) {
    return renderFeedbackSurface(createElement(StepsPanel, config), {
      scale: 1.28,
      baseWidth: 520,
      baseHeight: 300,
      align: "center",
    });
  },
  createDescriptor(config) {
    return createLocalDescriptor(TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel, config, {
      stepCount: config.steps.length,
    });
  },
  createSummary(config) {
    const currentStep = config.steps.find((step) => step.status === "current");
    return [
      { label: "步骤总数", value: String(config.steps.length) },
      { label: "当前步骤", value: currentStep?.content ?? "无" },
      { label: "回放", value: config.allowReplay ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (type === TEACHING_ASSIST_COMMAND_TYPES.appendStep) {
      const nextSteps: StepsPanelDemoConfig["steps"] = [
        ...config.steps,
        {
          id: `step-${config.steps.length + 1}`,
          content: String(params.content ?? "新增步骤"),
          reason: String(params.reason ?? ""),
          status: "current",
        },
      ].map((step, index, all) => {
        const nextStatus = (
          index === all.length - 1
            ? "current"
            : step.status === "current"
              ? "completed"
              : (step.status ?? "pending")
        ) as StepsPanelStatus;

        return {
          ...step,
          status: nextStatus,
        };
      });

      return success<StepsPanelDemoConfig>(
        {
          ...config,
          steps: nextSteps,
        },
        "步骤已追加",
        "新的讲解步骤已加入面板。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.highlightStep) {
      const nextSteps: StepsPanelDemoConfig["steps"] = config.steps.map((step) => {
        const nextStatus = (
          step.id === String(params.stepId ?? "")
            ? "current"
            : step.status === "current"
              ? "completed"
              : (step.status ?? "pending")
        ) as StepsPanelStatus;

        return {
          ...step,
          status: nextStatus,
        };
      });

      return success<StepsPanelDemoConfig>(
        {
          ...config,
          steps: nextSteps,
        },
        "步骤已切换",
        "当前高亮步骤已经更新。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.clearSteps) {
      return success<StepsPanelDemoConfig>(
        { ...config, steps: [] },
        "步骤已清空",
        "面板中所有步骤已经移除。",
      );
    }
    return unknownCommand(config, "步骤面板", type);
  },
});

const knowledgeCardDefinition = defineComponent<KnowledgeCardDemoConfig>({
  id: "knowledge-card",
  title: "知识卡片",
  group: "教学辅助",
  packageName: "@zhiqiran/teaching-assist",
  componentType: TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard,
  description: "用于展示定义、定理和注意事项，是最直接的知识反馈载体。",
  focus: "结构化知识反馈",
  coverage: ["title", "content", "type", "severity"],
  planReference: "11.5",
  tags: ["知识卡片", "定义", "定理"],
  defaultConfig: knowledgeCardConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-card-update",
    targetComponentId: "knowledge_card",
    componentType: TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard,
    type: TEACHING_ASSIST_COMMAND_TYPES.updateCard,
    params: {
      title: "配方法提示",
      content: "把常数项移到右侧，再把左侧凑成完全平方。",
      type: "note",
      severity: "high",
    },
  }),
  configFields: [
    { path: "title", label: "标题", description: "卡片主标题。", kind: "text" },
    { path: "content", label: "正文", description: "面向学生展示的知识内容。", kind: "textarea" },
    {
      path: "type",
      label: "卡片类型",
      description: "决定卡片表达的知识性质。",
      kind: "select",
      options: [
        { label: "定义", value: "definition" },
        { label: "定理", value: "theorem" },
        { label: "公式", value: "formula" },
        { label: "备注", value: "note" },
      ],
    },
  ],
  commandFields: [
    {
      path: "type",
      label: "指令类型",
      description: "更新、固定或关闭当前知识卡片。",
      kind: "select",
      options: [
        { label: "显示卡片", value: TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard },
        { label: "更新卡片", value: TEACHING_ASSIST_COMMAND_TYPES.updateCard },
        { label: "固定卡片", value: TEACHING_ASSIST_COMMAND_TYPES.pinCard },
        { label: "关闭卡片", value: TEACHING_ASSIST_COMMAND_TYPES.dismissCard },
      ],
    },
    { path: "params.title", label: "标题", description: "新的卡片标题。", kind: "text" },
    { path: "params.content", label: "正文", description: "新的卡片正文。", kind: "textarea" },
  ],
  commandTemplates: [
    {
      id: "card-formula",
      title: "切换为公式卡片",
      description: "把当前卡片改为公式类型。",
      payload: createCommandEnvelope({
        commandId: "cmd-card-formula",
        targetComponentId: "knowledge_card",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard,
        type: TEACHING_ASSIST_COMMAND_TYPES.updateCard,
        params: {
          title: "平方差公式",
          content: "(a+b)(a-b)=a^2-b^2",
          type: "formula",
          severity: "medium",
        },
      }),
    },
  ],
  renderPreview(config) {
    if (!config.content.trim()) {
      return createPlaceholder("知识卡片已关闭，可通过模板重新显示。");
    }
    return renderFeedbackSurface(createElement(KnowledgeCard, config), {
      scale: 1.35,
      baseWidth: 500,
      baseHeight: 258,
      align: "center",
    });
  },
  createDescriptor(config) {
    return createLocalDescriptor(TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard, config, {
      feedbackRole: "knowledge-surface",
    });
  },
  createSummary(config) {
    return [
      { label: "类型", value: config.type },
      { label: "强度", value: config.severity },
      { label: "固定状态", value: config.pinned ? "已固定" : "未固定" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (
      type === TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard ||
      type === TEACHING_ASSIST_COMMAND_TYPES.updateCard
    ) {
      return success(
        {
          ...config,
          title: String(params.title ?? config.title),
          content: String(params.content ?? config.content),
          type: (String(params.type ?? config.type) as KnowledgeCardDemoConfig["type"]),
          severity: (String(params.severity ?? config.severity) as KnowledgeCardDemoConfig["severity"]),
        },
        "知识卡片已更新",
        "卡片内容已经同步到预览区。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.pinCard) {
      return success(
        { ...config, pinned: !config.pinned },
        config.pinned ? "已取消固定" : "卡片已固定",
        "卡片固定状态已经切换。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.dismissCard) {
      return success(
        { ...config, content: "" },
        "知识卡片已关闭",
        "卡片正文已清空，预览区暂时隐藏。",
      );
    }
    return unknownCommand(config, "知识卡片", type);
  },
});

const inlineAnnotationDefinition = defineComponent<InlineAnnotationDemoConfig>({
  id: "inline-annotation",
  title: "行内批注",
  group: "教学辅助",
  packageName: "@zhiqiran/teaching-assist",
  componentType: TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation,
  description: "在图形或公式附近附加局部说明，适合教师即时指向。",
  focus: "局部批注反馈",
  coverage: ["text", "position", "temporary", "authorType"],
  planReference: "11.1",
  tags: ["批注", "局部反馈", "教师说明"],
  defaultConfig: inlineAnnotationConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-annotation-update",
    targetComponentId: "inline_annotation",
    componentType: TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation,
    type: TEACHING_ASSIST_COMMAND_TYPES.updateAnnotationText,
    params: { text: "先观察这一段区间的符号变化。" },
  }),
  configFields: [
    { path: "text", label: "批注内容", description: "展示在当前区域的说明文本。", kind: "textarea" },
    { path: "temporary", label: "临时批注", description: "标记为课堂中的短时提示。", kind: "switch" },
    {
      path: "authorType",
      label: "作者类型",
      description: "区分教师、AI 或学生来源。",
      kind: "select",
      options: [
        { label: "教师", value: "teacher" },
        { label: "AI", value: "ai" },
        { label: "学生", value: "student" },
      ],
    },
  ],
  commandFields: [
    {
      path: "type",
      label: "指令类型",
      description: "创建、修改或移除批注。",
      kind: "select",
      options: [
        { label: "添加批注", value: TEACHING_ASSIST_COMMAND_TYPES.addAnnotation },
        { label: "更新文字", value: TEACHING_ASSIST_COMMAND_TYPES.updateAnnotationText },
        { label: "移除批注", value: TEACHING_ASSIST_COMMAND_TYPES.removeAnnotation },
      ],
    },
    { path: "params.text", label: "批注内容", description: "新的批注文本。", kind: "textarea" },
  ],
  commandTemplates: [
    {
      id: "annotation-ai",
      title: "切换为 AI 批注",
      description: "模拟系统自动生成的局部反馈。",
      payload: createCommandEnvelope({
        commandId: "cmd-annotation-ai",
        targetComponentId: "inline_annotation",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation,
        type: TEACHING_ASSIST_COMMAND_TYPES.addAnnotation,
        params: { text: "这里可以先看对称轴的位置。", authorType: "ai", temporary: true },
      }),
    },
  ],
  renderPreview(config) {
    if (!config.text.trim()) {
      return createPlaceholder("当前没有批注内容，可通过模板重新添加。");
    }
    return renderFeedbackSurface(createElement(InlineAnnotation, config), {
      scale: 1.75,
      baseWidth: 240,
      baseHeight: 150,
      align: "start",
    });
  },
  createDescriptor(config) {
    return createLocalDescriptor(TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation, config, {
      feedbackRole: "inline-note",
    });
  },
  createSummary(config) {
    return [
      { label: "作者", value: config.authorType ?? "teacher" },
      { label: "临时状态", value: config.temporary ? "临时" : "常驻" },
      { label: "箭头指向", value: config.arrow ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (
      type === TEACHING_ASSIST_COMMAND_TYPES.addAnnotation ||
      type === TEACHING_ASSIST_COMMAND_TYPES.updateAnnotationText
    ) {
      return success(
        {
          ...config,
          text: String(params.text ?? config.text),
          authorType: String(params.authorType ?? config.authorType ?? "teacher") as InlineAnnotationDemoConfig["authorType"],
          temporary: Boolean(params.temporary ?? config.temporary),
        },
        "批注已更新",
        "局部批注内容已经刷新。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.removeAnnotation) {
      return success(
        { ...config, text: "" },
        "批注已移除",
        "预览区中的行内批注已经隐藏。",
      );
    }
    return unknownCommand(config, "行内批注", type);
  },
});

const focusHighlightDefinition = defineComponent<FocusHighlightDemoConfig>({
  id: "focus-highlight",
  title: "聚焦高亮",
  group: "教学辅助",
  packageName: "@zhiqiran/teaching-assist",
  componentType: TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight,
  description: "把某个关键元素临时推到学生视野中心，适合强调点、线、区域或公式片段。",
  focus: "视觉聚焦反馈",
  coverage: ["targetElementId", "highlightStyle", "pulse", "overlayMode"],
  planReference: "11.2",
  tags: ["高亮", "聚焦", "视觉反馈"],
  defaultConfig: focusHighlightConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-highlight-flash",
    targetComponentId: "focus_highlight",
    componentType: TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight,
    type: TEACHING_ASSIST_COMMAND_TYPES.flashElement,
    params: { targetElementId: "axis-of-symmetry" },
  }),
  configFields: [
    { path: "targetElementId", label: "目标元素", description: "需要被高亮的元素 ID。", kind: "text" },
    {
      path: "highlightStyle",
      label: "高亮样式",
      description: "控制描边、填充或脉冲效果。",
      kind: "select",
      options: [
        { label: "描边", value: "outline" },
        { label: "填充", value: "fill" },
        { label: "脉冲", value: "pulse" },
      ],
    },
    { path: "text", label: "提示文案", description: "高亮区域附带的说明。", kind: "textarea" },
  ],
  commandFields: [
    {
      path: "type",
      label: "指令类型",
      description: "高亮、闪烁或清除当前聚焦。",
      kind: "select",
      options: [
        { label: "高亮元素", value: TEACHING_ASSIST_COMMAND_TYPES.highlightElement },
        { label: "闪烁强调", value: TEACHING_ASSIST_COMMAND_TYPES.flashElement },
        { label: "清除高亮", value: TEACHING_ASSIST_COMMAND_TYPES.clearHighlight },
      ],
    },
    { path: "params.targetElementId", label: "目标元素", description: "新的聚焦元素 ID。", kind: "text" },
    { path: "params.text", label: "提示文案", description: "聚焦时展示的说明。", kind: "textarea" },
  ],
  commandTemplates: [
    {
      id: "highlight-fill",
      title: "改为填充高亮",
      description: "切换到更适合区域提示的高亮形式。",
      payload: createCommandEnvelope({
        commandId: "cmd-highlight-fill",
        targetComponentId: "focus_highlight",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight,
        type: TEACHING_ASSIST_COMMAND_TYPES.highlightElement,
        params: { targetElementId: "shaded-region", highlightStyle: "fill", text: "这里对应积分面积。" },
      }),
    },
  ],
  renderPreview(config) {
    if (!config.targetElementId.trim()) {
      return createPlaceholder("当前没有高亮目标，可通过模板重新指定元素。");
    }
    return renderFeedbackSurface(createElement(FocusHighlight, config), {
      scale: 1.6,
      baseWidth: 360,
      baseHeight: 176,
      align: "center",
    });
  },
  createDescriptor(config) {
    return createLocalDescriptor(TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight, config, {
      feedbackRole: "visual-focus",
    });
  },
  createSummary(config) {
    return [
      { label: "目标元素", value: config.targetElementId },
      { label: "样式", value: config.highlightStyle === "outline" ? "描边" : "填充" },
      { label: "动态效果", value: config.pulse ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (type === TEACHING_ASSIST_COMMAND_TYPES.highlightElement) {
      return success(
        {
          ...config,
          targetElementId: String(params.targetElementId ?? config.targetElementId),
          highlightStyle: String(params.highlightStyle ?? config.highlightStyle) as FocusHighlightDemoConfig["highlightStyle"],
          text: String(params.text ?? config.text ?? ""),
          pulse: false,
        },
        "高亮已更新",
        "新的聚焦目标已经显示。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.flashElement) {
      return success(
        {
          ...config,
          targetElementId: String(params.targetElementId ?? config.targetElementId),
          pulse: true,
          duration: 1200,
        },
        "闪烁强调已触发",
        "当前元素已切换为更强的视觉提醒。",
      );
    }
    if (type === TEACHING_ASSIST_COMMAND_TYPES.clearHighlight) {
      return success(
        { ...config, targetElementId: "", text: "" },
        "高亮已清除",
        "当前聚焦目标已经从预览区移除。",
      );
    }
    return unknownCommand(config, "聚焦高亮", type);
  },
});

export const FEEDBACK_LAB_COMPONENTS = [
  aiHintBubbleDefinition,
  stepsPanelDefinition,
  knowledgeCardDefinition,
  inlineAnnotationDefinition,
  focusHighlightDefinition,
] as const satisfies readonly LabComponentDefinition[];

function createPlaceholder(message: string) {
  return createElement(
    "div",
    { className: "lab-preview-placeholder" },
    createElement("strong", null, "等待反馈"),
    createElement("span", null, message),
  );
}

function hintToneLabel(tone: string) {
  const labels: Record<string, string> = {
    encouraging: "鼓励",
    probing: "追问",
    neutral: "中性",
  };

  return labels[tone] ?? tone;
}

function renderFeedbackSurface(
  preview: ReactNode,
  options: {
    scale: number;
    baseWidth: number;
    baseHeight: number;
    align: "start" | "center";
  },
) {
  return createElement(
    "div",
    {
      className: "lab-feedback-surface",
      style: {
        justifyContent: options.align === "center" ? "center" : "flex-start",
        minHeight: `${Math.round(options.baseHeight * options.scale + 40)}px`,
      },
    },
    createElement(
      "div",
      {
        className: "lab-feedback-scale-shell",
        style: {
          width: `${Math.round(options.baseWidth * options.scale)}px`,
          height: `${Math.round(options.baseHeight * options.scale)}px`,
        },
      },
      createElement(
        "div",
        {
          className: "lab-feedback-scale-inner",
          style: {
            width: `${options.baseWidth}px`,
            transform: `scale(${options.scale})`,
            transformOrigin: options.align === "center" ? "top center" : "top left",
          },
        },
        preview,
      ),
    ),
  );
}
