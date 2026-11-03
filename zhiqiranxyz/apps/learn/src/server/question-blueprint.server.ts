import {
  blueprintManifest, mockBlueprint, type BlueprintManifest,
} from "../../../../packages/core/src/courses/question-blueprint";
import { DataError } from "./platform/database.server";
import { adpCertification } from "./certification.server";

export type BlueprintCandidate = {
  id: string;
  revision: number;
  pool: string;
  pointId: string;
  type: "single" | "multiple";
  stem: string;
};
const points = new Map(adpCertification.spec.points.map((p) => [p.id, p.domain]));
const industry = adpCertification.spec.points.filter((p) => p.domain === "industry-delivery");
const normalize = (s: string) => s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const reject = () => { throw new DataError("DATA_CONFLICT"); };

export function validateBlueprint(input: unknown, candidates: BlueprintCandidate[]) {
  const manifest = blueprintManifest.safeParse(input);
  if (!manifest.success) return reject();
  const { practice, diagnostic, m1, m2 } = manifest.data;
  const refs = [...practice, ...m1, ...m2];
  const catalog = new Map(candidates.map((q) => [q.id, q]));
  const practiceRevisions = new Map(practice.map((q) => [q.id, q.revision]));
  if (catalog.size !== candidates.length || catalog.size !== refs.length ||
      new Set(refs.map((q) => q.id)).size !== refs.length ||
      new Set(candidates.map((q) => normalize(q.stem))).size !== candidates.length ||
      new Set(diagnostic.map((q) => q.id)).size !== diagnostic.length ||
      diagnostic.some((q) => practiceRevisions.get(q.id) !== q.revision)) return reject();

  for (const [pool, selection] of Object.entries({ practice, m1, m2 })) {
    const rows = selection.map((ref) => {
      const q = catalog.get(ref.id);
      if (!q || q.revision !== ref.revision || q.pool !== pool || !points.has(q.pointId) ||
          !["single", "multiple"].includes(q.type)) return reject();
      return q;
    });
    if (pool === "practice") continue;
    for (const [domain, [single, multiple]] of Object.entries(mockBlueprint.domains)) {
      const assigned = rows.filter((q) => points.get(q.pointId) === domain);
      if (assigned.filter((q) => q.type === "single").length !== single ||
          assigned.filter((q) => q.type === "multiple").length !== multiple) return reject();
    }
    const assignedPoints = new Set(rows.map((q) => q.pointId));
    if (industry.some((p) => !assignedPoints.has(p.id))) return reject();
  }
  return manifest.data;
}

export type BlueprintSnapshot = {
  revision: number;
  specDigest: string;
  state: "available" | "held";
  manifest: BlueprintManifest;
  rules: typeof mockBlueprint;
};
