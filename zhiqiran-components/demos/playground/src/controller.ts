import type { TeachingComponentType } from "@zhiqiran/protocol";
import type { RuntimeCommandLike } from "@zhiqiran/runtime-core";
import type { TeachingComponentHost } from "@zhiqiran/component-kit";


import { createPlaygroundAppRuntime } from "./application-runtime";
import type { PlaygroundControllerState, PlaygroundSceneAdapter } from "./types";

function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function parseCommands<TCommand extends RuntimeCommandLike>(value: string): TCommand[] {
  const parsed = JSON.parse(value) as TCommand | TCommand[];
  return Array.isArray(parsed) ? parsed : [parsed];
}

function resolveDefaultComponentType<TState, TCommand extends RuntimeCommandLike>(
  adapter: PlaygroundSceneAdapter<TState, TCommand>,
): TeachingComponentType {
  return adapter.componentOrder?.[0] ?? adapter.template.components[0]!.type;
}

export interface PlaygroundController<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  mount(): void;
  unmount(): void;
  getState(): PlaygroundControllerState<TState>;
  setActiveComponent(componentType: TeachingComponentType): void;
  setCommandJson(commandJson: string): void;
  runCommandJson(): PlaygroundControllerState<TState>;
  exportActiveConfig(): string;
  importActiveConfig(configJson: string): PlaygroundControllerState<TState>;
  runFixture(fixtureId: string): PlaygroundControllerState<TState>;
  getHost(): TeachingComponentHost<TState, TCommand>;
}

export function createPlaygroundController<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
>(
  adapter: PlaygroundSceneAdapter<TState, TCommand>,
): PlaygroundController<TState, TCommand> {
  const appRuntime = createPlaygroundAppRuntime({ adapter });
  const host = appRuntime.getHost();
  let activeComponentType = resolveDefaultComponentType(adapter);
  let commandJson = formatJson(adapter.createCommandTemplate?.(activeComponentType) ?? []);
  let lastValidationMessage: string | undefined;
  let lastMessage: string | undefined;
  let selectedFixtureId = adapter.fixtures?.[0]?.fixtureId;

  function state(): PlaygroundControllerState<TState> {
    return {
      sceneId: adapter.sceneId,
      title: adapter.title,
      mounted: host.isMounted(),
      activeComponentType,
      runtimeState: host.getState(),
      commandPanel: {
        commandJson,
        lastValidationMessage,
      },
      snapshotPanel: {
        activeComponentType,
        configJson: host.isMounted()
          ? formatJson(host.exportComponentConfig(activeComponentType))
          : "{}",
        eventCount: host.getSnapshot().eventHistory.length,
        auditCount: host.getSnapshot().auditCount,
        lastMessage,
      },
      fixturePanel: {
        selectedFixtureId,
        fixtureIds: adapter.fixtures?.map((fixture) => fixture.fixtureId) ?? [],
      },
    };
  }

  return {
    mount() {
      appRuntime.mount();
    },
    unmount() {
      appRuntime.unmount();
    },
    getState() {
      return state();
    },
    setActiveComponent(componentType) {
      activeComponentType = componentType;
      commandJson = formatJson(adapter.createCommandTemplate?.(componentType) ?? []);
    },
    setCommandJson(nextCommandJson) {
      commandJson = nextCommandJson;
    },
    runCommandJson() {
      const commands = parseCommands<TCommand>(commandJson);
      const result = appRuntime.dispatchCommands(commands);
      const rejectedDecision = result.decisions.find((decision) => !decision.allowed);

      if (rejectedDecision || !result.executionResult) {
        lastValidationMessage =
          rejectedDecision?.reason ?? rejectedDecision?.issues[0]?.message ?? "invalid command";
        throw new Error(lastValidationMessage);
      }

      lastValidationMessage = "validated";
      lastMessage = result.executionResult.message;
      return state();
    },
    exportActiveConfig() {
      return formatJson(host.exportComponentConfig(activeComponentType));
    },
    importActiveConfig(configJson) {
      const config = JSON.parse(configJson) as unknown;
      const result = host.importComponentConfig(activeComponentType, config);
      lastMessage = result.message;
      return state();
    },
    runFixture(fixtureId) {
      const fixture = adapter.fixtures?.find((item) => item.fixtureId === fixtureId);
      if (!fixture) {
        throw new Error(`未知 Playground fixture：${fixtureId}`);
      }

      selectedFixtureId = fixtureId;
      const result = appRuntime.dispatchCommands(fixture.commands as readonly TCommand[]);
      const rejectedDecision = result.decisions.find((decision) => !decision.allowed);
      if (rejectedDecision || !result.executionResult) {
        throw new Error(
          rejectedDecision?.reason ?? rejectedDecision?.issues[0]?.message ?? "fixture failed",
        );
      }

      lastMessage = result.executionResult.message;
      return state();
    },
    getHost() {
      return host;
    },
  };
}
