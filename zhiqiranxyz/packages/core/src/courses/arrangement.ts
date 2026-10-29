import { z } from "zod";
import { courseSchema, type Course } from "./contracts";
import type { PublishPlan } from "./publishing";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const text = z.string().trim().min(1).max(2000);
export const arrangementSchema = z.strictObject({
  expectedDigest: z.string().regex(/^[a-f0-9]{64}$/),
  operation: z.discriminatedUnion("action", [
    z.strictObject({
      action: z.literal("add"),
      title: text,
      code: text,
      lessonId: id.nullable(),
      parentId: id.nullable(),
      audience: z.enum(["learner", "teacher"]),
    }),
    z.strictObject({
      action: z.literal("rename"),
      nodeId: id,
      title: text,
      code: text,
    }),
    z.strictObject({
      action: z.literal("move"),
      nodeId: id,
      direction: z.enum(["up", "down"]),
    }),
    z.strictObject({
      action: z.literal("reparent"),
      nodeId: id,
      parentId: id.nullable(),
    }),
    z.strictObject({
      action: z.literal("visibility"),
      nodeId: id,
      hidden: z.boolean(),
    }),
    z.strictObject({ action: z.literal("remove"), nodeId: id }),
    z.strictObject({
      action: z.literal("requirements"),
      lessonId: id,
      lessons: z.array(id).max(100),
      assets: z.array(id).max(100),
    }),
  ]),
});
export type ArrangementOperation = z.infer<
  typeof arrangementSchema
>["operation"];
export function orderedNodes(course: Course) {
  const ordered: Course["nodes"] = [];
  function visit(parentId: string | null) {
    for (const node of course.nodes
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))) {
      ordered.push(node);
      visit(node.id);
    }
  }
  visit(null);
  return ordered;
}
export function visibleNodes(
  course: Course,
  audience: "learner" | "teacher" = "learner",
) {
  return orderedNodes(course).filter((node) => {
    let current: typeof node | undefined = node;
    while (current) {
      if (
        current.hidden ||
        (audience === "learner" && current.audience !== "learner")
      )
        return false;
      current = course.nodes.find((n) => n.id === current!.parentId);
    }
    return true;
  });
}
export function arrangeCourse(
  course: Course,
  operation: ArrangementOperation,
  newId: string,
): Course {
  const next = structuredClone(course),
    node =
      "nodeId" in operation
        ? next.nodes.find((n) => n.id === operation.nodeId)
        : undefined;
  if ("nodeId" in operation && !node) throw new Error("NODE_NOT_FOUND");
  if (operation.action === "add") {
    if (next.nodes.some((n) => n.id === newId)) throw new Error("DUPLICATE_ID");
    next.nodes.push({
      id: newId,
      code: operation.code,
      title: operation.title,
      parentId: operation.parentId,
      lessonId: operation.lessonId,
      audience: operation.audience,
      order:
        Math.max(
          0,
          ...next.nodes
            .filter((n) => n.parentId === operation.parentId)
            .map((n) => n.order),
        ) + 10,
      hidden: false,
    });
  } else if (operation.action === "rename") {
    node!.title = operation.title;
    node!.code = operation.code;
  } else if (operation.action === "visibility") node!.hidden = operation.hidden;
  else if (operation.action === "reparent") node!.parentId = operation.parentId;
  else if (operation.action === "remove") {
    const remove = new Set([node!.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of next.nodes)
        if (n.parentId && remove.has(n.parentId) && !remove.has(n.id)) {
          remove.add(n.id);
          changed = true;
        }
    }
    next.nodes = next.nodes.filter((n) => !remove.has(n.id)); // Keep source lessons/blocks in the library.
  } else if (operation.action === "move") {
    const siblings = next.nodes
      .filter((n) => n.parentId === node!.parentId)
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    const from = siblings.findIndex((n) => n.id === node!.id),
      to = from + (operation.direction === "up" ? -1 : 1);
    if (to >= 0 && to < siblings.length)
      [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
    siblings.forEach((n, index) => {
      n.order = (index + 1) * 10;
    });
  } else {
    const lesson = next.lessons.find((l) => l.id === operation.lessonId);
    if (!lesson) throw new Error("LESSON_NOT_FOUND");
    lesson.requirements = {
      lessons: operation.lessons,
      assets: operation.assets,
    };
  }
  return courseSchema.parse(next);
}
export function publicationIssues(course: Course, plan: PublishPlan): string[] {
  const nodes = visibleNodes(course),
    visible = new Set(nodes.flatMap((n) => (n.lessonId ? [n.lessonId] : []))),
    issues: string[] = [];
  if (!visible.size) issues.push("NO_VISIBLE_LEARNER_LESSON");
  const visiting = new Set<string>(),
    done = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) {
      issues.push("REQUIRED_LESSON_CYCLE:" + id);
      return;
    }
    if (done.has(id)) return;
    visiting.add(id);
    const lesson = course.lessons.find((l) => l.id === id);
    if (!lesson || !visible.has(id)) {
      issues.push("REQUIRED_LESSON_HIDDEN_OR_MISSING:" + id);
      visiting.delete(id);
      return;
    }
    for (const dependency of lesson.requirements?.lessons ?? [])
      visit(dependency);
    for (const assetId of lesson.requirements?.assets ?? [])
      for (const offeringId of plan.offeringIds)
        if (
          !plan.artifacts.some(
            (a) =>
              a.assetId === assetId &&
              a.offeringId === offeringId &&
              a.audience === "learner" &&
              a.purpose === "download" &&
              a.release === "lesson" &&
              a.required &&
              nodes.some((n) => n.id === a.nodeId && n.lessonId === id),
          )
        )
          issues.push(
            "REQUIRED_INPUT_MISSING_OR_UNAPPROVED_PLAN:" + id + ":" + assetId,
          );
    visiting.delete(id);
    done.add(id);
  }
  for (const lessonId of visible) visit(lessonId);
  return [...new Set(issues)];
}

export const courseReaderInputSchema = z.strictObject({
  subjectId: id,
  context: z.string().max(3000).optional(),
  nodeId: id.optional(),
});

export function normalizeCourseReaderSearch(search: Record<string, unknown>): {
  context: Record<string, unknown> | undefined;
  nodeId: string | undefined;
} {
  if (
    ["version", "candidateId", "digest", "asOf", "rollback"].some(
      (key) => key in search,
    )
  )
    throw new Error("CONTENT_HISTORY_UNAVAILABLE");
  const context =
    typeof search.context === "string"
      ? JSON.parse(search.context)
      : search.context;
  if (
    context !== undefined &&
    (!context || typeof context !== "object" || Array.isArray(context))
  )
    throw new Error("INVALID_CONTEXT");
  if (search.nodeId !== undefined && typeof search.nodeId !== "string")
    throw new Error("INVALID_NODE");
  return {
    context: context as Record<string, unknown> | undefined,
    nodeId: search.nodeId as string | undefined,
  };
}
