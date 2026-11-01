import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const bytes = readFileSync(
    new URL("../quality/prompt-workshop-v1.json", import.meta.url),
  ),
  d = JSON.parse(bytes),
  r = JSON.parse(
    readFileSync(
      new URL("../quality/real-quality-not-run.json", import.meta.url),
    ),
  );
assert.equal(d.cases.length, 20);
assert.equal(d.comparisons.length, 4);
assert.equal(new Set(d.cases.map((x) => x.id)).size, 20);
for (const scene of ["general", "writing", "research", "coding"])
  assert.equal(d.cases.filter((x) => x.scene === scene).length, 5);
for (const mode of ["system", "user"]) {
  assert.equal(
    d.cases.filter((x) => x.operation === "optimize" && x.mode === mode).length,
    6,
  );
  assert.equal(
    d.cases.filter((x) => x.operation === "iterate" && x.mode === mode).length,
    4,
  );
  assert.equal(d.comparisons.filter((x) => x.mode === mode).length, 2);
}
for (const x of d.cases) {
  assert(
    x.prompt &&
      x.variables.facts &&
      x.testInput &&
      x.expected.hardConstraints &&
      x.criteria.length === 5,
  );
  if (x.operation === "iterate") assert(x.lastPrompt && x.instruction);
  assert.equal(x.qualityStatus, "NOT_RUN");
}
assert.equal(r.optimization.length, 60);
assert.equal(r.comparison.length, 8);
for (const x of d.comparisons)
  assert.deepEqual(
    r.comparison.filter((y) => y.caseId === x.id).map((y) => y.side),
    ["A", "B"],
  );
assert(
  [...r.optimization, ...r.comparison].every(
    (x) => x.status === "NOT_RUN" && x.scores === null,
  ),
);
const proof = {
  result: "PASS_F1103_QUALITY_DATASET_STRUCTURE_ONLY",
  verificationId: process.env.TOOL_VERIFICATION_ID ?? null,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  cases: 20,
  first: 12,
  iterate: 8,
  comparisons: 4,
  realQuality: "NOT_RUN",
  modelCalls: 0,
  realCloudCalls: 0,
};
writeFileSync(
  new URL("../.artifacts/quality-check.json", import.meta.url),
  JSON.stringify(proof, null, 2) + "\n",
);
console.log(JSON.stringify(proof));
