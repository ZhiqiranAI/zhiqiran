import type { Artifact } from "../../../packages/tool-contracts/src/evidence";

export function compareEvidence(
  first: { artifact: Artifact; learningConditions: string } | undefined,
  next: { artifact: Artifact; learningConditions: string } | undefined,
) {
  if (!first || !next) return { state: "missing" as const };
  if (
    first.learningConditions !== next.learningConditions ||
    first.artifact.conditions !== next.artifact.conditions ||
    first.artifact.format !== next.artifact.format ||
    first.artifact.ref.toolId !== next.artifact.ref.toolId
  )
    return { state: "incomparable" as const };
  const before = first.artifact.content.split("\n");
  const after = next.artifact.content.split("\n");
  let start = 0;
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  )
    start++;
  let endBefore = before.length,
    endAfter = after.length;
  while (
    endBefore > start &&
    endAfter > start &&
    before[endBefore - 1] === after[endAfter - 1]
  ) {
    endBefore--;
    endAfter--;
  }
  if (start === before.length && start === after.length)
    return { state: "equal" as const };
  return {
    state: "changed" as const,
    line: start + 1,
    before: before.slice(start, endBefore),
    after: after.slice(start, endAfter),
  };
}
