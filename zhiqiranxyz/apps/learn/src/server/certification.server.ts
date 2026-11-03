import { createHash } from "node:crypto";
import outline from "../../content/certifications/adp-fde-outline-v1.3.json";
import type { PrerequisiteAdmin } from "./prerequisites.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import { certificationSpecification } from "../../../../packages/core/src/courses/certification";
import { validateGraph } from "../../../../packages/core/src/courses/prerequisites";

function unique<T>(keys: T[]) {
  return new Set(keys).size === keys.length;
}
export function certificationRevision(input: unknown) {
  const spec = certificationSpecification.parse(input);
  const domains = new Set(spec.domains.map((d) => d.id));
  const points = new Map(spec.points.map((p) => [p.id, p]));
  if (spec.source.reviewedOn < spec.source.pageUpdatedOn ||
    spec.exam.passScore > spec.exam.maxScore ||
    domains.size !== spec.domains.length || points.size !== spec.points.length ||
    spec.domains.reduce((sum, d) => sum + d.weight, 0) !== 100 ||
    spec.domains.some((d) => !spec.points.some((p) => p.domain === d.id))) {
    throw Error("INVALID_CERTIFICATION_SPEC");
  }
  const visited = new Set<string>();
  const visiting = new Set<string>();
  function visit(key: string) {
    const point = points.get(key);
    if (!point || visiting.has(key)) throw Error("INVALID_CERTIFICATION_PREREQUISITES");
    if (visited.has(key)) return;
    visiting.add(key);
    for (const required of point.requires) visit(required);
    visiting.delete(key);
    visited.add(key);
  }
  for (const point of spec.points) {
    if (!domains.has(point.domain) || !unique(point.requires) ||
        !unique(point.resources.map((r) => JSON.stringify(r))))
      throw Error("INVALID_CERTIFICATION_POINT");
    visit(point.id);
  }
  return { spec, digest: createHash("sha256").update(JSON.stringify(spec)).digest("hex") };
}

export function resourceIds(code: string) {
  const lessonId = "adp-fde.lesson." + code;
  return {
    lessonId, stepId: lessonId + ".practice-step", blockId: lessonId + ".practice",
    taskId: "adp-fde.practice." + code,
  };
}
export const adpCertification = certificationRevision({
  ...outline,
  points: outline.points.map((p) => ({ ...p, resources: p.resources.map(resourceIds) })),
});

export type CertificationInventory = Omit<PrerequisiteAdmin, "sourceDigest"> & {
  sourceDigest: string | null;
  steps: { lessonId: string; stepId: string; blockId: string }[];
};

export function certificationMapping(input: unknown, inventory: CertificationInventory) {
  const { spec, digest } = certificationRevision(input);
  if (spec.subjectId !== inventory.subjectId) throw new DataError("ACCESS_DENIED");
  const lessons = new Map((inventory.lessons ?? []).map((l) => [l.id, new Set(l.blocks ?? [])]));
  const steps = new Set(inventory.steps.map((s) => JSON.stringify([s.lessonId,s.stepId,s.blockId])));
  const offers = inventory.offerings.map((o) => {
    if (o.state !== "validated" || o.graph?.offeringId !== o.id) return null;
    try {
      validateGraph(o.graph);
      return new Map(o.graph.tasks.map((t) => [t.id, t]));
    } catch {
      return null;
    }
  });
  const gaps = spec.points.flatMap((point) => point.resources.flatMap((ref) => {
    const lesson = lessons.get(ref.lessonId);
    if (!inventory.sourceDigest || !lesson?.has(ref.blockId) ||
      !steps.has(JSON.stringify([ref.lessonId,ref.stepId,ref.blockId])) || !offers.length || offers.some((offer) => {
      const task = offer?.get(ref.taskId);
      return !task || task.entryLessonId !== ref.lessonId || !task.requiredBlockIds.includes(ref.blockId);
    })) return [{ pointId: point.id, ...ref }];
    return [];
  }));
  return { spec, digest, sourceDigest: inventory.sourceDigest, gaps, ready: gaps.length === 0 };
}

export function registeredCertification(inventory: CertificationInventory) {
  if (inventory.subjectId !== adpCertification.spec.subjectId)
    throw new DataError("COURSE_NOT_FOUND");
  return certificationMapping(adpCertification.spec, inventory);
}


export async function readCertification(
  database: LearnDatabase, principal: Principal, subject: string,
) {
  return database.withIdentity(principal, "management", async (c) => {
    const result = await c.query<{ data: CertificationInventory }>(
      "SELECT public.learn_certification_inventory($1) data", [subject],
    );
    return registeredCertification(result.rows[0].data);
  });
}
