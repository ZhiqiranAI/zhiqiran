export type GatewayValidationIssueCode =
  | "schema_invalid"
  | "component_not_allowed"
  | "command_not_allowed"
  | "target_not_allowed"
  | "ttl_out_of_range"
  | "param_out_of_range"
  | "param_missing"
  | "idempotency_conflict"
  | "runtime_execution_failed"
  | (string & {});

export interface GatewayValidationIssue {
  readonly code: GatewayValidationIssueCode;
  readonly message: string;
  readonly path?: string;
}

export interface GatewayDecision<TCommand = unknown> {
  readonly allowed: boolean;
  readonly reason?: string;
  readonly issues: readonly GatewayValidationIssue[];
  readonly command?: TCommand;
}

export type BoundaryRuleKind = "number" | "string" | "enum";

export interface CommandBoundaryRule<
  TCommandType extends string = string,
  TComponentType extends string = string,
> {
  readonly commandType: TCommandType;
  readonly componentType?: TComponentType;
  readonly paramPath: string;
  readonly kind: BoundaryRuleKind;
  readonly required?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly maxLength?: number;
  readonly allowedValues?: readonly (string | number | boolean)[];
}

export interface CommandMetadata<
  TCommandType extends string = string,
  TComponentType extends string = string,
> {
  readonly commandType: TCommandType;
  readonly componentType?: TComponentType;
  readonly allowedTargets?: readonly string[];
  readonly description?: string;
}

export interface CommandMetadataProvider<
  TCommandType extends string = string,
  TComponentType extends string = string,
> {
  listCommandMetadata(): readonly CommandMetadata<TCommandType, TComponentType>[];
}

export interface BoundaryRuleProvider<
  TCommandType extends string = string,
  TComponentType extends string = string,
> {
  listBoundaryRules(): readonly CommandBoundaryRule<TCommandType, TComponentType>[];
}

export interface GatewayPolicy<
  TCommandType extends string = string,
  TComponentType extends string = string,
> {
  readonly allowedComponentTypes?: readonly TComponentType[];
  readonly allowedTargets?: Partial<Record<TComponentType, readonly string[]>>;
  readonly allowedCommandsByComponent?: Partial<
    Record<TComponentType, readonly TCommandType[]>
  >;
  readonly maxTtlMs?: number;
  readonly boundaryRules?: readonly CommandBoundaryRule<TCommandType, TComponentType>[];
  readonly metadataProvider?: CommandMetadataProvider<TCommandType, TComponentType>;
  readonly boundaryRuleProvider?: BoundaryRuleProvider<TCommandType, TComponentType>;
}

export interface IdempotencyStore {
  has(key: string, nowMs?: number): boolean;
  remember(key: string, ttlMs?: number, nowMs?: number): void;
  forget(key: string): void;
}

export interface DbBackedIdempotencyStore extends IdempotencyStore {
  hydrate(): Promise<void>;
  drain(): Promise<void>;
  purgeExpired(nowMs?: number): Promise<number>;
}

export type GatewayValidationMode = "check" | "consume";

export interface AiCommandValidator<TCommand = unknown> {
  validate(command: unknown, mode?: GatewayValidationMode): GatewayDecision<TCommand>;
}

export interface GatewayCommandDescriptor {
  readonly commandId?: string;
  readonly sessionId?: string;
  readonly componentType?: string;
  readonly commandType?: string;
  readonly targetComponentId?: string;
  readonly idempotencyKey?: string;
  readonly auditTargetType?: string;
  readonly auditTargetId?: string;
}

export type GatewayCommandDescriptorResolver<TCommand = unknown> = (
  command: TCommand,
) => GatewayCommandDescriptor;

export interface ExecutionContext<TActor = unknown> {
  readonly requestId?: string;
  readonly sessionId?: string;
  readonly userId?: string;
  readonly bizModule?: string;
  readonly action?: string;
  readonly actor?: TActor;
  readonly context?: Record<string, unknown>;
}

export type AuditLevel = "info" | "warn" | "error";

