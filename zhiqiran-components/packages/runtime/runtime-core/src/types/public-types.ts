import type {
  TeachingActor,
  TeachingComponentType,
  TeachingEvent,
} from "@zhiqiran/protocol";

/**
 * runtime-core 消费的最小指令形状。
 */
export interface RuntimeCommandLike {
  readonly commandId?: string;
  readonly componentType: TeachingComponentType;
  readonly targetComponentId: string;
  readonly targetElementId?: string;
  readonly type: string;
  readonly params?: unknown;
}

/**
 * 运行时状态补丁。
 */
export type RuntimePatch<TState> = (currentState: TState) => TState;

/**
 * 统一执行结果。
 */
export interface RuntimeExecutionResult<TState> {
  readonly state: TState;
  readonly message: string;
  readonly events: readonly TeachingEvent[];
  readonly success: boolean;
  readonly executedCommandCount: number;
  readonly executedCommandIds: readonly string[];
  readonly rolledBack: boolean;
  readonly rollbackReason?: string;
  readonly failedCommandId?: string;
}

export interface RuntimeExecutionFailure<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly state: TState;
  readonly failedCommand?: TCommand;
  readonly executedCommandIds: readonly string[];
  readonly rollbackEvents: readonly TeachingEvent[];
  readonly rollbackReason: string;
}

/**
 * 内存 scene store。
 */
export interface RuntimeSceneStore<TState> {
  getState(): TState;
  replaceState(nextState: TState): void;
  reset(nextState?: TState): void;
}

/**
 * patch executor。
 */
export interface RuntimePatchExecutor<TState> {
  applyPatch(patch: RuntimePatch<TState>, message: string): RuntimeExecutionResult<TState>;
}

/**
 * 运行时事件上下文。
 */
export interface RuntimeEventContext {
  readonly sessionId: string;
  readonly requestId?: string;
  readonly lessonId?: string;
  readonly userId?: string;
  readonly actor: TeachingActor;
}

/**
 * 运行时事件映射输入。
 */
export interface RuntimeEventMapperInput<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly sceneType: string;
  readonly command: TCommand;
  readonly beforeState: TState;
  readonly afterState: TState;
  readonly occurredAt: string;
  readonly context: RuntimeEventContext;
}

export type RuntimeEventMapper<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> = (input: RuntimeEventMapperInput<TState, TCommand>) => readonly TeachingEvent[];

export type RuntimeEventSink = (event: TeachingEvent) => void;

export interface RuntimeEngineOptions<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly eventContext?: Partial<RuntimeEventContext>;
  readonly eventMapper?: RuntimeEventMapper<TState, TCommand>;
  readonly eventSink?: RuntimeEventSink;
  readonly now?: () => string;
}

/**
 * 组件级适配器。
 */
export interface RuntimeComponentAdapter<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
  TComponentType extends TeachingComponentType = TeachingComponentType,
> {
  readonly componentType: TComponentType;
  readonly componentIds: readonly string[];
  executeCommand(state: TState, command: TCommand): TState;
  exportConfig(state: TState): unknown;
  importConfig(state: TState, config: unknown): TState;
  reset(state: TState): TState;
}

/**
 * 场景级模块定义。
 */
export interface RuntimeModule<TState, TCommand extends RuntimeCommandLike = RuntimeCommandLike> {
  readonly sceneType: string;
  readonly defaultState: TState;
  readonly adapters: readonly RuntimeComponentAdapter<TState, TCommand>[];
  cloneState(state: TState): TState;
}

/**
 * 统一运行时引擎。
 */
export interface RuntimeEngine<TState, TCommand extends RuntimeCommandLike = RuntimeCommandLike> {
  readonly sceneStore: RuntimeSceneStore<TState>;
  readonly patchExecutor: RuntimePatchExecutor<TState>;
  executeCommands(commands: readonly TCommand[]): RuntimeExecutionResult<TState>;
  resetComponent(componentType: TCommand["componentType"]): RuntimeExecutionResult<TState>;
  exportComponentConfig(componentType: TCommand["componentType"]): unknown;
  importComponentConfig(
    componentType: TCommand["componentType"],
    config: unknown,
  ): RuntimeExecutionResult<TState>;
}
