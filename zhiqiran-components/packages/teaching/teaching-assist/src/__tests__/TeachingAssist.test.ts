import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  TEACHING_ASSIST_COMMAND_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "@zhiqiran/protocol";

import {
  AiHintBubble,
  createTeachingAssistController,
  createTeachingAssistDescriptor,
  FocusHighlight,
  InlineAnnotation,
  KnowledgeCard,
  StepsPanel,
} from "../index";

describe("TeachingAssist", () => {
  afterEach(() => {
    cleanup();
  });

  it("derives surface state from unified protocol commands", () => {
    const controller = createTeachingAssistController();

    controller.applyCommand({
      commandId: "cmd-1",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation,
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      type: TEACHING_ASSIST_COMMAND_TYPES.addAnnotation,
      params: {
        annotationId: "inline-1",
        text: "先看交点",
        position: { x: 12, y: 18 },
      },
      idempotencyKey: "cmd-1",
    });
    controller.applyCommand({
      commandId: "cmd-2",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight,
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      type: TEACHING_ASSIST_COMMAND_TYPES.focusOnElement,
      params: {
        annotationId: "focus-1",
        position: { x: 20, y: 24 },
        highlightStyle: "pulse",
        duration: 1200,
      },
      idempotencyKey: "cmd-2",
    });
    controller.applyCommand({
      commandId: "cmd-3",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble,
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      type: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble,
      params: {
        annotationId: "hint-1",
        content: "先看图像上升区间",
        position: { x: 28, y: 32 },
        tone: "probing",
        dismissible: true,
      },
      idempotencyKey: "cmd-3",
    });
    controller.applyCommand({
      commandId: "cmd-4",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
      targetComponentId: "demo-steps",
      type: TEACHING_ASSIST_COMMAND_TYPES.appendStep,
      params: {
        stepId: "step-1",
        content: "整理已知条件",
        reason: "建立求解入口",
      },
      idempotencyKey: "cmd-4",
    });
    controller.applyCommand({
      commandId: "cmd-5",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
      targetComponentId: "demo-steps",
      type: TEACHING_ASSIST_COMMAND_TYPES.highlightStep,
      params: {
        stepId: "step-1",
      },
      idempotencyKey: "cmd-5",
    });
    const state = controller.applyCommand({
      commandId: "cmd-6",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard,
      targetComponentId: "demo-card",
      type: TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard,
      params: {
        title: "二次函数顶点式",
        content: "顶点式有助于快速识别顶点坐标。",
        summary: "先看顶点，再把顶点坐标和解析式参数对应起来。",
        bullets: ["先识别顶点", "再确认对称轴", "最后回到解析式参数"],
        pitfalls: ["不要只记结论，不回到图像验证。"],
        answerTemplate: "由图像可知顶点为……，所以解析式可写成……。",
        scenarios: ["二次函数图像分析"],
        type: "formula",
        severity: "medium",
      },
      idempotencyKey: "cmd-6",
    });

    expect(createTeachingAssistDescriptor(state)).toEqual({
      inlineAnnotationCount: 1,
      hasFocusHighlight: true,
      hasHintBubble: true,
      stepCount: 1,
      hasKnowledgeCard: true,
    });
    expect(state.stepsPanel.steps[0]).toMatchObject({
      id: "step-1",
      status: "current",
    });
    expect(state.aiHintBubble?.content).toBe("先看图像上升区间");
    expect(state.knowledgeCard?.bullets?.[0]).toBe("先识别顶点");
    expect(state.knowledgeCard?.answerTemplate).toContain("顶点");
  });

  it("renders standalone assist components", async () => {
    const user = userEvent.setup();
    const onReplay = vi.fn();
    const onDismiss = vi.fn();
    const onPin = vi.fn();

    render(
      createElement("div", undefined, [
        createElement(InlineAnnotation, {
          key: "inline",
          text: "先标出截距",
          position: { x: 8, y: 12 },
          temporary: true,
          dismissible: true,
          arrow: true,
          authorType: "teacher",
        }),
        createElement(FocusHighlight, {
          key: "focus",
          targetElementId: "segment-ab",
          highlightStyle: "outline",
          pulse: true,
          overlayMode: "overlay",
          text: "关注这条线段",
        }),
        createElement(StepsPanel, {
          key: "steps",
          title: "steps_panel",
          steps: [{ id: "step-1", content: "先配方", status: "current" }],
          showNumbers: true,
          collapsible: true,
          highlightCurrentStep: true,
          allowReplay: true,
          onReplay,
        }),
        createElement(KnowledgeCard, {
          key: "card",
          title: "平方差公式",
          content: "(a+b)(a-b)=a^2-b^2",
          summary: "先识别结构，再快速对应到公式展开或因式分解。",
          bullets: ["先看是否是一和一差", "再确认平方项结构"],
          pitfalls: ["不要把平方差和完全平方公式混淆。"],
          answerTemplate: "(a+b)(a-b)=a^2-b^2",
          scenarios: ["整式乘法", "因式分解"],
          type: "formula",
          severity: "high",
          showIcon: true,
          pinned: false,
          onDismiss,
          onPin,
        }),
      ]),
    );

    await user.click(screen.getByRole("button", { name: "回看讲解步骤" }));
    await user.click(screen.getByRole("button", { name: "保留卡片，继续学习" }));
    await user.click(screen.getByRole("button", { name: "收起卡片" }));

    expect(onReplay).toHaveBeenCalledTimes(1);
    expect(onPin).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByText("先标出截距")).toBeTruthy();
    expect(screen.getAllByText("segment-ab").length).toBeGreaterThan(0);
    expect(screen.getByText("平方差公式")).toBeTruthy();
    expect(screen.getByText("关键要点")).toBeTruthy();
    expect(screen.getByText("答题模板")).toBeTruthy();
    expect(screen.getByText("适用场景")).toBeTruthy();
  });

  it("dismisses hint bubble through timeout and action button", async () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();

    render(
      createElement(AiHintBubble, {
        content: "不要急着代值，先看结构",
        position: { x: 16, y: 20 },
        tone: "encouraging",
        dismissible: true,
        timeout: 500,
        onDismiss,
      }),
    );

    screen.getByRole("button", { name: "收起" }).click();
    vi.advanceTimersByTime(500);

    expect(onDismiss).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
