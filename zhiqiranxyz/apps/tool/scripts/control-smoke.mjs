import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("F0903_FIXTURE_ONLY");
process.env.TOOL_VERIFICATION_ID ??= randomUUID();
const app = fileURLToPath(new URL("../", import.meta.url)),
  out = path.join(app, ".artifacts/f0903-http");
await mkdir(out, { recursive: true });
process.env.TOOL_FIXTURE_DIRECTORY = path.join(
  app,
  ".artifacts/fixture-db",
  createHash("sha256").update(process.env.TOOL_VERIFICATION_ID).digest("hex"),
);
const receipt = {
  task: "L2-F09-03",
  verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
  result: "FAIL",
  checks: [],
  realCloudCalls: 0,
  modelCalls: 0,
  externalRequests: 0,
};
const harness = spawn(process.execPath, ["scripts/control-harness.mjs"], {
  cwd: app,
  env: {
    ...process.env,
    TOOL_FIXTURE_DIRECTORY: path.join(out, "db-" + randomUUID()),
  },
  stdio: ["ignore", "pipe", "pipe", "ipc"],
});
let logs = "",
  web,
  browser,
  seq = 0;
const pending = new Map();
harness.stdout.on("data", (b) => (logs += b));
harness.stderr.on("data", (b) => (logs += b));
const ready = new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(Error("HARNESS_TIMEOUT")), 30000);
  harness.on("message", (m) => {
    if (m.ready) {
      clearTimeout(t);
      resolve();
    } else {
      const p = pending.get(m.id);
      if (p) {
        pending.delete(m.id);
        m.error ? p.reject(Error(m.error)) : p.resolve(m.data);
      }
    }
  });
  harness.once("error", reject);
  harness.once("exit", (code) => {
    if (code !== 0) reject(Error("HARNESS_EXIT:" + code));
  });
});
function control(command, ...args) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error("CONTROL_TIMEOUT"));
    }, 30000);
    pending.set(id, {
      resolve: (d) => {
        clearTimeout(timer);
        resolve(d);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    harness.send({ id, command, args });
  });
}
const origin = "http://127.0.0.1:3041";
async function call(url, s, method = "GET", body, extra = {}) {
  return fetch(origin + url, {
    method,
    headers: {
      ...(s ? { cookie: s.cookie, "x-csrf-token": s.csrf } : {}),
      origin,
      "content-type": "application/json",
      ...extra,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function login(user) {
  const info = await (await call("/api/login-info")).json(),
    r = await call(
      "/api/auth/fixture-login",
      { csrf: info.data.csrfToken },
      "POST",
      { userId: user },
    );
  assert.equal(r.status, 200);
  const cookie = r.headers.getSetCookie()[0].split(";")[0],
    session = await (await call("/api/auth/session", { cookie })).json();
  return { cookie, csrf: session.data.csrfToken };
}
async function create(s, key, tool = "prompt-optimizer") {
  const r = await call("/api/tools/" + tool + "/runs", s, "POST", {
    operation: tool === "prompt-optimizer" ? "optimize" : "qa",
    idempotencyKey: key,
    input: { text: "fixture-only input" },
  });
  assert.equal(r.status, 202);
  return (await r.json()).data;
}
async function frame(reader) {
  let text = "";
  for (;;) {
    const v = await reader.read();
    if (v.done) return text;
    text += new TextDecoder().decode(v.value);
    if (text.includes("\n\n")) return text;
  }
}
try {
  await ready;
  const user = await login("u1"),
    manager = await login("u2");
  assert.equal((await call("/api/manage/tools", user)).status, 403);
  const run = await create(user, "query");
  await control("step", run.id);
  const before = await control("counts");
  for (let i = 0; i < 3; i++) {
    const r = await call(
      "/api/runs/" + run.id + "?expectedToolId=prompt-optimizer",
      user,
    );
    assert.equal(r.status, 200);
    assert.equal((await r.json()).data.state, "succeeded");
  }
  assert.deepEqual(await control("counts"), before);
  receipt.checks.push(
    "actual authenticated durable query/replay keeps original run, result and dispatch count",
  );
  const stream =
    "/api/runs/" + run.id + "/events?expectedToolId=prompt-optimizer";
  let res = await call(stream, user),
    rd = res.body.getReader();
  assert.match(await frame(rd), /id: 1/);
  await rd.cancel();
  res = await call(stream, user, "GET", undefined, { "last-event-id": "1" });
  rd = res.body.getReader();
  assert.match(await frame(rd), /id: 2/);
  await rd.cancel();
  assert.deepEqual(await control("counts"), before);
  receipt.checks.push(
    "actual SSE id continuation and client disconnect neither re-executes nor cancels",
  );
  assert.equal(
    (await call(stream, user, "GET", undefined, { "last-event-id": "999" }))
      .status,
    409,
  );
  assert.equal((await call(stream, manager)).status, 404);
  await control("register");
  await control("entitle", "u1", "synthetic-third", true, Date.now() + 60000);
  assert.equal(
    (
      await call("/api/manage/tools/synthetic-third", manager, "POST", {
        action: "publish",
        expectedRevision: 1,
      })
    ).status,
    200,
  );
  const catalog = (await (await call("/api/tools")).json()).data;
  assert.equal(catalog[0].id, "synthetic-third");
  const third = await create(user, "third", "synthetic-third");
  await control("step", third.id);
  receipt.checks.push(
    "actual role/CAS publication and a third synthetic tool use the same generic ledger and directory order",
  );
  const active = await create(user, "active");
  res = await call(
    "/api/runs/" + active.id + "/events?expectedToolId=prompt-optimizer",
    user,
  );
  rd = res.body.getReader();
  await frame(rd);
  assert.equal(
    (
      await call("/api/manage/tools/prompt-optimizer", manager, "POST", {
        action: "disable",
        expectedRevision: 1,
      })
    ).status,
    200,
  );
  assert.match(await frame(rd), /access_changed/);
  await rd.cancel();
  assert.equal(
    (
      await call(
        "/api/runs/" + active.id + "?expectedToolId=prompt-optimizer",
        user,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await call("/api/manage/tools/prompt-optimizer", manager, "POST", {
        action: "publish",
        expectedRevision: 2,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await (
        await call(
          "/api/runs/" + active.id + "?expectedToolId=prompt-optimizer",
          user,
        )
      ).json()
    ).data.state,
    "failed",
  );
  receipt.checks.push(
    "actual disable stops reads and current SSE; republish does not revive the retired parent",
  );
  const resourcePath =
    "/api/resources/" + run.id + "?expectedToolId=prompt-optimizer";
  assert.equal(
    (await call(resourcePath, user, "DELETE", { expectedRevision: 1 })).status,
    200,
  );
  assert.equal(
    (
      await call(
        "/api/runs/" + run.id + "?expectedToolId=prompt-optimizer",
        user,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await call(
        "/api/resources/" + run.id + "/restore?expectedToolId=prompt-optimizer",
        user,
        "POST",
        { expectedRevision: 2 },
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await (
        await call(
          "/api/runs/" + run.id + "?expectedToolId=prompt-optimizer",
          user,
        )
      ).json()
    ).data.state,
    "succeeded",
  );
  receipt.checks.push(
    "actual delete/restore is revision-bound, hides payload and preserves the original terminal/usage",
  );
  await control("resource", "source-contract");
  const bound = await create(user, "source-bound");
  await control("bind", bound.id, ["source-contract"], 1);
  assert.equal(
    (
      await call(
        "/api/resources/source-contract?expectedToolId=prompt-optimizer",
        user,
        "DELETE",
        { expectedRevision: 1 },
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        "/api/runs/" + bound.id + "?expectedToolId=prompt-optimizer",
        user,
      )
    ).status,
    404,
  );
  receipt.checks.push(
    "actual source contract deletion blocks dependent run delivery without model dispatch",
  );
  receipt.counts = await control("counts");
  assert.equal(receipt.counts.attempts, 2);
  assert.equal(receipt.counts.transportInvocations, 2);
  assert.equal(receipt.counts.modelCalls, 0);
  // Separate real SSR/browser path, backed by the normal guarded Web composition.
  let webLog = "";
  web = spawn(process.execPath, [".output/server/index.mjs"], {
    cwd: app,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  web.stdout.on("data", (b) => (webLog += b));
  web.stderr.on("data", (b) => (webLog += b));
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch("http://127.0.0.1:3040/api/health")).ok) break;
    } catch {}
    if (i === 199) throw Error("WEB_TIMEOUT");
    await new Promise((r) => setTimeout(r, 100));
  }
  const require = createRequire(
    path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
    ),
  );
  const { chromium, expect } = require("playwright/test");
  browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  receipt.browser = browser.version();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== "http://127.0.0.1:3040") {
      receipt.externalRequests++;
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    "http://127.0.0.1:3040/auth/login?returnTo=%2Fmanage%2Ftools",
  );
  await page.getByRole("button", { name: "使用测试账号二" }).click();
  await page.waitForURL("**/manage/tools");
  await expect(
    page.getByRole("heading", { name: "工具管理", exact: true }),
  ).toBeVisible();
  const input = page.getByRole("spinbutton", { name: "提示词工作坊目录顺序" });
  await input.fill("8");
  await input.press("Tab");
  await expect(page.getByRole("status")).toContainText("清单已更新");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.screenshot({
    path: path.join(out, "manage-390.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.screenshot({
    path: path.join(out, "manage-1366.png"),
    fullPage: true,
  });
  await page.goto(
    "http://127.0.0.1:3040/auth/login?returnTo=%2Fmanage%2Ftools",
  );
  await page.getByRole("button", { name: "使用测试账号一" }).click();
  await page.waitForURL("**/manage/tools");
  await expect(page.getByRole("alert")).toContainText("无工具管理职责");
  await expect(page.getByRole("button", { name: "发布工具" })).toHaveCount(0);
  assert.deepEqual(errors, []);
  receipt.checks.push(
    "actual Chromium management SSR, 390px/keyboard ordering and user-without-role denial",
  );
  await context.close();
  await browser.close();
  browser = null;
  await writeFile(path.join(out, "web.log"), webLog);
  receipt.result = "PASS_F0903_HTTP_SSE_MANAGEMENT_LIFECYCLE";
} catch (e) {
  receipt.failure = e.message;
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (web) {
    web.kill("SIGTERM");
    await new Promise((resolve) => {
      web.once("exit", resolve);
      setTimeout(() => {
        web.kill("SIGKILL");
        resolve();
      }, 10000).unref();
    });
  }
  try {
    await control("shutdown");
  } catch {
    harness.kill("SIGKILL");
  }
  await writeFile(path.join(out, "harness.log"), logs);
  await writeFile(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify({
    result: receipt.result,
    checks: receipt.checks.length,
    failure: receipt.failure,
    realCloudCalls: 0,
    receipt: ".artifacts/f0903-http/receipt.json",
  }),
);
