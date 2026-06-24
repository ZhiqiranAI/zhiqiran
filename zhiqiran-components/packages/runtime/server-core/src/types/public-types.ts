import type {
  AuditContext,
  AuditLevel,
  AuditLogger,
  AuditRecord,
  EventBus,
  EventHistoryFilter,
  EventReplayResult,
  EventSubscription,
  LearningRecordScoreSummary,
  LearningRecordSummary,
  SessionStore,
  TeachingRecordQuery,
  TeachingReplayRecord,
  TeachingSession,
  TeachingSessionStatus,
  TeachingTimelineAuditEntry,
  TeachingTimelineEntry,
  TeachingTimelineEventEntry,
  TeachingTimelineSessionEntry,
  TeachingRuntimeRecordSource,
} from "@zhiqiran/runtime-session";

export type {
  AuditContext,
  AuditLevel,
  AuditLogger,
  AuditRecord,
  EventBus,
  EventHistoryFilter,
  EventReplayResult,
  EventSubscription,
  LearningRecordScoreSummary,
  LearningRecordSummary,
  SessionStore,
  TeachingRecordQuery,
  TeachingReplayRecord,
  TeachingSession,
  TeachingSessionStatus,
  TeachingTimelineAuditEntry,
  TeachingTimelineEntry,
  TeachingTimelineEventEntry,
  TeachingTimelineSessionEntry,
};

/**
 * server-core MVP 组合能力。
 *
 * Keep this as a type alias so downstream build-time consumers can see the
 * inherited record-source fields directly from the emitted declaration.
 */
export type ServerRuntime = TeachingRuntimeRecordSource;
