import { describe, expect, it } from "vitest";

import { createServerRuntime } from "@zhiqiran/server-core";

import {
  assembleLessonFromTemplate,
  createCourseConfigDescriptor,
  createInMemoryCourseTemplateRepository,
  createTeachingStateMachine,
  validateCourseTemplate,
} from "../index";

const sampleTemplate = {
  templateId: "template-equation",
  title: "一元一次方程模板",
  description: "先讲解，再练习，再总结。",
  version: "1.0.0",
  componentIds: ["card-intro", "question-1", "steps-panel", "summary-card"],
  entrySceneId: "scene-intro",
  scenes: [
    {
      sceneId: "scene-intro",
      sceneType: "teaching-assist",
      title: "导入",
      componentOrder: ["card-intro"],
      nextSceneId: "scene-practice",
      components: [
        {
          componentId: "card-intro",
          componentType: "knowledge_card",
          title: "知识卡片",
        },
      ],
    },
    {
      sceneId: "scene-practice",
      sceneType: "questions",
      title: "练习",
      componentOrder: ["question-1", "steps-panel"],
      nextSceneId: "scene-summary",
      components: [
        {
          componentId: "question-1",
          componentType: "stepwise_solution_question",
          title: "分步题",
        },
        {
          componentId: "steps-panel",
          componentType: "steps_panel",
          title: "步骤面板",
        },
      ],
    },
    {
      sceneId: "scene-summary",
      sceneType: "teaching-assist",
      title: "总结",
      componentOrder: ["summary-card"],
      components: [
        {
          componentId: "summary-card",
          componentType: "knowledge_card",
          title: "总结卡片",
        },
      ],
    },
  ],
} as const;

describe("CourseConfig", () => {
  it("validates repository and lesson assembly", () => {
    expect(validateCourseTemplate(sampleTemplate).valid).toBe(true);

    const repository = createInMemoryCourseTemplateRepository([sampleTemplate]);
    expect(repository.list()).toHaveLength(1);
    expect(repository.get("template-equation")?.title).toBe("一元一次方程模板");

    const lessonPlan = assembleLessonFromTemplate(sampleTemplate);
    expect(lessonPlan.sceneSequence).toEqual([
      "scene-intro",
      "scene-practice",
      "scene-summary",
    ]);
    expect(lessonPlan.componentSequence.map((item) => item.componentId)).toEqual([
      "card-intro",
      "question-1",
      "steps-panel",
      "summary-card",
    ]);
    expect(createCourseConfigDescriptor(repository.list())).toEqual({
      templateCount: 1,
      sceneCount: 3,
      componentCount: 4,
    });
  });

  it("drives teaching state transitions through server runtime", () => {
    const lessonPlan = assembleLessonFromTemplate(sampleTemplate);
    const serverRuntime = createServerRuntime({
      now: () => "2026-06-19T10:00:00.000Z",
    });
    const stateMachine = createTeachingStateMachine({
      lessonPlan,
      serverRuntime,
      sessionId: "session-lesson-1",
      lessonId: "lesson-1",
      userId: "teacher-1",
      now: () => "2026-06-19T10:00:00.000Z",
    });

    expect(stateMachine.start().currentSceneId).toBe("scene-intro");
    expect(stateMachine.advance().currentSceneId).toBe("scene-practice");
    expect(stateMachine.advance().currentSceneId).toBe("scene-summary");
    expect(stateMachine.complete({ reason: "lesson-finished" }).status).toBe("completed");

    expect(stateMachine.getSession()).toMatchObject({
      sessionId: "session-lesson-1",
      status: "completed",
      metadata: {
        currentSceneId: "scene-summary",
      },
    });
    expect(
      stateMachine.getHistory().map((event) => event.eventType),
    ).toEqual([
      "teaching.session.started",
      "teaching.scene.entered",
      "teaching.scene.completed",
      "teaching.scene.entered",
      "teaching.scene.completed",
      "teaching.scene.entered",
      "teaching.session.completed",
    ]);
    expect(serverRuntime.auditLogger.list()).toHaveLength(7);
  });
});
