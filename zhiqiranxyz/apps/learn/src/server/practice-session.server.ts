import { practiceCommand } from "../../../../packages/core/src/courses/practice-session";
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
