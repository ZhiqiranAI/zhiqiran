import type {
  AuditLevel,
  AuditLogger as SharedAuditLogger,
  AuditRecord as SharedAuditRecord,
  EventFilter,
  EventReplayResult,
  EventStore,
  EventSubscription as SharedEventSubscription,
  ExecutionContext,
  ExecutionSession,
  SessionStore as SharedSessionStore,
} from "@zhiqiran/ai-command-gateway";
import { createMemoryAuditLogger } from "@zhiqiran/observability";
import type { TeachingActor, TeachingEvent } from "@zhiqiran/protocol";

export type {
  AuditLevel,
  EventReplayResult,
};

export type TeachingSessionStatus = "idle" | "active" | "completed" | "archived";

export interface TeachingSession extends ExecutionSession<Record<string, unknown>> {
  readonly lessonId: string;
  readonly userId: string;
  readonly status: TeachingSessionStatus;
}

export type EventHistoryFilter = EventFilter;

export type EventSubscription = SharedEventSubscription<TeachingEvent>;

export type SessionStore = SharedSessionStore<TeachingSession>;

export type EventBus = EventStore<TeachingEvent, EventHistoryFilter>;

export type AuditRecord = SharedAuditRecord<TeachingActor>;

export type AuditContext = ExecutionContext<TeachingActor>;

export type AuditLogger = SharedAuditLogger<TeachingActor>;

export interface TeachingRecordQuery {
  readonly sessionId?: string;
  readonly requestId?: string;
  readonly lessonId?: string;
  readonly userId?: string;
  readonly eventType?: string;
}

export interface TeachingTimelineEntryBase {
  readonly entryId: string;
  readonly sessionId?: string;
  readonly timestamp: string;
  readonly kind: "session" | "event" | "audit";
  readonly summary: string;
}

export interface TeachingTimelineSessionEntry extends TeachingTimelineEntryBase {
  readonly kind: "session";
  readonly session: TeachingSession;
}

export interface TeachingTimelineEventEntry extends TeachingTimelineEntryBase {
  readonly kind: "event";
  readonly event: TeachingEvent;
}

export interface TeachingTimelineAuditEntry extends TeachingTimelineEntryBase {
  readonly kind: "audit";
  readonly audit: AuditRecord;
}

export type TeachingTimelineEntry =
  | TeachingTimelineSessionEntry
  | TeachingTimelineEventEntry
  | TeachingTimelineAuditEntry;

export interface LearningRecordScoreSummary {
  readonly maxScore: number;
  readonly totalScore: number;
  readonly averageScore: number;
  readonly latestScore: number | null;
}

export interface LearningRecordSummary {
  readonly sessionCount: number;
  readonly eventCount: number;
  readonly auditCount: number;
  readonly questionInteractionCount: number;
  readonly commandCount: number;
  readonly correctCount: number;
  readonly incorrectCount: number;
  readonly completionCount: number;
  readonly lastActivityAt: string | null;
  readonly score: LearningRecordScoreSummary | null;
}

export interface TeachingReplayRecord {
  readonly query: TeachingRecordQuery;
  readonly sessions: readonly TeachingSession[];
  readonly events: readonly TeachingEvent[];
  readonly audits: readonly AuditRecord[];
  readonly timeline: readonly TeachingTimelineEntry[];
  readonly summary: LearningRecordSummary;
}

export interface TeachingRuntimeRecordSource {
  readonly sessionStore: SessionStore;
  readonly eventBus: EventBus;
  readonly auditLogger: AuditLogger;
}

export interface CreateMemoryTeachingRuntimeOptions {
  readonly initialSessions?: readonly TeachingSession[];
  readonly now?: () => string;
}

function cloneSession(session: TeachingSession): TeachingSession {
  return {
    ...session,
    metadata: session.metadata ? { ...session.metadata } : undefined,
  };
}

export function createMemorySessionStore(
  initialSessions: readonly TeachingSession[] = [],
): SessionStore {
  const sessions = new Map(initialSessions.map((session) => [session.sessionId, cloneSession(session)]));

  return {
    get(sessionId) {
      const session = sessions.get(sessionId);
      return session ? cloneSession(session) : null;
    },
    save(session) {
      sessions.set(session.sessionId, cloneSession(session));
    },
    list() {
      return Array.from(sessions.values()).map(cloneSession);
    },
  };
}

function matchesEventFilter(
  event: TeachingEvent,
  filter: EventHistoryFilter | undefined,
): boolean {
  if (!filter) {
    return true;
  }

  if (filter.sessionId && event.sessionId !== filter.sessionId) {
    return false;
  }

  if (filter.componentId && event.componentId !== filter.componentId) {
    return false;
  }

  if (filter.eventType && event.eventType !== filter.eventType) {
    return false;
  }

  return true;
}

