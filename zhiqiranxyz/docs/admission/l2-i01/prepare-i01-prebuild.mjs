import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Assemble a local packet from an already approved target record.
const [checkoutArg, targetArg, outputArg, ...otherArgs] = process.argv.slice(2);
if (!checkoutArg || !targetArg || !outputArg || otherArgs.length) {
  throw new Error("Usage: prepare-i01-prebuild.mjs <candidate-worktree> <approved-target.json> <new-output-directory>");
}

const checkout = path.resolve(checkoutArg);
const scripts = pathToFileURL(path.join(checkout, "zhiqiranxyz/apps/learn/scripts") + path.sep);
const output = path.resolve(outputArg);
const evidence = fileURLToPath(new URL("../../execution/learn/L2-G-F/attempt-09/", import.meta.url));
const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8" }).trim();
const sha = git("rev-parse", "HEAD");
assert.equal(git("status", "--porcelain=v1"), "", "candidate checkout must be clean");

const { digest, validateAdmission } = await import(new URL("stage-policy.mjs", scripts));
const { fingerprint } = await import(new URL("delivery-policy.mjs", scripts));
const { validateI01Target } = await import(new URL("i01-policy.mjs", scripts));

const gateBytes = readFileSync(path.join(evidence, "gate.json"));
const gate = JSON.parse(gateBytes);
assert.equal(gate.id, "L2-G-F");
assert.equal(gate.sha, sha);
assert.equal(gate.result, "PASS");
assert.equal(gate.admission, "READY");
const candidateBytes = readFileSync(path.join(evidence, gate.candidateFile));
const receiptBytes = readFileSync(path.join(evidence, gate.receiptFile));
assert.equal(digest(candidateBytes), gate.candidateSha256);
assert.equal(digest(receiptBytes), gate.receiptSha256);
const candidate = JSON.parse(candidateBytes);
assert.equal(candidate.sha, sha);
assert.equal(JSON.parse(receiptBytes).sha, sha);
assert.equal(digest(readFileSync(path.join(checkout, "zhiqiranxyz/docs/release/first-batch.md"))), candidate.scopeDigest);

const targetBytes = readFileSync(targetArg);
const plan = JSON.parse(targetBytes);
const admission = {
  version: 1,
  stage: "I",
  task: "L2-I01",
  candidateSha: sha,
  releaseScope: candidate.scopeDigest,
  configDigest: plan.configDigest,
  environmentDigest: fingerprint(plan.target),
  i01Target: { file: "i01-target.json", sha256: digest(targetBytes) },
  receipts: {
    "L2-G-F": { sha, result: "PASS", evidence: "gate.json", evidenceDigest: digest(gateBytes) },
  },
};

validateI01Target(plan, admission);
validateAdmission("I", "L2-I01", admission, { sha, dirty: false, prebuild: true });
mkdirSync(output, { mode: 0o700 });
writeFileSync(path.join(output, "gate.json"), gateBytes, { mode: 0o600 });
writeFileSync(path.join(output, "i01-target.json"), targetBytes, { mode: 0o600 });
writeFileSync(path.join(output, "prebuild-admission.json"), JSON.stringify(admission, null, 2) + "\n", { mode: 0o600 });
console.log(JSON.stringify({ result: "PREBUILD_PACKET_ASSEMBLED", sha, admission: path.join(output, "prebuild-admission.json") }));
