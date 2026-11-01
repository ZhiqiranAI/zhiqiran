import http from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import assert from "node:assert/strict";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("UPGRADE_FIXTURE_ONLY");
const folder = path.resolve(".artifacts/f1003-process", randomUUID());
mkdirSync(folder, { recursive: true });
const requests = [],
  active = new Set();
let unknownOperation,
  fixtureEnded = false,
  confirmQueries = 0;
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/fixture-confirm-end") {
      confirmQueries++;
      fixtureEnded = true;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ fixtureEnded, operationId: unknownOperation }));
      return;
    }
    assert.equal(req.url, "/v1/chat/completions");
    assert.equal(req.method, "POST");
    assert.equal(req.headers.authorization, "Bearer fixture-upgrade-only");
    let body = "";
    for await (const chunk of req) body += chunk;
    const value = JSON.parse(body),
      messages = value.messages.map((m) => m.content).join("\n");
    const id = requests.length + 1;
    const candidate = messages.includes("CANDIDATE-B") ? "B" : "A",
      pair = messages.includes("case A")
        ? "A"
        : messages.includes("case B")
          ? "B"
          : null,
      pending = messages.includes("unknown-provider-A");
    requests.push({ id, candidate, pair, pending, model: value.model });
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "x-request-id": "upgrade-request-" + id,
    });
    active.add(res);
    res.once("close", () => active.delete(res));
    const operationId = "upgrade-operation-" + id;
    const frame = (v) =>
      res.write("data: " + JSON.stringify({ id: operationId, ...v }) + "\n\n");
    frame({
      choices: [
        {
          index: 0,
          delta: {
            content: pending
              ? '{"prompt":"partial'
              : pair
                ? "answer " + pair
                : JSON.stringify({
                    prompt: "normalized candidate " + candidate,
                  }),
          },
          finish_reason: null,
        },
      ],
    });
    if (pending) {
      unknownOperation = operationId;
      return;
    }
    frame({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
    frame({
      choices: [],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
    res.end("data: [DONE]\n\n");
  } catch {
    server.fixtureError = true;
    res.destroy();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const endpoint =
  "http://127.0.0.1:" + server.address().port + "/v1/chat/completions";
const receipt = {
  task: "L2-F10-03",
  verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
  result: "FAIL",
  phases: [],
  realCloudCalls: 0,
  realModelCalls: 0,
  gate: "NOT_RUN",
};
async function run(phase, kill = false) {
  const child = spawn(
    process.execPath,
    ["scripts/upgrade-phase.mjs", phase, folder, endpoint],
    { env: process.env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let stdout = "",
    stderr = "",
    killed = false;
  child.stdout.on("data", (c) => {
    stdout += c;
    if (kill && stdout.includes('"readyForKill":true') && !killed) {
      killed = true;
      child.kill("SIGKILL");
    }
  });
  child.stderr.on("data", (c) => {
    stderr += c;
  });
  const timeout = setTimeout(() => child.kill("SIGKILL"), 45000);
  const result = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (exit, signal) => resolve({ exit, signal }));
  });
  clearTimeout(timeout);
  writeFileSync(path.join(folder, phase + ".log"), stdout + stderr);
  assert.ok(
    kill ? killed && result.signal === "SIGKILL" : result.exit === 0,
    phase + ": " + stdout + stderr,
  );
  const data = JSON.parse(stdout.trim().split("\n").at(-1));
  receipt.phases.push({ phase, ...result, ...data });
  return data;
}
try {
  await run("seed");
  await run("partial-crash", true);
  await run("upgrade");
  await run("rollback");
  await run("unknown-crash", true);
  await run("recover");
  await run("reconcile");
  assert.equal(server.fixtureError, undefined);
  assert.equal(requests.length, 7);
  assert.equal(requests.filter((r) => r.pair === "A").length, 1);
  assert.equal(requests.filter((r) => r.pair === "B").length, 1);
  assert.equal(requests.filter((r) => r.candidate === "B").length, 2);
  assert.equal(confirmQueries, 1);
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
  const clients = walk(".output/public").filter((f) => /\.(?:mjs|js)$/.test(f));
  for (const file of [
    "../../packages/prompt-optimizer-adapter/releases/core.cjs.gz",
    "../../packages/prompt-optimizer-adapter/releases/candidate-b/core.cjs.gz",
  ]) {
    const marker = readFileSync(file).toString("base64").slice(0, 160);
    for (const c of clients)
      assert.ok(
        !readFileSync(c, "utf8").includes(marker),
        "engine bytes leaked to client",
      );
  }
  receipt.result = "PASS_F1003_PERSISTENT_UPGRADE_ROLLBACK";
  receipt.modelHttpRequests = requests;
  receipt.actualLoopbackModelRequests = 7;
  receipt.fixtureEndQueries = 1;
  receipt.clientFilesChecked = clients.length;
  receipt.coreInClient = false;
} catch (e) {
  receipt.failure = e.message;
  process.exitCode = 1;
} finally {
  for (const res of active) res.destroy();
  await new Promise((resolve) => server.close(resolve));
}
writeFileSync(
  path.join(folder, "receipt.json"),
  JSON.stringify(receipt, null, 2) + "\n",
);
mkdirSync(".artifacts/f1003-process", { recursive: true });
writeFileSync(
  ".artifacts/f1003-process/latest.json",
  JSON.stringify({ receipt: path.join(folder, "receipt.json") }) + "\n",
);
console.log(
  JSON.stringify({
    result: receipt.result,
    receipt: path.join(folder, "receipt.json"),
    failure: receipt.failure,
    realCloudCalls: 0,
  }),
);
