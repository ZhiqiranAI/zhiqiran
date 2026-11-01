import http from "node:http";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
const out = path.join(app, ".artifacts/f1002-process");
mkdirSync(out, { recursive: true });
const active = new Set();
const requests = [];
const server = http.createServer(async (req, res) => {
  try {
    assert.equal(req.method, "POST");
    assert.equal(req.url, "/v1/chat/completions");
    assert.equal(req.headers.authorization, "Bearer fixture-wire-key-f1002");
    let text = "";
    for await (const c of req) {
      text += c;
      if (text.length > 100000) throw Error("FIXTURE_REQUEST_LIMIT");
    }
    const body = JSON.parse(text),
      id = requests.length + 1;
    assert.equal(body.model, "fixture-f1002");
    const joined = body.messages.map((m) => m.content).join("\n");
    const cancel = joined.includes("smoke-cancel"),
      test = joined.includes("smoke-test"),
      repair =
        joined.includes("smoke-repair") &&
        !body.messages.some((m) => m.role === "assistant");
    requests.push({
      id,
      model: body.model,
      maxOutputTokens: body.max_completion_tokens,
      kind: cancel
        ? "cancel"
        : test
          ? "test"
          : repair
            ? "invalid-structure"
            : "valid",
    });
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "x-request-id": "fixture-request-" + id,
    });
    active.add(res);
    res.once("close", () => active.delete(res));
    const frame = (v) =>
      res.write(
        "data: " +
          JSON.stringify({ id: "fixture-operation-" + id, ...v }) +
          "\n\n",
      );
    frame({
      choices: [
        {
          index: 0,
          delta: {
            content: cancel
              ? '{"prompt":"'
              : test
                ? "受控测试回答"
                : repair
                  ? "not JSON"
                  : '{"prompt":"固定受控改写"}',
          },
          finish_reason: null,
        },
      ],
    });
    if (cancel) return; // Client abort is observed, but no provider-cancel proof is fabricated.
    frame({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
    frame({
      choices: [],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
    res.end("data: [DONE]\n\n");
  } catch {
    res.destroy();
    server.fixtureError = true;
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const endpoint =
  "http://127.0.0.1:" + server.address().port + "/v1/chat/completions";
let result;
try {
  const child = spawn(
    process.execPath,
    [
      "scripts/prompt-smoke-worker.mjs",
      endpoint,
      path.join(out, "worker.json"),
    ],
    { cwd: app, env: process.env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let log = "";
  child.stdout.on("data", (c) => {
    log += c;
  });
  child.stderr.on("data", (c) => {
    log += c;
  });
  const timeout = setTimeout(() => child.kill("SIGKILL"), 60000);
  result = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve({ code, signal }));
  });
  clearTimeout(timeout);
  writeFileSync(path.join(out, "worker.log"), log);
  assert.equal(result.code, 0, log);
  assert.equal(result.signal, null);
  assert.equal(server.fixtureError, undefined);
  assert.equal(requests.length, 5);
  assert.equal(
    requests.filter((x) => x.kind === "invalid-structure").length,
    1,
  );
  const worker = JSON.parse(readFileSync(path.join(out, "worker.json")));
  assert.equal(worker.result, "PASS_F1002_BUILT_WORKER_CONTROLLED");
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
  const marker = readFileSync(
    "../../packages/prompt-optimizer-adapter/releases/core.cjs.gz",
  )
    .toString("base64")
    .slice(0, 160);
  const clients = walk(".output/public").filter((f) => /\.(?:js|mjs)$/.test(f)),
    workers = walk(".output/worker").filter((f) => f.endsWith(".mjs"));
  assert.ok(clients.length && workers.length);
  assert.ok(
    workers.some((f) => readFileSync(f, "utf8").includes(marker)),
    "core must ship inside Worker",
  );
  for (const f of clients) {
    const text = readFileSync(f, "utf8");
    assert.ok(
      !text.includes(marker) &&
        !text.includes("UNSUPPORTED_CORE_LLM_OPERATION") &&
        !text.includes("fixture-wire-key-f1002"),
      "server core/credential leaked to browser",
    );
  }
  const receipt = {
    result: "PASS_F1002_FIXED_CORE_HTTP_WORKER",
    verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
    worker,
    child: result,
    requests,
    actualLoopbackHttpRequests: 5,
    providerSdkRetries: 0,
    clientFilesChecked: clients.length,
    coreInWorker: true,
    coreInClient: false,
    realCloudCalls: 0,
    realModelCalls: 0,
    gate: "NOT_RUN",
    checks: [
      "built-worker-import",
      "durable-real-core-and-HTTP",
      "one-format-repair-two-attempts",
      "abort-retains-provider-seat-and-cost",
      "formal-core-test-probe",
      "client-core-and-credential-boundary",
    ],
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  console.log(JSON.stringify(receipt));
} finally {
  for (const response of active) response.destroy();
  await new Promise((resolve) => server.close(resolve));
}
