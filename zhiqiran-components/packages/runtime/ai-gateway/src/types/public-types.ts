import type {
  AiCommandGateway as SharedAiCommandGateway,
  AiCommandValidator as SharedAiCommandValidator,
  AuditLogger as SharedAuditLogger,
  BoundaryRuleKind,
  BoundaryRuleProvider,
  CommandBoundaryRule as SharedCommandBoundaryRule,
  CommandMetadata,
  CommandMetadataProvider,
  CreateAiGatewayOptions as SharedCreateAiGatewayOptions,
  ExecutionContext,
  GatewayAuditSink,
  GatewayCommandDescriptor,
  GatewayCommandDescriptorResolver,
  GatewayDecision,
  GatewayPolicy,
  GatewayValidationIssue,
  GatewayValidationMode,
  IdempotencyStore,
} from "@zhiqiran/ai-command-gateway";
import type {
  TeachingActor,
  TeachingCommandEnvelope,
  TeachingCommandType,
  TeachingComponentType,
} from "@zhiqiran/protocol";

export type {
  BoundaryRuleKind,
  BoundaryRuleProvider,
  CommandMetadata,
  CommandMetadataProvider,
  GatewayAuditSink,
  GatewayCommandDescriptor,
  GatewayCommandDescriptorResolver,
  GatewayDecision,
  GatewayPolicy,
  GatewayValidationIssue,
  GatewayValidationMode,
  IdempotencyStore,
};

export type CommandBoundaryRule = SharedCommandBoundaryRule<
  TeachingCommandType,
  TeachingComponentType
>;

export type AiGatewayValidationPolicy = GatewayPolicy<
  TeachingCommandType,
  TeachingComponentType
>;

export type AiCommandValidator = SharedAiCommandValidator<TeachingCommandEnvelope>;

export type AiCommandGatewayDispatchContext = ExecutionContext<TeachingActor>;

export type AiCommandGateway = SharedAiCommandGateway<
  TeachingCommandEnvelope,
  TeachingActor
>;

export type CreateAiGatewayOptions = SharedCreateAiGatewayOptions<
  TeachingCommandType,
  TeachingComponentType,
  TeachingActor,
  TeachingCommandEnvelope
> & {
  readonly auditLogger?: SharedAuditLogger<TeachingActor>;
};
