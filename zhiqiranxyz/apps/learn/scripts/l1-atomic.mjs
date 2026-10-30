import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
export const atomicContract = JSON.parse(
  readFileSync(new URL("../acceptance/l1-atomic.json", import.meta.url)),
);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const mappingDigest = sha(JSON.stringify(atomicContract));
export function originalDefinitions(bytes) {
  return bytes
    .toString()
    .split("\n")
    .map((l) =>
      l
        .split("|")
        .slice(1, -1)
        .map((x) => x.trim()),
    )
    .filter((c) => c.length === 7 && c[2] === "F" && c[3] === "L1")
    .map((c) => ({
      assertionId: c[0],
      source: c[1],
      targetTask: c[4],
      originalCriterion: c[5],
    }));
}
function confined(file) {
  if (
    !file?.startsWith("zhiqiranxyz/") ||
    file.split("/").includes("..") ||
    path.isAbsolute(file)
  )
    throw Error("ATOMIC_UNSAFE_REFERENCE");
  return readFileSync(path.join(root, file));
}
export function validateAtomicContract(contract = atomicContract) {
  if (sha(JSON.stringify(contract)) !== mappingDigest)
    throw Error("ATOMIC_MAPPING_CHANGED");
  const bytes = confined(contract.originalDefinitions.file),
    definitions = originalDefinitions(bytes);
  if (
    sha(bytes) !== contract.originalDefinitions.sha256 ||
    definitions.length !== 94 ||
    contract.originalDefinitions.count !== 94 ||
    contract.rows.length !== 94 ||
    new Set(contract.rows.map((r) => r.assertionId)).size !== 94
  )
    throw Error("ATOMIC_ORIGINAL_SET_CHANGED");
  if (contract.scopeBasis.length !== 2)
    throw Error("ATOMIC_SCOPE_BASIS_MISSING");
  for (const ref of contract.scopeBasis)
    if (sha(confined(ref.file)) !== ref.sha256)
      throw Error("ATOMIC_SCOPE_BASIS_CHANGED");
  for (const definition of definitions) {
    const row = contract.rows.find(
      (r) => r.assertionId === definition.assertionId,
    );
    if (!row || Object.keys(definition).some((k) => row[k] !== definition[k]))
      throw Error("ATOMIC_DEFINITION_CHANGED");
    if (
      !["L1", "L1_PARTIAL", "DEFERRED_L2"].includes(row.applicability) ||
      !row.decision?.trim()
    )
      throw Error("ATOMIC_SCOPE_UNDECIDED");
    // These explicit scope decisions are fixed by the frozen L1/L2 baseline;
    // an arbitrary failed row cannot be relabelled as a deferred obligation.
    const deferred = ["AC-OPS-02.L1-F08.01", "AC-OPS-02.L1-F08.02"].includes(
      row.assertionId,
    );
    const partial = [
      "AC-COURSE-04.L1-F03.02",
      "AC-COURSE-05.L1-F08.02",
    ].includes(row.assertionId);
    if (
      row.applicability !==
      (deferred ? "DEFERRED_L2" : partial ? "L1_PARTIAL" : "L1")
    )
      throw Error("ATOMIC_SCOPE_RECLASSIFIED");
    if ((deferred || partial) && !row.deferred?.length)
      throw Error("ATOMIC_HANDOFF_MISSING");
    for (const h of row.deferred ?? [])
      if (
        h.status !== "NOT_RUN" ||
        h.targetStage !== "F" ||
        !/^L2-F\d{2}-0[123]$/.test(h.targetTask) ||
        !h.slice ||
        !h.basis
      )
        throw Error("ATOMIC_HANDOFF_INVALID");
    if (deferred) {
      if (row.branches.length || row.implementation?.length)
        throw Error("ATOMIC_DEFERRED_FAKE_PROOF");
      continue;
    }
    if (!row.branches?.length || !row.implementation?.length)
      throw Error("ATOMIC_PROOF_MISSING");
    if (
      new Set(row.branches.map((b) => b.branchId)).size !== row.branches.length
    )
      throw Error("ATOMIC_BRANCH_DUPLICATE");
    for (const ref of row.implementation)
      if (
        !ref.symbol ||
        !confined("zhiqiranxyz/apps/learn/" + ref.file)
          .toString()
          .includes(ref.symbol)
      )
        throw Error("ATOMIC_IMPLEMENTATION_MISSING");
    for (const b of row.branches) {
      if (
        !b.branchId?.startsWith(row.assertionId + ".B") ||
        !b.input ||
        !b.expected ||
        !b.proofs?.length
      )
        throw Error("ATOMIC_BRANCH_INCOMPLETE");
      for (const p of b.proofs)
        if (!/^tests\/[\w/.-]+\.test\.tsx?$/.test(p.file) || !p.test)
          throw Error("ATOMIC_TEST_REFERENCE_INVALID");
    }
  }
  return definitions;
}
export function atomicProofs(report, receipt, contract = atomicContract) {
  validateAtomicContract(contract);
  if (
    !receipt.verificationId ||
    !receipt.sha?.match(/^[a-f0-9]{40}$/) ||
    !receipt.sourceDigest?.match(/^[a-f0-9]{64}$/) ||
    receipt.stage !== "F" ||
    receipt.adapterMode !== "fixture"
  )
    throw Error("ATOMIC_RUN_UNBOUND");
  return {
    originalCount: 94,
    applicableCount: 92,
    deferredCount: 2,
    definitionSha256: contract.originalDefinitions.sha256,
    applicabilitySha256: sha(JSON.stringify(contract)),
    verificationId: receipt.verificationId,
    sourceSha: receipt.sha,
    sourceDigest: receipt.sourceDigest,
    reportDigest: sha(JSON.stringify(report)),
    rows: contract.rows.map((row) => ({
      ...row,
      status:
        row.applicability === "DEFERRED_L2"
          ? "NOT_APPLICABLE_L1"
          : "PASS_F_CONTROLLED",
      implementation: (row.implementation ?? []).map((p) => ({
        ...p,
        sha256: sha(confined("zhiqiranxyz/apps/learn/" + p.file)),
      })),
      branches: row.branches.map((b) => ({
        ...b,
        proofs: b.proofs.map((p) => {
          const files = report.testResults?.filter((f) =>
            f.name.replaceAll("\\", "/").endsWith("/" + p.file),
          );
          const cases =
            files?.length === 1
              ? files[0].assertionResults?.filter((a) => a.fullName === p.test)
              : [];
          if (cases?.length !== 1 || cases[0].status !== "passed")
            throw Error(
              "MISSING_ATOMIC_PROOF:" + row.assertionId + ":" + p.test,
            );
          return {
            ...p,
            status: "passed",
            testSourceSha256: sha(confined("zhiqiranxyz/apps/learn/" + p.file)),
          };
        }),
      })),
    })),
  };
}
export function atomicHandoffs(contract = atomicContract) {
  validateAtomicContract(contract);
  return contract.rows.flatMap((r) =>
    r.deferred.map((d, i) => ({
      assertionId: r.assertionId + ".DEFERRED" + (i + 1),
      originalAssertionId: r.assertionId,
      sourceTask: "L1-F08-03",
      ...d,
      missingPrerequisite: d.basis + "；" + d.slice,
    })),
  );
}
