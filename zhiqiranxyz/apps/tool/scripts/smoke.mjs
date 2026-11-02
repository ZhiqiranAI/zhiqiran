import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("SMOKE_FIXTURE_ONLY");
process.env.TOOL_VERIFICATION_ID ??= randomUUID();
process.env.TOOL_FIXTURE_DIRECTORY = path.resolve(
  ".artifacts/fixture-db",
  createHash("sha256").update(process.env.TOOL_VERIFICATION_ID).digest("hex"),
);
const origin = "http://127.0.0.1:3040",
  out = ".artifacts/f0901-http";
await mkdir(out, { recursive: true });
const receipt = {
  result: "FAIL",
  scope: "L2-F09-01",
  verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
  checks: [],
  externalRequests: 0,
  modelCalls: 0,
  realCloudCalls: 0,
  browser: "",
  worker: null,
};
let logs = "",
  browser;
const server = spawn(process.execPath, [".output/server/index.mjs"], {
  env: process.env,
  stdio: ["ignore", "pipe", "pipe"],
});
server.stdout.on("data", (b) => (logs += b));
server.stderr.on("data", (b) => (logs += b));
const call = (p, init = {}) => fetch(origin + p, init);
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error(logs);
    try {
      if ((await call("/api/health")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, logs);
  const catalog = await call("/");
  assert.equal(catalog.status, 200);
  const home = await catalog.text();
  assert.ok(
    home.includes("提示词工作坊") &&
      home.includes("资料问答实验台") &&
      home.includes("准备中"),
  );
  const anonymous = await call("/prompt-optimizer/runs", {
    redirect: "manual",
  });
  assert.equal(anonymous.status, 307);
  assert.ok(anonymous.headers.get("location").includes("/auth/login"));
  receipt.checks.push(
    "actual public SSR and protected nested-route SSO return",
  );
  const info = await (
    await call("/api/login-info?returnTo=%2Fprompt-optimizer%2Fruns")
  ).json();
  assert.equal(info.data.fixture, true);
  const login = await call("/api/auth/fixture-login", {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      "x-csrf-token": info.data.csrfToken,
    },
    body: JSON.stringify({ userId: "u1" }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie()[0].split(";")[0],
    session = await (
      await call("/api/auth/session", { headers: { cookie } })
    ).json(),
    csrf = session.data.csrfToken;
  const protectedPage = await call("/prompt-optimizer/runs", {
    headers: { cookie },
  });
  assert.equal(protectedPage.status, 200);
  assert.equal(protectedPage.headers.get("cache-control"), "private, no-store");
  const html = await protectedPage.text();
  assert.ok(
    !html.includes("sample-other-run") &&
      !html.includes("sample-qa-run") &&
      !html.includes("fixture-only-delegation"),
  );
  for (const p of [
    "/api/tools/prompt-optimizer/runs/sample-other-run",
    "/api/tools/document-qa/runs/sample-prompt-run",
  ]) {
    assert.equal((await call(p, { headers: { cookie } })).status, 404);
  }
  assert.equal(
    (
      await call("/prompt-optimizer/runs/sample-other-run", {
        headers: { cookie },
      })
    ).status,
    404,
  );
  receipt.checks.push(
    "actual SSR/hydration and API owner/tool isolation with uniform private no-store denial",
  );
  assert.equal(
    (
      await call("/api/tools/prompt-optimizer/runs", {
        method: "POST",
        headers: {
          cookie,
          origin: "https://other.invalid",
          "x-csrf-token": csrf,
          "content-type": "application/json",
        },
        body: "{}",
      })
    ).status,
    403,
  );
  const grantInput = {
    toolId: "prompt-optimizer",
    kind: "run",
    resourceId: "sample-prompt-run",
    operation: "resource:read",
    audience: "tool-internal",
  };
  const grant = await (
    await call("/api/delegations", {
      method: "POST",
      headers: {
        cookie,
        origin,
        "x-csrf-token": csrf,
        "content-type": "application/json",
      },
      body: JSON.stringify(grantInput),
    })
  ).json();
  const internal = () =>
    call("/internal/resources/read", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + grant.data.token,
      },
      body: JSON.stringify({
        toolId: "prompt-optimizer",
        kind: "run",
        id: "sample-prompt-run",
      }),
    });
  assert.equal((await internal()).status, 200);
  receipt.checks.push(
    "actual POST Origin/CSRF and short-lived exact-resource delegation transport",
  );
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
      "--no-first-run",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  receipt.browser = browser.version();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) {
      receipt.externalRequests++;
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/auth/login?returnTo=%2Fprompt-optimizer%2Fruns");
  await expect(
    page.getByRole("button", { name: "使用测试账号一" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "使用测试账号一" }).click();
  await page.waitForURL("**/prompt-optimizer/runs");
  const sample = page.getByRole("link", { name: "查看运行 sample-prompt-run" });
  await expect(sample).toBeVisible();
  await expect(page.getByRole("listitem").filter({ has: sample })).toContainText("演示样本");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.screenshot({ path: out + "/tool-390.png", fullPage: true });
  await page.keyboard.press("Tab");
  assert.ok(
    await page.evaluate(() => document.activeElement !== document.body),
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.screenshot({ path: out + "/tool-1366.png", fullPage: true });
  await context.addCookies([
    { name: "zr_xyz_session", value: "expired-and-revoked", url: origin },
  ]);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("heading", { name: "请重新确认访问权限" }),
  ).toBeVisible();
  await expect(sample).toHaveCount(0);
  receipt.checks.push(
    "actual Chromium fixture login, 390px/keyboard, nested tool page and stale protected-view clearing",
  );
  assert.deepEqual(errors, []);
  await context.close();
  await browser.close();
  browser = null;
  const logout = await call("/api/auth/logout", {
    method: "POST",
    headers: { cookie, origin, "x-csrf-token": csrf },
  });
  assert.equal(logout.status, 200);
  assert.equal(
    (
      await call("/api/tools/prompt-optimizer/runs/sample-prompt-run", {
        headers: { cookie },
      })
    ).status,
    401,
  );
  assert.equal((await internal()).status, 403);
  receipt.checks.push(
    "central fixture logout denies both old cookie and outstanding delegated replay",
  );
  async function scan(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) await scan(f);
      else if (/\.(js|html|json|map)$/.test(e.name)) {
        const text = await readFile(f, "utf8");
        for (const marker of [
          "fixture-only-delegation-secret",
          "TOOL_DELEGATION_SECRET",
          "sample-other-run",
          "node:crypto",
          "DATABASE_URL",
        ])
          assert.ok(!text.includes(marker), f + ":" + marker);
      }
    }
  }
  await scan(".output/public");
  receipt.checks.push(
    "client output excludes auth/crypto secrets, server fixture records and database configuration",
  );
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  if (server.exitCode === null)
    await new Promise((resolve) => server.once("exit", resolve));
  await writeFile(out + "/server.log", logs);
}
const worker = spawnSync(process.execPath, ["scripts/fixture-worker.mjs"], {
  env: process.env,
  encoding: "utf8",
});
await writeFile(out + "/worker.log", worker.stdout + worker.stderr);
assert.equal(worker.status, 0, worker.stderr);
receipt.worker = JSON.parse(worker.stdout);
assert.equal(receipt.worker.completedProbes, 1);
assert.equal(receipt.worker.modelCalls, 0);
receipt.checks.push(
  "independent built Worker starts and completes a delegated contract probe after Web process stops",
);
receipt.result = "PASS_TOOL_F0901_LOCAL_HTTP_BROWSER_WORKER";
assert.equal(receipt.externalRequests, 0);
await writeFile(out + "/receipt.json", JSON.stringify(receipt, null, 2) + "\n");
console.log(JSON.stringify(receipt));
