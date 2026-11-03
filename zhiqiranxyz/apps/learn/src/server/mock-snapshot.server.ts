import { mockBlueprint } from "../../../../packages/core/src/courses/question-blueprint";
import { selfStudyContext } from "../../../../packages/core/src/courses/study";
import { adpCertification } from "./certification.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";

type Catalog = { id: string; pointId: string; type: "single" | "multiple" }[];
type SnapshotFields = {
  id: string | null;
  paper: "m1" | "m2";
  blueprintRevision: number;
  canStart: boolean;
  seen: number;
  startedAt: string | null;
  deadline: string | null;
  questions: { position: number; type: "single" | "multiple"; stem: string;
    options: { id: string; text: string }[] }[] | null;
};
export type MockSnapshot = SnapshotFields & {
  rules: typeof mockBlueprint;
  domains: { id: string; label: string; single: number; multiple: number; count: number; points: number }[];
};
type StoredSnapshot = SnapshotFields & {
  catalog: Catalog;
  rules: typeof mockBlueprint & { pointDomains: Record<string, string>; domainOrder: typeof domainOrder };
};
const pointDomains = Object.fromEntries(adpCertification.spec.points.map((point) => [point.id, point.domain]));
const domainOrder = adpCertification.spec.domains.map(({ id, label }) => ({ id, label }));
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function readMockSnapshot(
  database: LearnDatabase, p: Principal, subject: string, context: unknown,
  paper: string | null, id: string | null, expected: number | null = null,
): Promise<MockSnapshot> {
  const scope = selfStudyContext.safeParse(context);
  if (!scope.success || subject !== adpCertification.spec.subjectId) throw new DataError("ACCESS_DENIED");
  if ((id !== null && !uuid.test(id)) ||
      (paper !== "m1" && paper !== "m2" && !(id !== null && paper === null)) ||
      (id && paper && (!Number.isSafeInteger(expected) || expected! < 1))) {
    throw new DataError("INVALID_REVIEW");
  }
  return database.withIdentity(p, "learner", async (c) => {
    const { catalog, rules: storedRules, ...snapshot } = (await c.query<{ data: StoredSnapshot }>(
      "SELECT public.learn_mock_snapshot($1,$2,$3,$4,$5,$6,$7) data",
      [subject, JSON.stringify(scope.data), id, paper, JSON.stringify({ ...mockBlueprint, pointDomains, domainOrder }), adpCertification.digest, expected],
    )).rows[0].data;
    const { pointDomains: frozenPoints, domainOrder: frozenOrder, ...rules } = storedRules;
    const domains = frozenOrder.map(({ id, label }) => {
      const [single, multiple] = rules.domains[id as keyof typeof rules.domains];
      const rows = catalog.filter((row) => frozenPoints[row.pointId] === id);
      if (rows.length !== single + multiple ||
          rows.filter((row) => row.type === "single").length !== single ||
          rows.filter((row) => row.type === "multiple").length !== multiple) throw new DataError("DATA_CONFLICT");
      return { id, label, single, multiple, count: rows.length,
        points: (single * rules.scoreUnits.single + multiple * rules.scoreUnits.multiple) / rules.unitsPerPoint };
    });
    const industry = new Set(catalog.map((row) => row.pointId));
    if (catalog.length !== 60 || new Set(catalog.map((row) => row.id)).size !== 60 ||
        domains.reduce((sum, d) => sum + d.count, 0) !== 60 ||
        domains.reduce((sum, d) => sum + d.points, 0) !== 100 ||
        Object.entries(frozenPoints).some(([id, domain]) => domain === "industry-delivery" && !industry.has(id))) {
      throw new DataError("DATA_CONFLICT");
    }
    return { ...snapshot, rules, domains };
  });
}
