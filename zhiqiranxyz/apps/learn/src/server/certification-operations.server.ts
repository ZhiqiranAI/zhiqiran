import { feedbackId, learnerFeedbackCommand, manageFeedbackCommand } from "../../../../packages/core/src/courses/certification-operations";
import type { Principal } from "./auth.server";
import { adpCertification } from "./certification.server";
import { DataError, type LearnDatabase } from "./platform/database.server";

export async function certificationOperations(
  db: LearnDatabase, principal: Principal, surface: "learner" | "manage",
  subject: string, id: string | null, input?: unknown,
) {
  if (subject !== adpCertification.spec.subjectId) throw new DataError("ACCESS_DENIED");
  if (id !== null && !feedbackId.safeParse(id).success) throw new DataError("INVALID_REVIEW");
  const command = input === undefined ? null :
    (surface === "manage" ? manageFeedbackCommand : learnerFeedbackCommand).safeParse(input);
  if (command && !command.success) throw new DataError("INVALID_REVIEW");
  const result = await db.withIdentity(principal, surface === "manage" ? "management" : "learner", async (c) =>
    (await c.query<{ data: unknown }>("SELECT public.learn_question_feedback_command($1,$2,$3,$4) data",
      [subject, command?.data.id ?? id, command ? JSON.stringify(command.data) : null, adpCertification.digest])).rows[0].data);
  if (result === null) throw new DataError("ACCESS_DENIED");
  return result;
}
