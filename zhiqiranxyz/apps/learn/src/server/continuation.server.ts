import {
  continuationCommandSchema,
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
    async read(p: Principal, subject: string, enrollment: string) {
      return (await identity(
        p,
        "learner",
        "SELECT public.learn_continuation_read($1,$2)data",
        [subject, enrollment],
      )) as ContinuationView;
    },
    async save(
      p: Principal,
      subject: string,
      enrollment: string,
      input: unknown,
    ) {
      const v = continuationCommandSchema.safeParse(input);
      if (!v.success) throw new DataError("INVALID_CONTINUATION");
      return (await identity(
        p,
        "learner",
        "SELECT public.learn_continuation_save($1,$2,$3::jsonb)data",
        [subject, enrollment, JSON.stringify(v.data)],
      )) as {
        lessonId: string;
        revision: number;
        savedAt: string;
        replayed?: boolean;
      };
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
