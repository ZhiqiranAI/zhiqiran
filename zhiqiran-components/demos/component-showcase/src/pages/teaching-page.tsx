import { useState } from "react";

import {
  AiHintBubble,
  FocusHighlight,
  InlineAnnotation,
  KnowledgeCard,
  StepsPanel,
  createTeachingAssistController,
  createTeachingAssistDescriptor,
} from "@zhiqiran/teaching-assist";
import { createAnnotationEngine, createAnnotationEngineDescriptor } from "@zhiqiran/annotation-engine";
import {
  assembleLessonFromTemplate,
  createCourseConfigDescriptor,
  createInMemoryCourseTemplateRepository,
  createTeachingStateMachine,
  validateCourseTemplate,
} from "@zhiqiran/course-config";
import {
  createComponentKitDescriptor,
  createTeachingComponentHost,
  createTeachingComponentTemplate,
} from "@zhiqiran/component-kit";
import { createMemoryTeachingComponentHostDependencies } from "@zhiqiran/component-kit/memory";
import { basicCanvasRuntimeModule } from "@zhiqiran/runtime-core";
import { createServerRuntime } from "@zhiqiran/server-core";
import {
  BASIC_CANVAS_COMPONENT_TYPES,
  TEACHING_ASSIST_COMMAND_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "@zhiqiran/protocol";

import { JsonCard, ModulePageScaffold } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

const LESSON_TEMPLATE = {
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
      components: [{ componentId: "card-intro", componentType: "knowledge_card", title: "知识卡片" }],
    },
    {
      sceneId: "scene-practice",
      sceneType: "questions",
      title: "练习",
      componentOrder: ["question-1", "steps-panel"],
      nextSceneId: "scene-summary",
      components: [
        { componentId: "question-1", componentType: "stepwise_solution_question", title: "分步题" },
        { componentId: "steps-panel", componentType: "steps_panel", title: "步骤面板" },
      ],
    },
    {
      sceneId: "scene-summary",
      sceneType: "teaching-assist",
      title: "总结",
      componentOrder: ["summary-card"],
      components: [{ componentId: "summary-card", componentType: "knowledge_card", title: "总结卡片" }],
    },
  ],
} as const;

const BASIC_HOST_COMPONENTS = [
  {
    id: "canvas-shell",
    type: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    schemaVersion: "1.0.0",
    renderProps: {
      width: 920,
      height: 520,
    },
  },
];

export function TeachingPage() {
  return <ModulePageScaffold module={getShowcaseModule("teaching")} interaction={<TeachingExperience />} />;
}

function TeachingExperience() {
  const [assistState, setAssistState] = useState<unknown>(null);

  function buildTeachingState() {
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

    const state = controller.applyCommand({
      commandId: "cmd-2",
      componentType: TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard,
      targetComponentId: "demo-card",
      type: TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard,
      params: {
        title: "二次函数顶点式",
        content: "顶点式有助于快速识别顶点坐标。",
        type: "formula",
        severity: "medium",
      },
      idempotencyKey: "cmd-2",
    });

    const annotationEngine = createAnnotationEngine({
      now: () => "2026-06-17T10:00:00.000Z",
    });
    annotationEngine.upsert({
      annotationId: "teacher-note",
      authorType: "teacher",
      targetComponentId: "demo-canvas",
      targetElementId: "point-a",
      text: "观察这里",
      position: { x: 1, y: 2 },
      kind: "label",
      arrow: true,
    });

    const repository = createInMemoryCourseTemplateRepository([LESSON_TEMPLATE]);
    const lessonPlan = assembleLessonFromTemplate(LESSON_TEMPLATE);
    const stateMachine = createTeachingStateMachine({
      lessonPlan,
      serverRuntime: createServerRuntime({
        now: () => "2026-06-19T10:00:00.000Z",
      }),
      sessionId: "session-lesson-1",
      lessonId: "lesson-1",
      userId: "teacher-1",
      now: () => "2026-06-19T10:00:00.000Z",
    });

    stateMachine.start();
    stateMachine.advance();

    const template = createTeachingComponentTemplate({
      module: basicCanvasRuntimeModule,
      components: BASIC_HOST_COMPONENTS,
      createHostDependencies: createMemoryTeachingComponentHostDependencies,
    });

    const host = createTeachingComponentHost({
      module: basicCanvasRuntimeModule,
      components: BASIC_HOST_COMPONENTS,
      dependencies: createMemoryTeachingComponentHostDependencies({
        sessionId: "lesson-1",
        requestId: "request-1",
        lessonId: "lesson-1",
        userId: "teacher-1",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
        sceneType: basicCanvasRuntimeModule.sceneType,
      }),
      sessionId: "lesson-1",
      requestId: "request-1",
      lessonId: "lesson-1",
      userId: "teacher-1",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
    });
    host.mount();

    setAssistState({
      teachingAssist: createTeachingAssistDescriptor(state),
      annotationEngine: createAnnotationEngineDescriptor(annotationEngine),
      courseConfig: {
        validation: validateCourseTemplate(LESSON_TEMPLATE),
        descriptor: createCourseConfigDescriptor(repository.list()),
      },
      stateMachine: {
        currentSession: stateMachine.getSession(),
        historyLength: stateMachine.getHistory().length,
      },
      componentKit: {
        templateSceneType: template.sceneType,
        hostDescriptor: createComponentKitDescriptor(host),
      },
    });
  }

  return (
    <div className="interaction-stack">
      <div className="preview-grid preview-grid--two">
        <div className="preview-surface preview-surface--light">
          <InlineAnnotation
            text="先标出截距"
            position={{ x: 8, y: 12 }}
            temporary={true}
            dismissible={true}
            arrow={true}
            authorType="teacher"
          />
          <FocusHighlight
            targetElementId="segment-ab"
            highlightStyle="outline"
            pulse={true}
            overlayMode="overlay"
            text="关注这条线段"
          />
          <AiHintBubble
            content="不要急着代值，先看结构"
            position={{ x: 16, y: 20 }}
            tone="encouraging"
            dismissible={true}
          />
        </div>
        <div className="preview-surface preview-surface--light">
          <KnowledgeCard
            title="平方差公式"
            content="(a+b)(a-b)=a^2-b^2"
            type="formula"
            severity="high"
            showIcon={true}
            pinned={false}
          />
          <StepsPanel
            title="steps_panel"
            steps={[{ id: "step-1", content: "先配方", status: "current" }]}
            showNumbers={true}
            collapsible={true}
            highlightCurrentStep={true}
            allowReplay={true}
          />
        </div>
      </div>

      <div className="toolbar-row">
        <button type="button" className="showcase-button" onClick={buildTeachingState}>
          生成教学编排状态
        </button>
      </div>

      <div className="debug-grid">
        <JsonCard title="教学模块运行结果" data={assistState} />
      </div>
    </div>
  );
}
