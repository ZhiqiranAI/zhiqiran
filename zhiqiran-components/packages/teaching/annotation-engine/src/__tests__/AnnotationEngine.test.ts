import {
  TEACHING_ASSIST_COMMAND_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "@zhiqiran/protocol";
import { describe, expect, it } from "vitest";

import {
  createAnnotationEngine,
  createAnnotationEngineDescriptor,
} from "../index";

describe("AnnotationEngine", () => {
  it("creates, updates and projects layered annotations", () => {
    const engine = createAnnotationEngine({
      now: () => "2026-06-17T10:00:00.000Z",
    });

    engine.upsert({
      annotationId: "teacher-note",
      authorType: "teacher",
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      text: "观察这里",
      position: { x: 1, y: 2 },
      kind: "label",
      arrow: true,
    });
    engine.update("teacher-note", {
      text: "观察交点",
    });

    const projected = engine.projectToCanvasAnnotations({
      viewerRole: "teacher",
      includeTemporary: true,
      resolveAnchor() {
        return { x: 1, y: 1 };
      },
    });

    expect(projected).toHaveLength(2);
    expect(projected[0]).toMatchObject({
      id: "teacher-note",
      type: "label",
      text: "观察交点",
    });
    expect(projected[1]).toMatchObject({
      id: "teacher-note__arrow",
      type: "arrow",
    });
  });

  it("filters by viewer permissions and clears temporary annotations", () => {
    const engine = createAnnotationEngine({
      now: () => "2026-06-17T10:00:00.000Z",
      initialAnnotations: [
        {
          annotationId: "teacher-note",
          authorType: "teacher",
          targetComponentId: "demo-canvas",
          text: "教师批注",
          position: { x: 1, y: 1 },
          kind: "label",
          createdAt: "2026-06-17T10:00:00.000Z",
          updatedAt: "2026-06-17T10:00:00.000Z",
        },
        {
          annotationId: "ai-note",
          authorType: "ai",
          targetComponentId: "demo-canvas",
          text: "AI 批注",
          position: { x: 2, y: 2 },
          kind: "bubble",
          temporary: true,
          createdAt: "2026-06-17T10:00:00.000Z",
          updatedAt: "2026-06-17T10:00:00.000Z",
        },
        {
          annotationId: "student-note",
          authorType: "student",
          targetComponentId: "demo-canvas",
          text: "学生笔记",
          position: { x: 3, y: 3 },
          kind: "label",
          createdAt: "2026-06-17T10:00:00.000Z",
          updatedAt: "2026-06-17T10:00:00.000Z",
        },
      ],
    });

    const observerVisible = engine.listVisible({
      viewerRole: "observer",
      includeTemporary: true,
    });

    expect(observerVisible.map((item) => item.annotationId)).toEqual([
      "teacher-note",
      "ai-note",
    ]);

    expect(engine.clearTemporary()).toBe(1);
    expect(createAnnotationEngineDescriptor(engine)).toEqual({
      annotationCount: 2,
      temporaryCount: 0,
      aiAnnotationCount: 0,
      teacherAnnotationCount: 1,
      studentAnnotationCount: 1,
    });
  });

  it("applies unified teaching-assist commands and prunes expired highlights", () => {
    const engine = createAnnotationEngine({
      now: () => "2026-06-17T10:00:00.000Z",
    });

    engine.applyCommand({
      commandId: "cmd-1",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation,
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      type: TEACHING_ASSIST_COMMAND_TYPES.addAnnotation,
      params: {
        annotationId: "inline-1",
        text: "先看点 A",
        position: { x: 1, y: 2 },
        authorType: "teacher",
      },
      idempotencyKey: "cmd-1",
    });
    engine.applyCommand({
      commandId: "cmd-2",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble,
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      type: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble,
      params: {
        annotationId: "hint-1",
        content: "先观察图像变化趋势",
        position: { x: 2, y: 3 },
        timeout: 1000,
      },
      idempotencyKey: "cmd-2",
    });
    engine.applyCommand({
      commandId: "cmd-3",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight,
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      type: TEACHING_ASSIST_COMMAND_TYPES.highlightElement,
      params: {
        annotationId: "focus-1",
        position: { x: 1, y: 1 },
        duration: 1000,
      },
      idempotencyKey: "cmd-3",
    });

    expect(engine.getState().annotations).toHaveLength(3);

    expect(engine.pruneExpired("2026-06-17T10:00:01.500Z")).toBe(2);
    expect(engine.getState().annotations.map((item) => item.annotationId)).toEqual(["inline-1"]);
  });
});
