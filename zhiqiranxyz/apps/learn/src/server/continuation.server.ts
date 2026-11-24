import {
  continuationSessionCommandSchema,
  type ContinuationSession,
  type ContinuationRequest,
  type ContinuationAcknowledgement,
  completionPolicySchema,
  type ContinuationView,
  type CompletionAdmin,
} from "../../../../packages/core/src/courses/continuation";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
export function createContinuation(database: () => Promise<LearnDatabase>) {
  const identity = (
    p: Principal,
    surface: "learner" | "management",
    sql: string,
    args: unknown[],
  ) =>
    database().then((db) =>
      db.withIdentity(
        p,
        surface,
        async (c) => (await c.query<{ data: unknown }>(sql, args)).rows[0].data,
      ),
    );
  return {
    async read(
      p: Principal,
      subject: string,
      enrollment: string,
      lesson: string | null = null,
    ) {
      return (await database()).withIdentity(p, "learner", async (c) => {
        const data = (
          await c.query<{ data: ContinuationView }>(
            "SELECT public.learn_continuation_read($1,$2)data",
            [subject, enrollment],
          )
        ).rows[0].data;
        if (lesson !== null)
          data.lessons = data.lessons.filter(
            (item) => item.lessonId === lesson,
          );
        data.session = (
          await c.query<{ data: ContinuationSession }>(
            "SELECT public.learn_continuation_session($1,$2)data",
            [subject, enrollment],
          )
        ).rows[0].data;
        return data;
      });
    },
    async request(
      p: Principal,
      subject: string,
      enrollment: string,
      requestId: string,
    ) {
      return (await identity(
        p,
        "learner",
        "SELECT public.learn_continuation_request($1,$2,$3)data",
        [subject, enrollment, requestId],
      )) as ContinuationRequest;
    },

    async save(
      p: Principal,
      subject: string,
      enrollment: string,
      input: unknown,
    ) {
      const v = continuationSessionCommandSchema.safeParse(input);
      if (!v.success) throw new DataError("INVALID_CONTINUATION");
      return (await identity(
        p,
        "learner",
        "SELECT public.learn_continuation_command($1,$2,$3::jsonb)data",
        [subject, enrollment, JSON.stringify(v.data)],
      )) as ContinuationAcknowledgement;
    },
    async admin(p: Principal, subject: string) {
      return (await identity(
        p,
        "management",
        "SELECT public.learn_completion_admin($1)data",
        [subject],
      )) as CompletionAdmin;
    },
    async policy(p: Principal, subject: string, input: unknown) {
      const v = completionPolicySchema.safeParse(input);
      if (!v.success) throw new DataError("INVALID_CONTINUATION");
      return await identity(
        p,
        "management",
        "SELECT public.learn_completion_apply($1,$2::jsonb)data",
        [subject, JSON.stringify(v.data)],
      );
    },
  };
}
