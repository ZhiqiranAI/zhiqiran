import { adpCertification } from "./certification.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { MockSnapshot } from "./mock-snapshot.server";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const points = Object.fromEntries(adpCertification.spec.points.map((p) =>
  [p.id, [...new Set(p.resources.map((r) => r.lessonId))]]));

export type MockHistoryEntry = {
  id: string;
  paper: "m1" | "m2";
  startedAt: string;
  repeated: boolean;
  seen: number;
};
type Performance = {
  id: string; label?: string; total: number; answered: number; correct: number; units: number; maximum: number;
};
type Result = {
  answered: number; scoreUnits: number; unitsPerPoint: number; maxUnits: number;
  elapsedSeconds: number; domains: Performance[]; types: Performance[];
};
export type MockReport = MockHistoryEntry & {
  blueprintRevision: number;
  deadline: string;
  closedAt: string | null;
  closeReason: MockSnapshot["closeReason"];
  validity: MockSnapshot["validity"];
  reviewAllowed: boolean;
} & Partial<Result>;
export type MockReview = {
  enrollmentId: string;
  favoriteLessonIds: string[];
  items: {
    position: number; stem: string; type: "single" | "multiple"; pointId: string;
    options: { id: string; text: string }[];
    answer: string[]; explanation: string; selected: string[]; correct: boolean; maxUnits: number;
    canDrill: boolean; lessonIds: string[];
  }[];
};
type Command = { action: "drill"; position: number; sessionId: string } |
  { action: "favorite"; position: number; lessonId: string; enabled: boolean };

function parseCommand(input: unknown): Command {
  const body = input as Partial<Command> | null;
  if (!body || typeof body.position !== "number" || !Number.isInteger(body.position) ||
      body.position < 1 || body.position > 60) throw new DataError("INVALID_REVIEW");
  const { position } = body;
  if (body.action === "drill" && Object.keys(body).length === 3 &&
      typeof body.sessionId === "string" && uuid.test(body.sessionId))
    return { action: "drill", position, sessionId: body.sessionId };
  if (body.action === "favorite" && Object.keys(body).length === 4 &&
      typeof body.lessonId === "string" && /^[a-z0-9][a-z0-9._-]{0,127}$/.test(body.lessonId) &&
      typeof body.enabled === "boolean")
    return { action: "favorite", position, lessonId: body.lessonId, enabled: body.enabled };
  throw new DataError("INVALID_REVIEW");
}

export async function mockReport(
  database: LearnDatabase, principal: Principal, id: string | null, review: boolean, input?: unknown,
) {
  if (id !== null && !uuid.test(id) || id === null && (review || input !== undefined))
    throw new DataError("INVALID_REVIEW");
  const command = input === undefined ? null : parseCommand(input);
  const data = await database.withIdentity(principal, "learner", async (c) => {
    const result = (await c.query<{ data: MockHistoryEntry[] | MockReport | MockReview | object | null }>(
      "SELECT public.learn_mock_report($1,$2,$3,$4,$5) data",
      [id, review, command && JSON.stringify(command), JSON.stringify(points), adpCertification.digest])).rows[0].data;
    if (result && command?.action === "drill")
      await c.query("SELECT public.learn_certification_drill($1)", [command.sessionId]);
    return result;
  });
  if (data === null) throw new DataError("ACCESS_DENIED");
  return data;
}
