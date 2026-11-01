import {
  prerequisiteSaveSchema,
  validateGraph,
  type PrerequisiteView,
  type PrerequisiteGraph,
} from "../../../../packages/core/src/courses/prerequisites";
import { selfStudyContext } from "../../../../packages/core/src/courses/study";
import {
  DataError,
  type LearnDatabase,
  type SqlConnection,
} from "./platform/database.server";
import type { Principal } from "./auth.server";
export type PrerequisiteAdmin = {
  subjectId: string;
  sourceDigest: string;
  lessons: { id: string; title: string; blocks: string[] }[];
  offerings: {
    id: string;
    revision: number;
    state: string | null;
    graph: PrerequisiteGraph | null;
  }[];
};
export async function prerequisiteView(
  c: SqlConnection,
  subject: string,
  context: unknown,
): Promise<PrerequisiteView> {
  const parsed = selfStudyContext.safeParse(context);
  if (!parsed.success) throw new DataError("ACCESS_DENIED");
  const data = (
    await c.query<{ data: PrerequisiteView }>(
      "SELECT public.learn_prerequisite_view($1,$2::jsonb)data",
      [subject, JSON.stringify(parsed.data)],
    )
  ).rows[0].data;
  return {
    ...data,
    tasks: data.tasks.map((t) => ({
      ...t,
      url:
        "/api/learner/courses/" +
        encodeURIComponent(subject) +
        "/prerequisites/tasks/" +
        encodeURIComponent(t.id) +
        "?context=" +
        encodeURIComponent(JSON.stringify(parsed.data)) +
        "&v=" +
        data.fingerprint,
    })),
  };
}
export function createPrerequisites(database: () => Promise<LearnDatabase>) {
  return {
    async admin(principal: Principal, subject: string) {
      return (await database()).withIdentity(
        principal,
        "management",
        async (c) =>
          (
            await c.query<{ data: PrerequisiteAdmin }>(
              "SELECT public.learn_prerequisite_admin($1)data",
              [subject],
            )
          ).rows[0].data,
      );
    },
    async save(principal: Principal, subject: string, input: unknown) {
      const parsed = prerequisiteSaveSchema.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_PREREQUISITE");
      try {
        validateGraph(parsed.data.graph);
      } catch {
        throw new DataError("INVALID_PREREQUISITE");
      }
      return (await database()).withIdentity(
        principal,
        "management",
        async (c) =>
          (
            await c.query<{ data: { revision: number; fingerprint: string } }>(
              "SELECT public.learn_prerequisite_apply($1,$2::jsonb)data",
              [subject, JSON.stringify(parsed.data)],
            )
          ).rows[0].data,
      );
    },
    async view(principal: Principal, subject: string, context: unknown) {
      return (await database()).withIdentity(principal, "learner", (c) =>
        prerequisiteView(c, subject, context),
      );
    },
    async task(
      principal: Principal,
      subject: string,
      task: string,
      context: unknown,
      fingerprint: string,
    ) {
      return (await database()).withIdentity(
        principal,
        "learner",
        async (c) => {
          const v = await prerequisiteView(c, subject, context);
          if (v.status !== "ready" || v.fingerprint !== fingerprint)
            throw new DataError("ACCESS_DENIED");
          return (
            await c.query<{
              data: {
                task: PrerequisiteGraph["tasks"][number];
                requiredResult: string;
                workflow: string;
              };
            }>("SELECT public.learn_prerequisite_task($1,$2,$3::jsonb)data", [
              subject,
              task,
              JSON.stringify(selfStudyContext.parse(context)),
            ])
          ).rows[0].data;
        },
      );
    },
  };
}
