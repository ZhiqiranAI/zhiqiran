import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
const load = () =>
  import(
    /* @vite-ignore */ new URL("../scripts/l1-atomic.mjs", import.meta.url).href
  );
const old = JSON.parse(
  readFileSync(
    new URL(
      "../../../docs/execution/learn/L1-F08-01/attempt-02/runner/vitest.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const clone = (v: any) => JSON.parse(JSON.stringify(v));
async function sample() {
  const c = await load();
  // Synthetic reports here test the validator, never serve as acceptance receipts.
  const files = new Map<string, any>();
  for (const row of c.atomicContract.rows)
    for (const branch of row.branches)
      for (const proof of branch.proofs) {
        const f = files.get(proof.file) ?? {
          name: "/synthetic/" + proof.file,
          assertionResults: [],
        };
        if (!f.assertionResults.some((a: any) => a.fullName === proof.test))
          f.assertionResults.push({ fullName: proof.test, status: "passed" });
        files.set(proof.file, f);
      }
  return {
    c,
    report: { testResults: [...files.values()] },
    receipt: {
      sha: "a".repeat(40),
      sourceDigest: "b".repeat(64),
      verificationId: "synthetic-validator-input",
      stage: "F",
      adapterMode: "fixture",
    },
  };
}
it("F0803-ATOMIC exact original 94 definitions retain all IDs, scope decisions, 18 AC and nine RV groups", async () => {
  const { c } = await sample();
  const definitions = c.validateAtomicContract();
  expect(definitions).toHaveLength(94);
  expect(
    c.atomicContract.rows.filter((r: any) => r.applicability !== "DEFERRED_L2"),
  ).toHaveLength(92);
  expect(
    c.atomicContract.rows.reduce(
      (n: number, r: any) => n + r.branches.length,
      0,
    ),
  ).toBe(209);
  for (let i = 1; i <= 18; i++)
    expect(
      definitions.some(
        (d: any) => d.source === "AC" + String(i).padStart(2, "0"),
      ),
    ).toBe(true);
  for (let i = 1; i <= 9; i++)
    expect(definitions.some((d: any) => d.source === "RV0" + i)).toBe(true);
  const handoffs = c.atomicHandoffs();
  expect(handoffs).toHaveLength(4);
  expect(
    handoffs.every(
      (h: any) =>
        h.status === "NOT_RUN" &&
        h.targetStage === "F" &&
        h.targetTask.startsWith("L2-"),
    ),
  ).toBe(true);
});
it("F0803-ATOMIC one missing, skipped, todo, failed or ambiguously duplicated case blocks the corresponding original row", async () => {
  const { c, report, receipt } = await sample();
  expect(c.atomicProofs(report, receipt).rows).toHaveLength(94);
  for (const status of ["failed", "skipped", "todo", "pending"]) {
    const bad = clone(report);
    bad.testResults[0].assertionResults[0].status = status;
    expect(() => c.atomicProofs(bad, receipt)).toThrow("MISSING_ATOMIC_PROOF");
  }
  for (const mutate of [
    (r: any) => r.testResults[0].assertionResults.shift(),
    (r: any) => r.testResults.push(clone(r.testResults[0])),
    (r: any) =>
      r.testResults[0].assertionResults.push(
        clone(r.testResults[0].assertionResults[0]),
      ),
  ]) {
    const bad = clone(report);
    mutate(bad);
    expect(() => c.atomicProofs(bad, receipt)).toThrow("MISSING_ATOMIC_PROOF");
  }
});
it("F0803-ATOMIC deleted IDs, scope relabelling, dropped branches and invented handoff passes cannot reduce the original denominator", async () => {
  const { c } = await sample();
  for (const mutate of [
    (m: any) => m.rows.pop(),
    (m: any) => m.rows.push(clone(m.rows[0])),
    (m: any) => (m.rows[0].assertionId = "invented"),
    (m: any) => (m.rows[0].originalCriterion = "different"),
    (m: any) => (m.rows[0].applicability = "DEFERRED_L2"),
    (m: any) => m.rows[0].branches.pop(),
    (m: any) =>
      (m.rows.find(
        (r: any) => r.applicability === "DEFERRED_L2",
      ).deferred[0].status = "PASS"),
    (m: any) => (m.scopeBasis = []),
  ]) {
    const m = clone(c.atomicContract);
    mutate(m);
    expect(() => c.validateAtomicContract(m)).toThrow();
  }
});
it("F0803-ATOMIC row receipts bind exact current report, verification, SHA, runtime and implementation bytes; the pre-repair 350 report lacks new proof", async () => {
  const { c, report, receipt } = await sample();
  const proof = c.atomicProofs(report, receipt);
  expect(proof.verificationId).toBe(receipt.verificationId);
  expect(proof.rows[0].implementation[0].sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(
    proof.rows.find((r: any) => r.applicability === "DEFERRED_L2").status,
  ).toBe("NOT_APPLICABLE_L1");
  expect(() => c.atomicProofs(old, receipt)).toThrow("MISSING_ATOMIC_PROOF");
  expect(
    c.atomicProofs(report, { ...receipt, verificationId: "another-attempt" }),
  ).not.toEqual(proof);
  for (const patch of [
    { verificationId: "" },
    { sha: "old" },
    { sourceDigest: "old" },
    { stage: "P" },
    { adapterMode: "real" },
  ])
    expect(() => c.atomicProofs(report, { ...receipt, ...patch })).toThrow(
      "ATOMIC_RUN_UNBOUND",
    );
});