export interface AuditRecord<TActor = unknown> extends ExecutionContext<TActor> {
  readonly auditId: string;
  readonly level: AuditLevel;
  readonly message: string;
  readonly occurredAt: string;
}

export interface AuditLogger<TActor = unknown> {
  info(message: string, context?: ExecutionContext<TActor>): AuditRecord<TActor>;
  warn(message: string, context?: ExecutionContext<TActor>): AuditRecord<TActor>;
  error(message: string, context?: ExecutionContext<TActor>): AuditRecord<TActor>;
  list(): readonly AuditRecord<TActor>[];
}

export interface GatewayAuditEvent<TCommand = unknown, TActor = unknown> {
  readonly level: AuditLevel;
  readonly message: string;
  readonly action: string;
  readonly context?: ExecutionContext<TActor>;
  readonly descriptor?: GatewayCommandDescriptor;
  readonly decision?: GatewayDecision<TCommand>;
  readonly command?: TCommand;
  readonly error?: Error;
}

export type GatewayAuditSink<TCommand = unknown, TActor = unknown> = (
  event: GatewayAuditEvent<TCommand, TActor>,
) => void | Promise<void>;

export interface ExecutionSession<TMetadata = Record<string, unknown>> {
  readonly sessionId: string;
  readonly status: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly metadata?: TMetadata;
}

export interface ExecutionEvent<TActor = unknown, TPayload = unknown> {
  readonly eventId: string;
  readonly eventType: string;
  readonly occurredAt: string;
  readonly sessionId?: string;
  readonly componentId?: string;
  readonly actor?: TActor;
  readonly payload?: TPayload;
}

export interface EventFilter {
  readonly sessionId?: string;
  readonly componentId?: string;
  readonly eventType?: string;
}

export interface EventSubscription<
  TEvent extends ExecutionEvent = ExecutionEvent,
> {
  readonly handlerId: string;
  readonly eventType: string | "*";
  readonly handle: (event: TEvent) => void;
}

export interface EventReplayResult {
  readonly replayedCount: number;
  readonly deliveredCount: number;
}

export interface SessionStore<
  TSession extends ExecutionSession = ExecutionSession,
> {
  get(sessionId: string): TSession | null;
  save(session: TSession): void;
  list(): readonly TSession[];
}

export interface EventStore<
  TEvent extends ExecutionEvent = ExecutionEvent,
  TFilter extends EventFilter = EventFilter,
> {
  publish(event: TEvent): void;
  subscribe(subscription: EventSubscription<TEvent>): () => void;
  getHistory(filter?: TFilter): readonly TEvent[];
  getSubscriberCount(): number;
  replay(events: readonly TEvent[], sink?: (event: TEvent) => void): EventReplayResult;
}

export interface AiCommandGateway<TCommand = unknown, TActor = unknown> {
  validate(command: unknown): GatewayDecision<TCommand>;
  dispatch(
    command: unknown,
    forward: (command: TCommand) => void,
    context?: ExecutionContext<TActor>,
  ): GatewayDecision<TCommand>;
  dispatchBatch(
    commands: readonly unknown[],
    forward: (commands: readonly TCommand[]) => void,
    context?: ExecutionContext<TActor>,
  ): readonly GatewayDecision<TCommand>[];
}

export interface CreateAiGatewayOptions<
  TCommandType extends string = string,
  TComponentType extends string = string,
  TActor = unknown,
  TCommand = unknown,
> {
  readonly policy?: GatewayPolicy<TCommandType, TComponentType>;
  readonly idempotencyStore?: IdempotencyStore;
  readonly auditLogger?: AuditLogger<TActor>;
  readonly gatewayAuditSink?: GatewayAuditSink<TCommand, TActor>;
  readonly describeCommand?: GatewayCommandDescriptorResolver<TCommand>;
  readonly nowMs?: () => number;
}

export * from "./runtime/audit-adapter";
export * from "./runtime/db-idempotency-store";
export * from "./runtime/dispatch-batch";
export * from "./runtime/gateway";
export * from "./runtime/idempotency-store";
export * from "./runtime/policy-engine";
