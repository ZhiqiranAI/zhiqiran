import { practiceCommand, practiceReviewCommand, type PracticeReport } from "../../../../packages/core/src/courses/practice-session";
import { selfStudyContext } from "../../../../packages/core/src/courses/study";
import { adpCertification } from "./certification.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";

export function createPracticeSessions(database: () => Promise<LearnDatabase>) {
  return async (p: Principal, subject: string, context: unknown, id: string | null, input?: unknown) => {
    const parsedContext = selfStudyContext.safeParse(context);
    if (subject !== adpCertification.spec.subjectId || !parsedContext.success ||
        (id !== null && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))) {
      throw new DataError("ACCESS_DENIED");
    }
    const cmd = input === undefined ? null : practiceCommand.safeParse(input);
    if (cmd && !cmd.success) throw new DataError("INVALID_REVIEW");
    const command = cmd?.data ?? null;
    let points: string[] = [];
    if (command?.action === "start") {
      const { mode, target } = command;
      points = adpCertification.spec.points.filter((point) =>
        mode === "chapter" ? point.resources.some((ref) => ref.lessonId === target)
          : mode === "focused" && point.id === target).map((point) => point.id);
      if (mode === "chapter" || mode === "focused") {
        if (!points.length) throw new DataError("INVALID_REVIEW");
      } else if (target !== null) throw new DataError("INVALID_REVIEW");
    }
    return (await database()).withIdentity(p, "learner", async (c) =>
      (await c.query<{ data: unknown }>(
        "SELECT public.learn_practice_session($1,$2,$3,$4,$5,$6) data",
        [subject, JSON.stringify(parsedContext.data), command?.sessionId ?? id,
          command === null ? null : JSON.stringify(command), JSON.stringify(points), adpCertification.digest],
      )).rows[0].data,
    );
  };
}

type ReportItem = { pointId: string; answered: boolean; correct: boolean | null; seen: boolean };
type ReportInput = Pick<PracticeReport, "mode" | "answered" | "total" | "elapsedSeconds" | "first"> & {
  items: ReportItem[];
  lessons: { lessonId: string; allowed: boolean }[];
};

export async function readPracticeReport(
  database: LearnDatabase, p: Principal, subject: string, context: unknown, id: string | null,
): Promise<PracticeReport> {
  const scope = selfStudyContext.safeParse(context);
  if (subject !== adpCertification.spec.subjectId || !scope.success ||
      !id || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    throw new DataError("ACCESS_DENIED");
  }
  const data = await database.withIdentity(p, "learner", async (c) =>
    (await c.query<{ data: ReportInput }>("SELECT public.learn_practice_report($1,$2,$3) data",
      [subject, JSON.stringify(scope.data), id])).rows[0].data);
  const { items, lessons, ...summary } = data;
  const allowed = new Set(lessons.filter((l) => l.allowed).map((l) => l.lessonId));
  const spec = adpCertification.spec;
  function summarize(id: string, label: string, rows: ReportItem[]) {
    const answered = rows.filter((item) => item.answered);
    const scored = answered.filter((item) => item.correct !== null);
    return {
      id, label, answered: answered.length,
      correct: scored.length ? scored.filter((item) => item.correct).length : null,
      seenAnswered: answered.filter((item) => item.seen).length,
      sufficient: scored.filter((item) => !item.seen).length >= 3,
    };
  }
  return {
    ...summary,
    seen: items.filter((item) => item.seen).length,
    domains: spec.domains.map((domain) => {
      const points = new Set(spec.points.filter((point) => point.domain === domain.id).map((point) => point.id));
      return summarize(domain.id, domain.label, items.filter((item) => points.has(item.pointId)));
    }),
    points: spec.points.map((point) => ({
      ...summarize(point.id, point.label, items.filter((item) => item.pointId === point.id)),
      lessonIds: [...new Set(point.resources.map((ref) => ref.lessonId).filter((id) => allowed.has(id)))],
    })),
  };
}

export async function practiceReview(
  database: LearnDatabase, p: Principal, subject: string, context: unknown, input: unknown,
) {
  const scope = selfStudyContext.safeParse(context);
  const command = practiceReviewCommand.safeParse(input);
  if (subject !== adpCertification.spec.subjectId || !scope.success) throw new DataError("ACCESS_DENIED");
  if (!command.success) throw new DataError("INVALID_REVIEW");
  return database.withIdentity(p, "learner", async (c) => {
    const result = (await c.query<{ data: unknown }>("SELECT public.learn_practice_review($1,$2,$3,$4,$5) data",
      [subject, JSON.stringify(scope.data), JSON.stringify(command.data),
        JSON.stringify(adpCertification.spec.points.map((point) => point.id)), adpCertification.digest])).rows[0].data;
    if ("action" in command.data && command.data.action === "drill")
      await c.query("SELECT public.learn_certification_drill($1)", [command.data.sessionId]);
    return result;
  });
}
