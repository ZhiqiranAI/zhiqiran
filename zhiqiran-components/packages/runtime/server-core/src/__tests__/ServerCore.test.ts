import { describe, expect, it } from "vitest";

import { createMemoryAuditLogger } from "@zhiqiran/observability";
import type { TeachingEvent } from "@zhiqiran/protocol";

import {
  createMemoryEventBus,
  createMemorySessionStore,
  createServerCoreDescriptor,
  createServerRuntime,
  getServerRuntimeState,
  queryTeachingReplayRecord,
  replayTeachingRecord,
} from "../index";

function createSampleEvent(eventId: string): TeachingEvent {
  return {
    eventId,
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
  };
}

describe("ServerCore", () => {
  it("stores and lists sessions in memory", () => {
    const store = createMemorySessionStore();

    store.save({
      sessionId: "session-1",
      lessonId: "lesson-1",
      userId: "user-1",
      status: "active",
      createdAt: "2026-06-17T10:00:00.000Z",
      updatedAt: "2026-06-17T10:00:00.000Z",
      metadata: { sceneType: "basic-canvas" },
    });

    expect(store.get("session-1")).toMatchObject({
      lessonId: "lesson-1",
      status: "active",
    });
    expect(store.list()).toHaveLength(1);
  });

  it("publishes, filters and replays teaching events", () => {
    const bus = createMemoryEventBus();
    const received: TeachingEvent[] = [];

    const unsubscribe = bus.subscribe({
      handlerId: "history-listener",
      eventType: "runtime.command.executed",
      handle(event) {
        received.push(event);
      },
    });

    bus.publish(createSampleEvent("event-1"));
    bus.publish({
      ...createSampleEvent("event-2"),
      componentId: "demo-geometry-board",
    });

    expect(received).toHaveLength(2);
    expect(
      bus.getHistory({
        componentId: "demo-geometry-board",
      }),
    ).toHaveLength(1);

    unsubscribe();

    const replayed: TeachingEvent[] = [];
    const replayResult = bus.replay(bus.getHistory(), (event) => {
      replayed.push(event);
    });

    expect(replayResult).toEqual({
      replayedCount: 2,
      deliveredCount: 2,
    });
    expect(replayed.map((event) => event.eventId)).toEqual(["event-1", "event-2"]);
  });

  it("records audit logs with request context", () => {
    const logger = createMemoryAuditLogger({
      now: () => "2026-06-17T10:00:00.000Z",
    });

    logger.info("accepted command", {
      requestId: "req-1",
      sessionId: "session-1",
      userId: "user-1",
      bizModule: "ai-gateway",
      action: "dispatch",
    });
    logger.warn("rejected command", {
      requestId: "req-2",
      bizModule: "ai-gateway",
      action: "reject",
      context: {
        reason: "duplicate idempotency key",
      },
    });

    expect(logger.list()).toEqual([
      expect.objectContaining({
        level: "info",
        requestId: "req-1",
      }),
      expect.objectContaining({
        level: "warn",
        action: "reject",
      }),
    ]);
  });

  it("creates a runtime bundle with observable descriptor", () => {
    const runtime = createServerRuntime({
      initialSessions: [
        {
          sessionId: "session-1",
          lessonId: "lesson-1",
          userId: "user-1",
          status: "active",
          createdAt: "2026-06-17T10:00:00.000Z",
          updatedAt: "2026-06-17T10:00:00.000Z",
        },
      ],
      now: () => "2026-06-17T10:00:00.000Z",
    });

    runtime.eventBus.publish(createSampleEvent("event-1"));
    runtime.auditLogger.info("runtime initialized");

    expect(createServerCoreDescriptor(runtime)).toEqual({
      sessionCount: 1,
      eventCount: 1,
      auditCount: 1,
    });
    expect(getServerRuntimeState(runtime)).toEqual({
      sessionCount: 1,
      eventCount: 1,
      subscriberCount: 0,
      auditCount: 1,
    });
  });

  it("builds replay timeline and learning record summaries from sessions, events and scoring payloads", () => {
    const runtime = createServerRuntime({
      initialSessions: [
        {
          sessionId: "session-lesson-1",
          lessonId: "lesson-1",
          userId: "student-1",
          status: "completed",
          createdAt: "2026-06-17T10:00:00.000Z",
          updatedAt: "2026-06-17T10:05:00.000Z",
          metadata: {
            requestId: "request-lesson-1",
          },
        },
      ],
      now: () => "2026-06-17T10:05:30.000Z",
    });

    runtime.eventBus.publish({
      eventId: "event-score-1",
      sessionId: "session-lesson-1",
      componentId: "numeric-input-question-1",
      eventType: "question.submitted",
      payload: {
        requestId: "request-lesson-1",
        lessonId: "lesson-1",
        userId: "student-1",
        questionId: "question-1",
        scoreResult: {
          score: 1,
          maxScore: 1,
          isCorrect: true,
        },
      },
      occurredAt: "2026-06-17T10:01:00.000Z",
      actor: {
        actorId: "student-1",
        actorType: "student",
      },
    });
    runtime.eventBus.publish({
      eventId: "event-command-1",
      sessionId: "session-lesson-1",
      componentId: "demo-math-canvas",
      eventType: "runtime.command.executed",
      payload: {
        requestId: "request-lesson-1",
        lessonId: "lesson-1",
        userId: "student-1",
        commandType: "resize_canvas",
      },
      occurredAt: "2026-06-17T10:02:00.000Z",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
    });
    runtime.auditLogger.info("accepted command", {
      requestId: "request-lesson-1",
      sessionId: "session-lesson-1",
      userId: "student-1",
      bizModule: "playground",
      action: "dispatch",
      context: {
        lessonId: "lesson-1",
      },
    });

    const record = queryTeachingReplayRecord(runtime, {
      sessionId: "session-lesson-1",
      lessonId: "lesson-1",
      requestId: "request-lesson-1",
      userId: "student-1",
    });
    const replayedIds: string[] = [];
    const replayResult = replayTeachingRecord(
      runtime,
      {
        sessionId: "session-lesson-1",
      },
      (event) => {
        replayedIds.push(event.eventId);
      },
    );

    expect(record.timeline.map((entry) => entry.kind)).toEqual([
      "event",
      "event",
      "session",
      "audit",
    ]);
    expect(record.summary).toEqual({
      sessionCount: 1,
      eventCount: 2,
      auditCount: 1,
      questionInteractionCount: 1,
      commandCount: 1,
      correctCount: 1,
      incorrectCount: 0,
      completionCount: 0,
      lastActivityAt: "2026-06-17T10:05:30.000Z",
      score: {
        maxScore: 1,
        totalScore: 1,
        averageScore: 1,
        latestScore: 1,
      },
    });
    expect(replayResult).toEqual({
      replayedCount: 2,
      deliveredCount: 2,
    });
    expect(replayedIds).toEqual(["event-score-1", "event-command-1"]);
  });
});
