import http from "node:http";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("ASSETS_PROCESS_FIXTURE_ONLY");
const id = process.env.TOOL_VERIFICATION_ID ?? randomUUID(),
  folder = path.resolve(".artifacts/f1103-process", id);
mkdirSync(folder, { recursive: true });
const requests = [],
  phases = [];
let fixtureError = false;
const provider = http.createServer(async (req, res) => {
  try {
    assert.equal(
      req.headers.authorization,
      "Bearer fixture-assets-process-key",
    );
    let raw = "";
    for await (const c of req) {
      raw += c;
      if (raw.length > 300000) throw Error("SIZE");
    }
    const body = JSON.parse(raw);
    assert.equal(body.model, "fixture-assets-process");
    const optimize = body.messages[0].content.startsWith(
        "Return exactly one JSON object",
      ),
      step = optimize
        ? "source"
        : body.messages[0].content.startsWith("PROCESS revised")
          ? "B"
          : "A";
    requests.push({
      step,
      messages: body.messages,
      model: body.model,
      temperature: body.temperature,
      maxOutputTokens: body.max_completion_tokens,
    });
    const seq = requests.length;
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "x-request-id": "cmp-process-" + seq,
    });
    const frame = (v) =>
      res.write(
        "data: " +
          JSON.stringify({ id: "cmp-process-op-" + seq, ...v }) +
          "\n\n",
      );
    frame({
      choices: [
        {
          index: 0,
          delta: {
            content: optimize
              ? '{"prompt":"PROCESS revised {{name}}"}'
              : "persistent answer " + step,
          },
          finish_reason: null,
        },
      ],
    });
    frame({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
    frame({
      choices: [],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
    res.end("data: [DONE]\n\n");
  } catch {
    fixtureError = true;
    res.destroy();
  }
});
await new Promise((r) => provider.listen(0, "127.0.0.1", r));
const endpoint =
  "http://127.0.0.1:" + provider.address().port + "/v1/chat/completions";
let result = "FAIL";
async function run(phase, kill = false) {
  const child = spawn(
    process.execPath,
    ["scripts/assets-phase.mjs", phase, folder, endpoint],
    { env: process.env, stdio: ["ignore", "pipe", "pipe"] },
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
  const timeout = setTimeout(() => child.kill("SIGKILL"), 45000);
  const status = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (exit, signal) => resolve({ exit, signal }));
  });
  clearTimeout(timeout);
  writeFileSync(path.join(folder, phase + ".log"), stdout + stderr);
  assert.ok(
    kill ? killed && status.signal === "SIGKILL" : status.exit === 0,
    phase + ": " + stdout + stderr,
  );
  phases.push({
    phase,
    ...status,
    ...JSON.parse(stdout.trim().split("\n").at(-1)),
  });
}
try {
  await run("seed");
  await run("crash-after-A", true);
  await run("upgrade");
  await run("rollback");
  await run("lifecycle");
  assert.equal(fixtureError, false);
  assert.equal(requests.length, 8);
  assert.deepEqual(
    requests.slice(2, 5).map((r) => r.step),
    ["A", "source", "B"],
  );
  assert.equal(phases[3].totalSuccesses, 7);
  assert.equal(phases[3].providerSeats, 0);
  assert.equal(phases[3].costActual, 160);
  result = "PASS_F1103_ASSET_UPGRADE_RESTART_ROLLBACK";
} finally {
  provider.closeAllConnections();
  await new Promise((r) => provider.close(r));
  const receipt = {
    result,
    task: "L2-F11-03",
    verificationId: id,
    phases,
    actualLoopbackModelRequests: requests.length,
    requests,
    realCloudCalls: 0,
    realModelCalls: 0,
    gate: "NOT_RUN",
  };
  writeFileSync(
    path.join(folder, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/assets-process-latest.json",
    JSON.stringify({ receipt: path.join(folder, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({
    result,
    receipt: path.join(folder, "receipt.json"),
    requests: requests.length,
    realCloudCalls: 0,
  }),
);
