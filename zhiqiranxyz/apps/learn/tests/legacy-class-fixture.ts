// Test setup for replaying immutable pre-cutover database snapshots.
import { randomUUID } from "node:crypto";
import type { Principal } from "../src/server/auth.server";
import type { LearnDatabase } from "../src/server/platform/database.server";

export async function classroomContext(db: LearnDatabase, principal: Principal, classId: string) {
  return db.withIdentity(principal, "teacher", async (connection) => (
    await connection.query<{ data: { revision: number; policyFingerprint: string } }>(
      "SELECT public.learn_classroom_context($1) AS data", [classId],
    )
  ).rows[0].data);
}

export async function classroomCommand(db: LearnDatabase, principal: Principal, classId: string, input: unknown) {
  return db.withIdentity(principal, "teacher", async (connection) => (
    await connection.query<{ data: { sessionId: string } }>(
      "SELECT public.learn_classroom_command($1,$2::jsonb,$3) AS data",
      [classId, JSON.stringify(input), "session." + randomUUID()],
    )
  ).rows[0].data);
}