export function createMemoryEventBus(): EventBus {
  const history: TeachingEvent[] = [];
  const subscribers = new Map<string, EventSubscription>();

  return {
    publish(event) {
      history.push(event);
      for (const subscription of subscribers.values()) {
        if (subscription.eventType === "*" || subscription.eventType === event.eventType) {
          subscription.handle(event);
        }
      }
    },
    subscribe(subscription) {
      subscribers.set(subscription.handlerId, subscription);
      return () => {
        subscribers.delete(subscription.handlerId);
      };
    },
    getHistory(filter) {
      return history.filter((event) => matchesEventFilter(event, filter));
    },
    getSubscriberCount() {
      return subscribers.size;
    },
    replay(events, sink) {
      let deliveredCount = 0;
      for (const event of events) {
        sink?.(event);
        deliveredCount += 1;
      }

      return {
        replayedCount: events.length,
        deliveredCount,
      };
    },
  };
}

export function createMemoryTeachingRuntime(
  options: CreateMemoryTeachingRuntimeOptions = {},
): TeachingRuntimeRecordSource {
  return {
    sessionStore: createMemorySessionStore(options.initialSessions),
    eventBus: createMemoryEventBus(),
    auditLogger: createMemoryAuditLogger<TeachingActor>({
      now: options.now,
    }),
  };
}

function ensureRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function extractTimestamp(value: string | undefined): number {
  if (!value) {
    return Number.NEGATIVE_INFINITY;
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? Number.NEGATIVE_INFINITY : timestamp;
}

function matchesQuery(
  sessionId: string | undefined,
  metadata: Record<string, unknown>,
  query: TeachingRecordQuery,
): boolean {
  if (query.sessionId && query.sessionId !== sessionId) {
    return false;
  }

  if (query.requestId && metadata.requestId !== query.requestId) {
    return false;
  }

  if (query.lessonId && metadata.lessonId !== query.lessonId) {
    return false;
  }

  if (query.userId && metadata.userId !== query.userId) {
    return false;
  }

  if (query.eventType && metadata.eventType !== query.eventType) {
    return false;
  }

  return true;
}

function matchesSession(session: TeachingSession, query: TeachingRecordQuery): boolean {
  const metadata = ensureRecord(session.metadata);
  return matchesQuery(
    session.sessionId,
    {
      requestId: metadata.requestId,
      lessonId: session.lessonId,
      userId: session.userId,
    },
    query,
  );
}

function matchesEvent(event: TeachingEvent, query: TeachingRecordQuery): boolean {
  const payload = ensureRecord(event.payload);
  return matchesQuery(
    event.sessionId,
    {
      requestId: payload.requestId,
      lessonId: payload.lessonId,
      userId: payload.userId,
      eventType: event.eventType,
    },
    query,
  );
}

function matchesAudit(record: AuditRecord, query: TeachingRecordQuery): boolean {
  const context = ensureRecord(record.context);
  return matchesQuery(
    record.sessionId,
    {
      requestId: record.requestId,
      lessonId: context.lessonId,
      userId: record.userId,
    },
    query,
  );
}

function summarizeEvent(event: TeachingEvent): string {
  const payload = ensureRecord(event.payload);
  const commandType =
    typeof payload.commandType === "string"
      ? payload.commandType
      : typeof payload.failedCommandType === "string"
        ? payload.failedCommandType
        : null;
  const scoreResult = ensureRecord(payload.scoreResult);
  const questionId =
    typeof payload.questionId === "string" ? payload.questionId : undefined;

  if (typeof scoreResult.score === "number" && typeof scoreResult.maxScore === "number") {
    return `评分结果 ${scoreResult.score}/${scoreResult.maxScore}${questionId ? ` · ${questionId}` : ""}`;
  }

  if (commandType) {
    return `${event.eventType} · ${commandType}`;
  }

  return event.eventType;
}

function summarizeAudit(record: AuditRecord): string {
  return `${record.level.toUpperCase()} · ${record.action}`;
}

function summarizeSession(session: TeachingSession): string {
  return `${session.status} · ${session.lessonId}`;
}

function buildTimeline(
  sessions: readonly TeachingSession[],
  events: readonly TeachingEvent[],
  audits: readonly AuditRecord[],
): readonly TeachingTimelineEntry[] {
  const entries: TeachingTimelineEntry[] = [
    ...sessions.map((session) => ({
      entryId: `session:${session.sessionId}`,
      sessionId: session.sessionId,
      timestamp: session.updatedAt ?? session.createdAt,
      kind: "session" as const,
      summary: summarizeSession(session),
      session,
    })),
    ...events.map((event) => ({
      entryId: `event:${event.eventId}`,
      sessionId: event.sessionId,
      timestamp: event.occurredAt,
      kind: "event" as const,
      summary: summarizeEvent(event),
      event,
    })),
    ...audits.map((audit, index) => ({
      entryId: `audit:${audit.requestId ?? "no-request"}:${index}`,
      sessionId: audit.sessionId,
      timestamp: audit.occurredAt,
      kind: "audit" as const,
      summary: summarizeAudit(audit),
      audit,
    })),
  ];

  return entries.sort((left, right) => extractTimestamp(left.timestamp) - extractTimestamp(right.timestamp));
}

function extractScore(payload: Record<string, unknown>): { score: number; maxScore: number } | null {
  const scoreResult = ensureRecord(payload.scoreResult);
  if (typeof scoreResult.score === "number" && typeof scoreResult.maxScore === "number") {
    return {
      score: scoreResult.score,
      maxScore: scoreResult.maxScore,
    };
  }

  if (typeof payload.awardedPoints === "number" && typeof payload.maxPoints === "number") {
    return {
      score: payload.awardedPoints,
      maxScore: payload.maxPoints,
    };
  }

  return null;
}

function createSummary(
  sessions: readonly TeachingSession[],
  events: readonly TeachingEvent[],
  audits: readonly AuditRecord[],
): LearningRecordSummary {
  let correctCount = 0;
  let incorrectCount = 0;
  let completionCount = 0;
  let questionInteractionCount = 0;
  let commandCount = 0;
  let totalScore = 0;
  let totalMaxScore = 0;
  let latestScore: number | null = null;
  let scoredEventCount = 0;

  for (const event of events) {
    const payload = ensureRecord(event.payload);
    const score = extractScore(payload);

    if (score) {
      totalScore += score.score;
      totalMaxScore += score.maxScore;
      latestScore = score.score;
      scoredEventCount += 1;
    }

    const scoreResult = ensureRecord(payload.scoreResult);
    const isCorrect =
      typeof payload.isCorrect === "boolean"
        ? payload.isCorrect
        : typeof scoreResult.isCorrect === "boolean"
          ? Boolean(scoreResult.isCorrect)
          : null;
    if (isCorrect === true) {
      correctCount += 1;
    } else if (isCorrect === false) {
      incorrectCount += 1;
    }

    if (
      typeof payload.questionId === "string" ||
      event.componentId.includes("question") ||
      event.eventType.includes("question")
    ) {
      questionInteractionCount += 1;
    }

    if (event.eventType.includes("command")) {
      commandCount += 1;
    }

    if (event.eventType.includes("completed")) {
      completionCount += 1;
    }
  }

  const timestamps = [
    ...sessions.map((session) => session.updatedAt ?? session.createdAt),
    ...events.map((event) => event.occurredAt),
    ...audits.map((audit) => audit.occurredAt),
  ].filter((value): value is string => Boolean(value));
  timestamps.sort((left, right) => extractTimestamp(left) - extractTimestamp(right));

  return {
    sessionCount: sessions.length,
    eventCount: events.length,
    auditCount: audits.length,
    questionInteractionCount,
    commandCount,
    correctCount,
    incorrectCount,
    completionCount,
    lastActivityAt: timestamps.at(-1) ?? null,
    score:
      scoredEventCount > 0
        ? {
            maxScore: totalMaxScore,
            totalScore,
            averageScore: Number((totalScore / scoredEventCount).toFixed(4)),
            latestScore,
          }
        : null,
  };
}

export function queryTeachingReplayRecord(
  runtime: TeachingRuntimeRecordSource,
  query: TeachingRecordQuery = {},
): TeachingReplayRecord {
  const sessions = runtime.sessionStore.list().filter((session) => matchesSession(session, query));
  const events = runtime.eventBus.getHistory().filter((event) => matchesEvent(event, query));
  const audits = runtime.auditLogger.list().filter((record) => matchesAudit(record, query));
  const timeline = buildTimeline(sessions, events, audits);

  return {
    query,
    sessions,
    events,
    audits,
    timeline,
    summary: createSummary(sessions, events, audits),
  };
}

export function replayTeachingRecord(
  runtime: TeachingRuntimeRecordSource,
  query: TeachingRecordQuery = {},
  sink?: (event: TeachingEvent) => void,
): EventReplayResult {
  const record = queryTeachingReplayRecord(runtime, query);
  return runtime.eventBus.replay(record.events, sink);
}
