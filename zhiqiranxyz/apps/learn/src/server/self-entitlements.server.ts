import { randomUUID } from "node:crypto";
import {
  selfClaimSchema,
  selfCommandSchema,
  type SelfIndex,
} from "../../../../packages/core/src/courses/self-entitlements";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
export async function selfIndex(
  db: LearnDatabase,
  principal: Principal,
  manage = false,
): Promise<SelfIndex> {
  return db.withIdentity(
    principal,
    manage ? "management" : "learner",
    async (c) =>
      (
        await c.query<{ data: SelfIndex }>(
          "SELECT public.learn_self_index($1) data",
          [manage],
        )
      ).rows[0].data,
  );
}
export async function claimSelf(
  db: LearnDatabase,
  principal: Principal,
  input: unknown,
) {
  const value = selfClaimSchema.safeParse(input);
  if (!value.success) throw new DataError("INVALID_SELF");
  return db.withIdentity(
    principal,
    "learner",
    async (c) =>
      (
        await c.query<{
          data: {
            enrollmentId: string;
            revision: number;
            validFrom: string;
            validUntil: string;
          };
        }>("SELECT public.learn_self_claim($1,$2,$3) data", [
          value.data.offeringId,
          value.data.expectedPolicyRevision,
          randomUUID(),
        ])
      ).rows[0].data,
  );
}
export async function commandSelf(
  db: LearnDatabase,
  principal: Principal,
  input: unknown,
) {
  const value = selfCommandSchema.safeParse(input);
  if (!value.success) throw new DataError("INVALID_SELF");
  return db.withIdentity(
    principal,
    "management",
    async (c) =>
      (
        await c.query<{
          data: {
            enrollmentId?: string;
            revision?: number;
            policyRevision?: number;
            replayed?: boolean;
          };
        }>("SELECT public.learn_self_command($1::jsonb,$2) data", [
          JSON.stringify(value.data),
          randomUUID(),
        ])
      ).rows[0].data,
  );
}
