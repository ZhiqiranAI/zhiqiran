import { blueprintCommand, mockBlueprint, type QuestionImpact } from "../../../../packages/core/src/courses/question-blueprint";
import { validateBlueprint, type BlueprintCandidate, type BlueprintSnapshot } from "./question-blueprint.server";
import {
  questionBankCommand, questionId, questionRow, type QuestionRow,
} from "../../../../packages/core/src/courses/question-bank";
import { adpCertification, registeredCertification, type CertificationInventory } from "./certification.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase, type SqlConnection } from "./platform/database.server";

type Summary = { id: string; revision: number; state: string; pool: QuestionRow["pool"] };
type Detail = Summary & { row: QuestionRow; specDigest: string };
type RowIssue = { row: number; field: string; code: string };
const points = new Set(adpCertification.spec.points.map((p) => p.id));
async function query<T>(c: SqlConnection, sql: string, args: unknown[]) {
  return (await c.query<{ data: T }>(sql, args)).rows[0].data;
}

export function createQuestionBank(database: () => Promise<LearnDatabase>) {
  async function manage<T>(p: Principal, subject: string, work: (c: SqlConnection) => Promise<T>) {
    return (await database()).withIdentity(p, "management", async (c) => {
      await c.query("SELECT public.learn_study_admin($1)", [subject]);
      if (subject !== adpCertification.spec.subjectId) throw new DataError("COURSE_NOT_FOUND");
      return work(c);
    });
  }
  async function list(c: SqlConnection, subject: string) {
    return query<Summary[]>(c, "SELECT public.learn_question_bank($1,NULL) data", [subject]);
  }
  async function detail(c: SqlConnection, subject: string, id: string) {
    const data = await query<Detail | null>(c, "SELECT public.learn_question_bank($1,$2) data", [subject, id]);
    if (!data) throw new DataError("COURSE_NOT_FOUND");
    return data;
  }
  return {
    read(p: Principal, subject: string, id: string | null) {
      return manage(p, subject, async (c) => {
        if (id !== null && !questionId.safeParse(id).success) throw new DataError("INVALID_REVIEW");
        return id ? detail(c, subject, id) : list(c, subject);
      });
    },
    readBlueprint(p: Principal, subject: string, revision: number | null = null) {
      return manage(p, subject, async (c) => {
        const result = await query<BlueprintSnapshot | null>(c, "SELECT public.learn_blueprint_read($1,$2) data", [subject, revision]);
        if (result && result.specDigest !== adpCertification.digest) result.state = "held";
        return result;
      });
    },
    readImpact(p: Principal, subject: string, id: string, revision: number) {
      return manage(p, subject, async (c) => {
        if (!questionId.safeParse(id).success || !Number.isSafeInteger(revision) || revision < 1)
          throw new DataError("INVALID_REVIEW");
        return query<QuestionImpact>(c, "SELECT public.learn_question_impact($1,$2,$3) data", [subject, id, revision]);
      });
    },
    writeBlueprint(p: Principal, subject: string, body: unknown) {
      return manage(p, subject, async (c) => {
        const parsed = blueprintCommand.safeParse(body);
        if (!parsed.success) throw new DataError("INVALID_REVIEW");
        const command = parsed.data;
        if (command.action === "retire_revision") {
          await c.query("SELECT public.learn_retire_question_revision($1,$2,$3)", [subject, command.ref.id, command.ref.revision]);
          return { state: "retired" };
        }
        if (command.action === "correct_revision") {
          return query<QuestionImpact>(c, "SELECT public.learn_question_correct($1,$2,$3,$4,$5) data",
            [subject, command.ref.id, command.ref.revision, command.correctionId, command.reason]);
        }
        const { practice, m1, m2 } = command.manifest;
        const digest = adpCertification.digest;
        const candidates = await query<BlueprintCandidate[]>(c, "SELECT public.learn_blueprint_candidates($1,$2,$3) data",
          [subject, JSON.stringify([...practice, ...m1, ...m2]), digest]);
        const manifest = validateBlueprint(command.manifest, candidates);
        const revision = await query<number>(c, "SELECT to_jsonb(public.learn_blueprint_publish($1,$2,$3,$4,$5)) data",
          [subject, command.expectedRevision, digest, JSON.stringify(manifest), JSON.stringify(mockBlueprint)]);
        return { revision };
      });
    },
    write(p: Principal, subject: string, body: unknown) {
      return manage(p, subject, async (c) => {
        const parsed = questionBankCommand.safeParse(body);
        if (!parsed.success) throw new DataError("INVALID_REVIEW");
        const cmd = parsed.data;
        const digest = adpCertification.digest;
        if ("rows" in cmd || "row" in cmd) {
          const rows = "rows" in cmd ? cmd.rows : [cmd.row];
          const expected = "expectedRevision" in cmd ? cmd.expectedRevision : null;
          const seen = new Set<string>();
          const stems = new Set<string>();
          const current = new Map((await list(c, subject)).map((x) => [x.id, x.revision]));
          const issues: RowIssue[] = [];
          const accepted: { row: number; question: QuestionRow }[] = [];
          rows.forEach((raw, index) => {
            const row = index + 1;
            const checked = questionRow.safeParse(raw);
            if (!checked.success) {
              issues.push(...checked.error.issues.map((i) => ({
                row, field: String(i.path[0] ?? "row"), code: "INVALID_FIELD",
              })));
              return;
            }
            const q = checked.data;
            if (seen.has(q.id)) issues.push({ row, field: "id", code: "DUPLICATE_ID" });
            if (stems.has(q.stem.toLowerCase())) issues.push({ row, field: "stem", code: "DUPLICATE_STEM" });
            if ((current.get(q.id) ?? null) !== expected)
              issues.push({ row, field: "id", code: "REVISION_CONFLICT" });
            if (!points.has(q.pointId)) issues.push({ row, field: "pointId", code: "UNKNOWN_POINT" });
            seen.add(q.id);
            stems.add(q.stem.toLowerCase());
            accepted.push({ row, question: q });
          });
          const questions = JSON.stringify(accepted.map((x) => x.question));
          const conflicting = await query<number[]>(c, "SELECT public.learn_question_stem_conflicts($1,$2) data",
            [subject, questions]);
          for (const index of conflicting) {
            issues.push({ row: accepted[index - 1].row, field: "stem", code: "DUPLICATE_STEM" });
          }
          issues.sort((a, b) => a.row - b.row);
          if (issues.length || cmd.action === "preview") return { issues, saved: [] };
          const saved = await query<Summary[]>(c, "SELECT public.learn_question_write($1,$2,$3,$4) data",
            [subject, questions, expected, digest]);
          return { issues, saved };
        }
        let sourceDigest: string | null = null;
        if (cmd.action === "publish") {
          const q = await detail(c, subject, cmd.id);
          const inventory = await query<CertificationInventory>(
            c, "SELECT public.learn_certification_inventory($1) data", [subject],
          );
          const mapping = registeredCertification(inventory);
          if (!points.has(q.row.pointId) || mapping.gaps.some((gap) => gap.pointId === q.row.pointId))
            throw new DataError("DATA_CONFLICT");
          sourceDigest = mapping.sourceDigest;
        }
        return query<Summary>(c, "SELECT public.learn_question_transition($1,$2,$3,$4) data",
          [subject, JSON.stringify(cmd), digest, sourceDigest]);
      });
    },
    async practice(p: Principal, subject: string, context: unknown) {
      return (await database()).withIdentity(p, "learner", (c) =>
        query(c, "SELECT public.learn_practice_questions($1,$2,$3) data",
          [subject, JSON.stringify(context), adpCertification.digest]),
      );
    },
  };
}
