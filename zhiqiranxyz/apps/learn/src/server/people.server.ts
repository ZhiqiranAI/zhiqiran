import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  peopleCommandSchema,
  type PeopleIndex,
  type Invitation,
  type MyClasses,
} from "@zhiqiranxyz/core/courses/people";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
export const invitationHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function peopleIndex(
  db: LearnDatabase,
  principal: Principal,
): Promise<PeopleIndex> {
  return db.withIdentity(
    principal,
    "management",
    async (c) =>
      (
        await c.query<{ data: PeopleIndex }>(
          "SELECT public.learn_people_index() AS data",
        )
      ).rows[0].data,
  );
}
export async function peopleCommand(
  db: LearnDatabase,
  principal: Principal,
  input: unknown,
) {
  const parsed = peopleCommandSchema.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_PEOPLE");
  const command = parsed.data;
  const token =
    command.action === "invite" ? randomBytes(32).toString("hex") : null;
  const result = await db.withIdentity(
    principal,
    "management",
    async (c) =>
      (
        await c.query<{
          data: { revision: number; invitationId: string | null };
        }>("SELECT public.learn_people_command($1::jsonb,$2,$3) AS data", [
          JSON.stringify(command),
          randomUUID(),
          token ? invitationHash(token) : null,
        ])
      ).rows[0].data,
  );
  // Plaintext capability exists only in this response. No email or external delivery.
  return {
    ...result,
    ...(token ? { invitationPath: "/invitations/" + token } : {}),
  };
}
export async function invitation(
  db: LearnDatabase,
  principal: Principal,
  token: string,
  accept = false,
): Promise<Invitation> {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new DataError("INVALID_PEOPLE");
  return db.withIdentity(
    principal,
    "learner",
    async (c) =>
      (
        await c.query<{ data: Invitation }>(
          "SELECT public.learn_invitation($1,$2) AS data",
          [invitationHash(token), accept],
        )
      ).rows[0].data,
  );
}
export async function myClasses(
  db: LearnDatabase,
  principal: Principal,
  surface: "learner" | "teacher",
): Promise<MyClasses> {
  return db.withIdentity(
    principal,
    surface,
    async (c) =>
      (
        await c.query<{ data: MyClasses }>(
          "SELECT public.learn_my_classes() AS data",
        )
      ).rows[0].data,
  );
}
