/**
 * 事件发起方。
 */
export interface TeachingActor {
    readonly actorId: string;
    readonly actorType: "student" | "teacher" | "system";
}
/**
 * 统一教学事件。
 */
export interface TeachingEvent<TPayload = Record<string, unknown>> {
    readonly eventId: string;
    readonly sessionId: string;
    readonly componentId: string;
    readonly elementId?: string;
    readonly eventType: string;
    readonly payload: TPayload;
    readonly occurredAt: string;
    readonly actor: TeachingActor;
}
//# sourceMappingURL=teaching-event.d.ts.map