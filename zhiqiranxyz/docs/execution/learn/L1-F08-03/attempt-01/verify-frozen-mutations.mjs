import assert from "node:assert/strict";
import {
  mkdtempSync,
  cpSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  source = process.argv[2] ?? path.join(here, "runner"),
  rows = [];
for (const name of ["summary", "pending", "scope", "source", "bytes"]) {
  const temp = mkdtempSync(path.join(tmpdir(), "f0803-negative-"));
  try {
    const dir = path.join(temp, "runner");
    cpSync(source, dir, { recursive: true });
    const file = path.join(dir, "l1-candidate.json"),
      c = JSON.parse(readFileSync(file));
    if (name === "summary") c.summary.testCount = 0;
    if (name === "pending") c.pending[0].status = "PASS";
    if (name === "scope") c.releaseScope.deliveryMode = "self_study";
    if (name === "source") c.sourceDigest = "f".repeat(64);
    if (name === "bytes") {
      const f = path.join(dir, "closure-evidence/roleZip.zip");
      writeFileSync(
        f,
        Buffer.concat([readFileSync(f), Buffer.from("corrupt")]),
      );
    } else writeFileSync(file, JSON.stringify(c));
    const r = spawnSync(
      process.execPath,
      [
        path.join(
          root,
          "zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs",
        ),
        dir,
      ],
      {
        encoding: "utf8",
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          LEARN_ADAPTER_MODE: "fixture",
          LEARN_LOCAL_FIXTURE: "1",
          NODE_OPTIONS:
            "--import=" +
            path.join(root, "zhiqiranxyz/apps/learn/scripts/fixture-guard.mjs"),
        },
      },
    );
    assert.notEqual(r.status, 0);
    const data = JSON.parse(r.stderr);
    assert.equal(data.result, "FAIL_CLOSED");
    rows.push({
      case: name,
      exit: r.status,
      result: data.result,
      code: data.code,
    });
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
const result = {
  result: "PASS_LOCAL_FROZEN_MUTATION_REFUSAL",
  checks: rows,
  realCloudCalls: 0,
};
writeFileSync(
  path.join(here, "frozen-mutation-results.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
