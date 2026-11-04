import {
  assessmentRemediationCommand,
  assessmentSourceId,
  type AssessmentPlan,
  type AssessmentSuggestions,
} from "../../../../packages/core/src/courses/assessment-remediation";
import { adpCertification } from "./certification.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";

const mapping = JSON.stringify(Object.fromEntries(adpCertification.spec.points.map(
  ({ id, label, resources }) => [id, { label, resources }],
)));

export async function assessmentRemediation(
  database: LearnDatabase, principal: Principal, source: string | null, input?: unknown,
) {
  if (source !== null && !assessmentSourceId.safeParse(source).success) throw new DataError("INVALID_REVIEW");
  const command = input === undefined ? null : assessmentRemediationCommand.safeParse(input);
  if (command && (!command.success || source !== null)) throw new DataError("INVALID_REVIEW");
  const body = command?.data;
  const sourceId = body && "sourceId" in body ? body.sourceId : source;
  const data = await database.withIdentity(principal, "learner", async (c) =>
    (await c.query<{ data: AssessmentPlan[] | AssessmentSuggestions | AssessmentPlan |
      { conflict: true } | { sessionId: string; enrollmentId: string } }>(
      "SELECT public.learn_assessment_remediation($1,$2,$3,$4) data",
      [sourceId, body ? JSON.stringify(body) : null, mapping, adpCertification.digest])).rows[0].data);
  if ("conflict" in data) throw new DataError("DATA_CONFLICT");
  return data;
}
