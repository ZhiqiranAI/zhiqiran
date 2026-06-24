import type {
  AiCommandGateway as SharedAiCommandGateway,
  AuditLogger,
  CreateAiGatewayOptions as SharedCreateAiGatewayOptions,
  GatewayDecision,
} from "@zhiqiran/ai-command-gateway";
import type {
  TeachingActor,
  TeachingCommandEnvelope,
  TeachingComponent,
  TeachingCommandType,
  TeachingComponentType,
  TeachingEvent,
} from "@zhiqiran/protocol";
import type {
  RuntimeEngine,
  RuntimeEngineOptions,
  RuntimeExecutionResult,
  RuntimeCommandLike,
  RuntimeModule,
} from "@zhiqiran/runtime-core";
import type {
  AuditLogger as TeachingAuditLogger,
  EventBus as TeachingEventBus,
  SessionStore as TeachingSessionStore,
} from "@zhiqiran/runtime-session";

export type TeachingAiCommandGateway = SharedAiCommandGateway<
  TeachingCommandEnvelope,
  TeachingActor
>;

export type TeachingComponentGatewayOptions = SharedCreateAiGatewayOptions<
  TeachingCommandType,
  TeachingComponentType,
  TeachingActor,
  TeachingCommandEnvelope
> & {
  readonly auditLogger?: AuditLogger<TeachingActor>;
};

export interface TeachingComponentHostSnapshot<TState> {
  readonly mounted: boolean;
  readonly interactive: boolean;
  readonly focusedElementId?: string;
  readonly state: TState;
  readonly eventHistory: readonly TeachingEvent[];
  readonly auditCount: number;
}

export interface TeachingComponentLifecycleHooks<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly onMount?: (snapshot: TeachingComponentHostSnapshot<TState>) => void;
  readonly onUnmount?: (snapshot: TeachingComponentHostSnapshot<TState>) => void;
  readonly onBeforeExecute?: (
    commands: readonly TCommand[],
    snapshot: TeachingComponentHostSnapshot<TState>,
  ) => void;
  readonly onAfterExecute?: (
    result: RuntimeExecutionResult<TState>,
    snapshot: TeachingComponentHostSnapshot<TState>,
  ) => void;
  readonly onError?: (
    error: Error,
    snapshot: TeachingComponentHostSnapshot<TState>,
  ) => void;
}

export interface TeachingComponentHostOptions<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> extends Omit<RuntimeEngineOptions<TState, TCommand>, "eventSink"> {
  readonly module: RuntimeModule<TState, TCommand>;
  readonly components: readonly TeachingComponent[];
  readonly dependencies: TeachingComponentHostDependencies;
  readonly sessionId?: string;
  readonly requestId?: string;
  readonly lessonId?: string;
  readonly userId?: string;
  readonly actor?: TeachingActor;
  readonly interactive?: boolean;
  readonly eventSink?: RuntimeEngineOptions<TState, TCommand>["eventSink"];
  readonly lifecycleHooks?: TeachingComponentLifecycleHooks<TState, TCommand>;
}

export interface TeachingComponentHostDependencies {
  readonly gateway: TeachingAiCommandGateway;
  readonly auditLogger: TeachingAuditLogger;
  readonly eventBus: TeachingEventBus;
  readonly sessionStore: TeachingSessionStore;
}

export interface TeachingComponentHostDependencyFactoryOptions {
  readonly sessionId?: string;
  readonly requestId?: string;
  readonly lessonId?: string;
  readonly userId?: string;
  readonly actor?: TeachingActor;
  readonly sceneType: string;
  readonly now?: () => string;
  readonly gatewayOptions?: TeachingComponentGatewayOptions;
}

export type TeachingComponentHostDependencyFactory = (
  options: TeachingComponentHostDependencyFactoryOptions,
) => TeachingComponentHostDependencies;

export interface TeachingComponentHost<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  mount(): void;
  unmount(): void;
  isMounted(): boolean;
  setInteractive(enabled: boolean): void;
  focus(elementId?: string): void;
  getFocusedElementId(): string | undefined;
  getComponents(): readonly TeachingComponent[];
  getState(): TState;
  getSnapshot(): TeachingComponentHostSnapshot<TState>;
  getRuntimeEngine(): RuntimeEngine<TState, TCommand>;
  getDependencies(): TeachingComponentHostDependencies;
  validate(commands: readonly TCommand[]): readonly GatewayDecision[];
  execute(commands: readonly TCommand[]): RuntimeExecutionResult<TState>;
  resetComponent(componentType: TeachingComponentType): RuntimeExecutionResult<TState>;
  exportComponentConfig(componentType: TeachingComponentType): unknown;
  importComponentConfig(
    componentType: TeachingComponentType,
    config: unknown,
  ): RuntimeExecutionResult<TState>;
}

export interface TeachingComponentTemplateOptions<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly module: RuntimeModule<TState, TCommand>;
  readonly components: readonly TeachingComponent[];
  readonly createHostDependencies?: TeachingComponentHostDependencyFactory;
}

export interface TeachingComponentTemplateHostOptions<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> extends Omit<
    TeachingComponentHostOptions<TState, TCommand>,
    "module" | "components" | "dependencies"
  > {
  readonly dependencies?: TeachingComponentHostDependencies;
}

export interface TeachingComponentTemplate<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly sceneType: string;
  readonly components: readonly TeachingComponent[];
  createHost(options?: TeachingComponentTemplateHostOptions<TState, TCommand>): TeachingComponentHost<
    TState,
    TCommand
  >;
}
