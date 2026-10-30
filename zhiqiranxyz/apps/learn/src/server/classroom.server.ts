import { randomUUID } from "node:crypto";
import {
  classroomCommandSchema,
  classroomReadSchema,
  type ClassroomContext,
  type SessionMaterials,
} from "@zhiqiranxyz/core/courses/classroom";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
const validateClass = (id: string) => {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(id))
    throw new DataError("INVALID_CLASSROOM");
};
export async function classroomContext(
  db: LearnDatabase,
  principal: Principal,
  classId: string,
): Promise<ClassroomContext> {
  validateClass(classId);
  return db.withIdentity(
    principal,
    "teacher",
    async (c) =>
      (
        await c.query<{ data: ClassroomContext }>(
          "SELECT public.learn_classroom_context($1) AS data",
          [classId],
        )
      ).rows[0].data,
  );
}
export async function classroomCommand(
  db: LearnDatabase,
  principal: Principal,
  classId: string,
  input: unknown,
) {
  validateClass(classId);
  const parsed = classroomCommandSchema.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_CLASSROOM");
  return db.withIdentity(
    principal,
    "teacher",
    async (c) =>
      (
        await c.query<{
          data: {
            revision: number;
            sessionId: string;
            requestId: string;
            bindingIds: string[];
          };
        }>(
          parsed.data.action === "record_checkpoint"
            ? "SELECT public.learn_record_checkpoint($1,$2::jsonb,$3) AS data"
            : parsed.data.action === "record_offline"
              ? "SELECT public.learn_record_offline_delivery($1,$2::jsonb,$3) AS data"
              : "SELECT public.learn_classroom_command($1,$2::jsonb,$3) AS data",
          [
            classId,
            JSON.stringify(parsed.data),
            (parsed.data.action === "record_offline"
              ? "offline."
              : "session.") + randomUUID(),
          ],
        )
      ).rows[0].data,
  );
}
export async function sessionMaterials(
  db: LearnDatabase,
  principal: Principal,
  input: unknown,
): Promise<SessionMaterials> {
  const parsed = classroomReadSchema.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_CLASSROOM");
  const { sessionId, ...context } = parsed.data;
  return db.withIdentity(
    principal,
    "learner",
    async (c) =>
      (
        await c.query<{ data: SessionMaterials }>(
          "SELECT public.learn_session_materials($1::jsonb) AS data",
          [
            JSON.stringify({
              ...context,
              kind: "cohort",
              teachingSessionId: sessionId,
            }),
          ],
        )
      ).rows[0].data,
  );
}
