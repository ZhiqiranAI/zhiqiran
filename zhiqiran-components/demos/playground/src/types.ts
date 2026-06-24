import type { AuditRecord, GatewayDecision } from "@zhiqiran/ai-command-gateway";
import type {
  TeachingActor,
  TeachingCommandEnvelope,
  TeachingComponentType,
  TeachingEvent,
} from "@zhiqiran/protocol";
import type { RuntimeCommandLike, RuntimeExecutionResult, RuntimeFixture } from "@zhiqiran/runtime-core";
import type { LearningRecordSummary, TeachingTimelineEntry } from "@zhiqiran/server-core";
import type { TeachingComponentTemplate } from "@zhiqiran/component-kit";

export interface PlaygroundSceneAdapter<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> {
  readonly sceneId: string;
  readonly title: string;
  readonly template: TeachingComponentTemplate<TState, TCommand>;
  readonly fixtures?: readonly RuntimeFixture<TCommand>[];
  readonly componentOrder?: readonly TeachingComponentType[];
  readonly createCommandTemplate?: (componentType: TeachingComponentType) => readonly TCommand[];
}

export interface CommandPanelState {
  readonly commandJson: string;
  readonly lastValidationMessage?: string;
}

export interface SnapshotPanelState {
  readonly activeComponentType: TeachingComponentType;
  readonly configJson: string;
  readonly eventCount: number;
  readonly auditCount: number;
  readonly lastMessage?: string;
}

export interface FixturePanelState {
  readonly selectedFixtureId?: string;
  readonly fixtureIds: readonly string[];
}

export interface PlaygroundControllerState<TState> {
  readonly sceneId: string;
  readonly title: string;
  readonly mounted: boolean;
  readonly activeComponentType: TeachingComponentType;
  readonly runtimeState: TState;
  readonly commandPanel: CommandPanelState;
  readonly snapshotPanel: SnapshotPanelState;
  readonly fixturePanel: FixturePanelState;
}

export interface PlaygroundExecutionContext {
  readonly requestId: string;
  readonly sessionId: string;
  readonly lessonId: string;
  readonly userId: string;
  readonly actor: TeachingActor;
  readonly bizModule?: string;
  readonly action?: string;
}

export interface PlaygroundTimelineQuery {
  readonly sessionId?: string;
  readonly requestId?: string;
  readonly lessonId?: string;
  readonly userId?: string;
  readonly eventType?: string;
}

export interface PlaygroundTimeline {
  readonly sessionId: string;
  readonly events: readonly TeachingEvent[];
  readonly audits: readonly AuditRecord[];
  readonly entries: readonly TeachingTimelineEntry[];
  readonly summary: LearningRecordSummary;
}

export interface PlaygroundDispatchResult<
  TState,
  TCommand extends RuntimeCommandLike = TeachingCommandEnvelope,
> {
  readonly decisions: readonly GatewayDecision<TCommand>[];
  readonly executionResult?: RuntimeExecutionResult<TState>;
  readonly timeline: PlaygroundTimeline;
}
