import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  digest = z.string().regex(/^[a-f0-9]{64}$/);
export const prerequisiteGraphSchema = z.strictObject({
  schema: z.literal("personal-prerequisites-v1"),
  offeringId: id,
  tasks: z
    .array(
      z.strictObject({
        id,
        title: z.string().trim().min(1).max(120),
        kind: z.enum(["submission", "rule", "mentor"]),
        entryLessonId: id,
        requiredBlockIds: z.array(id).min(1).max(100),
        requires: z.array(id).max(100),
        criterion: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(100),
  lessonGates: z
    .array(
      z.strictObject({ lessonId: id, taskIds: z.array(id).min(1).max(100) }),
    )
    .max(100),
});
export type PrerequisiteGraph = z.infer<typeof prerequisiteGraphSchema>;
export const prerequisiteSaveSchema = z.strictObject({
  expectedRevision: z.number().int().nonnegative(),
  expectedSourceDigest: digest,
  requestId: z.string().uuid(),
  graph: prerequisiteGraphSchema,
});
export const resultContractSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("submission"),
    enrollmentId: id,
    taskId: id,
    graphFingerprint: digest,
    evidenceId: id,
    evidenceDigest: digest,
    requestId: z.string().uuid(),
    result: z.literal("submitted"),
  }),
  z.strictObject({
    kind: z.literal("rule"),
    enrollmentId: id,
    taskId: id,
    graphFingerprint: digest,
    evidenceId: id,
    evidenceDigest: digest,
    requestId: z.string().uuid(),
    result: z.enum(["passed", "failed"]),
  }),
  z.strictObject({
    kind: z.literal("mentor"),
    enrollmentId: id,
    taskId: id,
    graphFingerprint: digest,
    evidenceId: id,
    evidenceDigest: digest,
    requestId: z.string().uuid(),
    result: z.enum(["mentor_confirmed", "rejected"]),
  }),
]);
export type PrerequisiteView = {
  status: "unconfigured" | "held" | "ready";
  fingerprint?: string;
  revision?: number;
  lessons: { lessonId: string; allowed: boolean; missing: string[] }[];
  tasks: {
    id: string;
    title: string;
    kind: PrerequisiteGraph["tasks"][number]["kind"];
    entryLessonId: string;
    criterion: string;
    requiredResult: string;
    satisfied: boolean;
    available: boolean;
    missing: string[];
    url: string;
  }[];
};
// Shape checked before SQL's authoritative current-source/reference/reachability validation.
export function validateGraph(graph: PrerequisiteGraph) {
  const tasks = new Map(graph.tasks.map((t) => [t.id, t]));
  if (
    tasks.size !== graph.tasks.length ||
    new Set(graph.lessonGates.map((g) => g.lessonId)).size !==
      graph.lessonGates.length
  )
    throw Error("DUPLICATE_REFERENCE");
  const done = new Set<string>(),
    visiting = new Set<string>();
  function visit(id: string) {
    if (done.has(id)) return;
    if (visiting.has(id)) throw Error("CYCLIC_PREREQUISITE");
    const t = tasks.get(id);
    if (!t) throw Error("MISSING_TASK");
    if (
      new Set(t.requires).size !== t.requires.length ||
      new Set(t.requiredBlockIds).size !== t.requiredBlockIds.length
    )
      throw Error("DUPLICATE_REFERENCE");
    visiting.add(id);
    t.requires.forEach(visit);
    visiting.delete(id);
    done.add(id);
  }
  graph.tasks.forEach((t) => visit(t.id));
  for (const g of graph.lessonGates)
    for (const t of g.taskIds) if (!tasks.has(t)) throw Error("MISSING_TASK");
}
