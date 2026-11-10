import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { readI01, validateI01 } from "../../scripts/i01-admission.mjs";
import { context } from "./i01-context";

it("L1I01-PRE-01 the admitted candidate rejects altered, foreign and expired inputs before dispatch", async () => {
  const { validateAdmission } = await import(
    /* @vite-ignore */ new URL("../../scripts/stage-policy.mjs", import.meta.url).href
  );
  const { verifyFrozen } = await import(
    /* @vite-ignore */ new URL("../../scripts/l1-closure.mjs", import.meta.url).href
  );
  const { manifest, file, receipt } = context();
  const sha = manifest.candidateSha;
  expect(() => validateAdmission("I", "L1-I01", receipt, { sha: "0".repeat(40), dirty: false }))
    .toThrow("CANDIDATE_NOT_ADMITTED");
  const actions = { ...manifest.actions };
  delete actions["AUTH-OSS"];
  for (const input of [
    { ...manifest, actions },
    { ...manifest, database: { ...manifest.database, name: "zhiqiranxyztest" } },
    { ...manifest, cloud: { ...manifest.cloud, bucket: "other" } },
    { ...manifest, actions: { ...manifest.actions, "AUTH-DDL": { approved: false } } },
  ])
    expect(() => validateI01(input, process.env, sha)).toThrow();
  expect(() => validateI01(manifest, { LEARN_ADAPTER_MODE: "fixture" }, sha)).toThrow("I01_REAL_MODE_REQUIRED");
  expect(() => validateI01(manifest, process.env, sha, Date.parse(manifest.endsAt))).toThrow("I01_WINDOW");

  const temporary = mkdtempSync(path.join(tmpdir(), "learn-i01-preflight-"));
  try {
    const candidate = path.join(temporary, "admission.json");
    const altered = path.join(temporary, "gate.json");
    const gate = receipt.receipts["L1-G-F"];
    writeFileSync(altered, Buffer.concat([readFileSync(file(gate.evidence)), Buffer.from("\n")]));
    writeFileSync(candidate, JSON.stringify({ ...receipt, i01: { manifest: file(receipt.i01.manifest) },
      receipts: { "L1-G-F": { ...gate, evidence: altered } },
    }));
    expect(() => readI01({ admission: candidate, sha, env: process.env, verifyFrozen, now: Date.now() }))
      .toThrow("I01_EVIDENCE_DIGEST");
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}, 30000);
