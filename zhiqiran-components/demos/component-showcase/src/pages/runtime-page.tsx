import { useState } from "react";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
} from "@zhiqiran/protocol";
import {
  basicCanvasRuntimeModule,
  createRuntimeEngine,
  createRuntimeModuleDescriptor,
} from "@zhiqiran/runtime-core";
import {
  createServerCoreDescriptor,
  createServerRuntime,
  getServerRuntimeState,
} from "@zhiqiran/server-core";
import { createAiCommandGateway } from "@zhiqiran/ai-gateway";
import {
  CanvasPlaygroundPreview,
  FunctionPlaygroundPreview,
  GeometryPlaygroundPreview,
  playgroundSceneCatalog,
  playgroundScenePresets,
} from "@zhiqiran/demo-playground";

import { JsonCard, ModulePageScaffold, Panel } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

export function RuntimePage() {
  return <ModulePageScaffold module={getShowcaseModule("runtime")} interaction={<RuntimeExperience />} />;
}

function RuntimeExperience() {
  const [previewId, setPreviewId] = useState<"canvas" | "function" | "geometry">("canvas");
  const [runtimeState, setRuntimeState] = useState<unknown>(null);

  function buildRuntimeState() {
    const engine = createRuntimeEngine(basicCanvasRuntimeModule, {
      eventContext: {
        sessionId: "session-basic-canvas",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
      },
    });

    const runtimeResult = engine.executeCommands([
      {
        commandId: "cmd-canvas-1",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 1024, height: 540 },
        idempotencyKey: "cmd-canvas-1",
      },
    ]);

    const serverRuntime = createServerRuntime({
      now: () => "2026-06-17T10:00:00.000Z",
    });
    serverRuntime.eventBus.publish({
      eventId: "event-1",
      sessionId: "session-1",
      componentId: "demo-function-plotter",
      eventType: "runtime.command.executed",
      payload: {
        commandType: "set_function",
      },
      occurredAt: "2026-06-17T10:00:00.000Z",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
    });

    const gateway = createAiCommandGateway({
      nowMs: () => 1_000,
    });
    const decision = gateway.dispatch(
      {
        commandId: "cmd-gateway-1",
        targetComponentId: "demo-function-plotter",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
        params: {
          referenceLineId: "tan-1",
          functionId: "linear-main",
          atX: 2,
        },
        idempotencyKey: "lesson-1:cmd-gateway-1",
      },
      () => undefined,
      {
        requestId: "req-1",
        sessionId: "session-1",
        userId: "teacher-1",
      },
    );

    setRuntimeState({
      runtimeModule: createRuntimeModuleDescriptor(basicCanvasRuntimeModule),
      runtimeResult,
      serverDescriptor: createServerCoreDescriptor(serverRuntime),
      serverState: getServerRuntimeState(serverRuntime),
      gatewayDecision: decision,
      sceneCatalog: Object.values(playgroundSceneCatalog).map((scene) => ({
        sceneId: scene.sceneId,
        title: scene.title,
      })),
      presetCount: Object.keys(playgroundScenePresets).length,
    });
  }

  const preview =
    previewId === "canvas" ? (
      <CanvasPlaygroundPreview />
    ) : previewId === "function" ? (
      <FunctionPlaygroundPreview />
    ) : (
      <GeometryPlaygroundPreview />
    );

  return (
    <div className="interaction-stack">
      <Panel title="预设场景预览" subtitle="切换 runtime demo 场景，验证路由页中的独立渲染容器">
        <div className="segmented">
          <button
            type="button"
            className={previewId === "canvas" ? "segment is-active" : "segment"}
            onClick={() => setPreviewId("canvas")}
          >
            canvas
          </button>
          <button
            type="button"
            className={previewId === "function" ? "segment is-active" : "segment"}
            onClick={() => setPreviewId("function")}
          >
            function
          </button>
          <button
            type="button"
            className={previewId === "geometry" ? "segment is-active" : "segment"}
            onClick={() => setPreviewId("geometry")}
          >
            geometry
          </button>
        </div>
      </Panel>

      <div className="preview-stage">
        <div className="preview-surface preview-surface--canvas">{preview}</div>
      </div>

      <div className="toolbar-row">
        <button type="button" className="showcase-button" onClick={buildRuntimeState}>
          执行运行时联调
        </button>
      </div>

      <div className="debug-grid">
        <JsonCard title="Runtime / Server / Gateway 输出" data={runtimeState} />
      </div>
    </div>
  );
}
