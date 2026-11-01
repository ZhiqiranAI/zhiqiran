import {
  personalGoalCommandSchema,
  type GoalIndex,
  type GoalDetail,
} from "../../../../packages/core/src/courses/personal-goals";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { Principal } from "./auth.server";
export function createPersonalGoals(database: () => Promise<LearnDatabase>) {
  return {
    async index(p: Principal, before: string | null = null) {
      if (before !== null && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(before))
        throw new DataError("INVALID_GOAL");
      return (await database()).withIdentity(
        p,
        "learner",
        async (c) =>
          (
            await c.query<{ data: GoalIndex }>(
              "SELECT public.learn_goal_index($1)data",
              [before],
            )
          ).rows[0].data,
      );
    },
    async detail(p: Principal, id: string, before: number | null = null) {
      if (
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(id) ||
        (before !== null && (!Number.isSafeInteger(before) || before <= 0))
      )
        throw new DataError("INVALID_GOAL");
      return (await database()).withIdentity(
        p,
        "learner",
        async (c) =>
          (
            await c.query<{ data: GoalDetail }>(
              "SELECT public.learn_goal_detail($1,$2)data",
              [id, before],
            )
          ).rows[0].data,
      );
    },
    async command(p: Principal, input: unknown) {
      const parsed = personalGoalCommandSchema.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_GOAL");
      return (await database()).withIdentity(
        p,
        "learner",
        async (c) =>
          (
            await c.query<{
              data: {
                goalId: string;
                revision: number;
                baselineId?: string;
                replayed?: boolean;
              };
            }>("SELECT public.learn_goal_command($1::jsonb)data", [
              JSON.stringify(parsed.data),
            ])
          ).rows[0].data,
      );
    },
  };
}
