// Only independent role-specific producer connections may instantiate this adapter.
// There is deliberately no Web route/management outcome writer.
import { resultContractSchema } from "../../../../packages/core/src/courses/prerequisites";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
export function createPrerequisiteResults(
  database: () => Promise<LearnDatabase>,
) {
  return {
    async record(principal: Principal, input: unknown) {
      const parsed = resultContractSchema.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_PREREQUISITE");
      const { kind, ...payload } = parsed.data;
      return (await database()).withIdentity(
        principal,
        kind === "submission" ? "learner" : "reviewer",
        async (c) =>
          (
            await c.query<{
              data: {
                receiptId: string;
                graphFingerprint: string;
                taskId: string;
                result: string;
              };
            }>(
              "SELECT public.learn_record_" + kind + "_result($1::jsonb)data",
              [JSON.stringify(payload)],
            )
          ).rows[0].data,
      );
    },
    async withdraw(principal: Principal, receiptId: string) {
      return (await database()).withIdentity(principal, "reviewer", (c) =>
        c.query("SELECT public.learn_prerequisite_withdraw($1)", [receiptId]),
      );
    },
  };
}
