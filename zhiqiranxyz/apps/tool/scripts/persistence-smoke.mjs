import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("F0902_FIXTURE_ONLY");
const app = fileURLToPath(new URL("../", import.meta.url)),
  id = randomUUID(),
  out = path.join(app, ".artifacts/f0902-process", id);
await mkdir(out, { recursive: true });
const receipt = {
  task: "L2-F09-02",
  verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
  result: "FAIL",
  phases: [],
  realCloudCalls: 0,
  realModelCalls: 0,
  scope:
    "actual local PostgreSQL-compatible persistence and independent processes; synthetic provider only",
  gate: "NOT_RUN",
};
async function run(phase, args = [], kill = false) {
  const child = spawn(
    process.execPath,
    ["scripts/persistence-phase.mjs", phase, ...args],
    {
      cwd: app,
      env: { ...process.env, TOOL_FIXTURE_DIRECTORY: path.join(out, "db") },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let stdout = "",
    stderr = "",
    killed = false;
  child.stdout.on("data", (b) => {
    stdout += b;
    if (kill && stdout.includes('"readyForKill":true') && !killed) {
      killed = true;
      child.kill("SIGKILL");
    }
  });
  child.stderr.on("data", (b) => (stderr += b));
  const timeout = setTimeout(() => child.kill("SIGTERM"), 45000);
  const status = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (exit, signal) => resolve({ exit, signal }));
  });
  clearTimeout(timeout);
  await writeFile(path.join(out, phase + ".log"), stdout + stderr);
  assert.ok(
    kill ? killed && status.signal === "SIGKILL" : status.exit === 0,
    phase + ": " + stderr,
  );
  const value = JSON.parse(stdout.trim().split("\n").at(-1));
  receipt.phases.push({ phase, ...status, ...value });
  return value;
}
try {
  const a = await run("create"),
    b = await run("complete", [a.id]),
    c = await run("inspect", [a.id]);
  assert.equal(b.state, "succeeded");
  assert.equal(b.transportInvocations, 1);
  assert.equal(c.successes, 1);
  assert.equal(c.attempts, 1);
  const crash = await run("crash", [], true),
    recovered = await run("recover", [crash.id]);
  assert.equal(recovered.state, "uncertain");
  assert.equal(recovered.successReserved, false);
  assert.equal(recovered.successCharged, false);
  assert.equal(recovered.providerSeats, 1);
  const reconciled = await run("reconcile", [crash.id, crash.attemptId]);
  assert.equal(reconciled.state, "uncertain");
  assert.equal(reconciled.successCharged, false);
  assert.equal(reconciled.providerSeats, 0);
  receipt.result = "PASS_F0902_DURABLE_PROCESS_RESTART";
} catch (e) {
  receipt.failure = e.message;
  process.exitCode = 1;
}
await writeFile(
  path.join(out, "receipt.json"),
  JSON.stringify(receipt, null, 2) + "\n",
);
await writeFile(
  path.join(app, ".artifacts/f0902-process/latest.json"),
  JSON.stringify({
    receipt: path.relative(app, path.join(out, "receipt.json")),
  }) + "\n",
);
console.log(
  JSON.stringify({
    result: receipt.result,
    receipt: path.relative(app, path.join(out, "receipt.json")),
    realCloudCalls: 0,
  }),
);
