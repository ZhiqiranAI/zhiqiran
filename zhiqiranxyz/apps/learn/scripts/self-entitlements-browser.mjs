import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw Error("SELF_BROWSER_FIXTURE_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/self-entitlements-browser", id),
  origin = "http://127.0.0.1:3020";
mkdirSync(out, { recursive: true });
let server,
  browser,
  log = "",
  result = "FAIL";
const checks = [],
  external = [],
  errors = [];
async function start() {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_FIXTURE_DIRECTORY: path.join(out, "db"),
      LEARN_SELF_REHEARSAL: "1",
      LEARN_SELF_REPORT: path.join(out, "ledger.json"),
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/self-entitlements-fixture.mjs"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (b) => (log += b));
  server.stderr.on("data", (b) => (log += b));
  for (let i = 0; i < 140; i++) {
    if (server.exitCode !== null) throw Error(log);
    try {
      if ((await fetch(origin + "/api/health")).ok) return;
    } catch {}
    await pause(100);
  }
  throw Error("SERVER_NOT_READY " + log);
}
async function stop() {
  server.kill("SIGTERM");
  await Promise.race([
    new Promise((r) => server.once("close", r)),
    pause(5000),
  ]);
  if (server.exitCode === null) server.kill("SIGKILL");
}
try {
  await start();
  const require = createRequire(
      path.join(
        homedir(),
        ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
      ),
    ),
    { chromium, expect } = require("playwright/test");
  browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  async function pageFor(account, target = "/workspace/courses") {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 1000 },
    });
    await context.route("**/*", (r) => {
      if (new URL(r.request().url()).origin !== origin) {
        external.push(r.request().url());
        return r.abort();
      }
      return r.continue();
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      origin + "/auth/login?returnTo=" + encodeURIComponent(target),
    );
    await page.getByLabel("合成账号").selectOption(account);
    await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
    await page.waitForURL("**" + target);
    return page;
  }
  const a = await pageFor("fixture-learner"),
    b = await pageFor("fixture-other"),
    admin = await pageFor("fixture-publisher", "/manage/enrollments");
  const api = (page, url, method = "GET", body) =>
    page.evaluate(
      async ({ url, method, body }) => {
        const session = (await (await fetch("/api/auth/session")).json()).data;
        const r = await fetch(url, {
          method,
          headers: {
            "content-type": "application/json",
            "x-csrf-token": session.csrfToken,
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        return { status: r.status, body: await r.json() };
      },
      { url, method, body },
    );
  await expect(a.getByText(/首次领取起有效 30 天/)).toBeVisible();
  await expect(a.getByText("进入当前获准课程")).toHaveCount(0);
  await a.getByRole("button", { name: "领取 独立自学受控样课" }).click();
  await expect(a.getByText("进入当前获准课程")).toBeVisible();
  await b.getByRole("button", { name: "领取 独立自学受控样课" }).click();
  await expect(b.getByText("进入当前获准课程")).toBeVisible();
  const mine = async (page) =>
    (await api(page, "/api/self/courses")).body.data.offerings.find(
      (x) => x.id === "self-controlled.online",
    ).enrollments[0];
  const ea = await mine(a),
    eb = await mine(b);
  assert.notEqual(ea.id, eb.id);
  assert.equal(ea.userId, null);
  const duplicate = await api(a, "/api/self/claim", "POST", {
    offeringId: "self-controlled.online",
    expectedPolicyRevision: 1,
  });
  assert.equal(duplicate.body.data.enrollmentId, ea.id);
  assert.equal(
    Date.parse(duplicate.body.data.validUntil),
    Date.parse(ea.validUntil),
  );
  checks.push(
    "two no-class accounts claim independently; visible personal expiry; duplicate claim does not extend",
  );
  const readUrl = (e) =>
    "/api/learner/courses/self-controlled?context=" +
    encodeURIComponent(
      JSON.stringify({ kind: "self_paced", enrollmentId: e.id }),
    );
  assert.equal((await api(b, readUrl(ea))).status, 403);
  await a.getByText("进入当前获准课程").click();
  await expect(a.getByText(/SELF_CONTROLLED_BODY/)).toBeVisible();
  await a.reload();
  await expect(a.getByText(/SELF_CONTROLLED_BODY/)).toBeVisible();
  assert.equal((await api(a, "/api/manage/enrollments")).status, 403);
  checks.push(
    "actual learner page reads published self entry after refresh; cross-user enrollment and management reads denied",
  );
  const payload = {
    action: "revoke",
    offeringId: "self-controlled.online",
    userId: "fixture-learner",
    expectedRevision: 1,
    requestId: randomUUID(),
  };
  assert.equal(
    (await api(admin, "/api/manage/enrollments", "POST", payload)).status,
    200,
  );
  assert.equal((await api(a, readUrl(ea))).status, 403);
  assert.equal(
    (
      await api(a, "/api/self/claim", "POST", {
        offeringId: "self-controlled.online",
        expectedPolicyRevision: 1,
      })
    ).status,
    403,
  );
  assert.equal((await api(b, readUrl(eb))).status, 200);
  await a.goto(origin + "/workspace/courses");
  await expect(a.getByText(/本人权益 · 已撤销/)).toBeVisible();
  await expect(a.getByText("进入当前获准课程")).toHaveCount(0);
  checks.push(
    "admin revoke stops new content/claim immediately, preserves original records and never affects the other learner",
  );
  await admin.reload();
  await admin.getByLabel("目标账号").fill("fixture-learner");
  await admin
    .getByLabel("生效时间（ISO，含时区）")
    .fill("2020-01-01T00:00:00Z");
  await admin
    .getByLabel("到期时间（ISO，含时区）")
    .fill("2098-01-01T00:00:00Z");
  await admin.getByText("授予或恢复 独立自学受控样课").click();
  await expect(admin.getByText("操作已保存。")).toBeVisible();
  await a.reload();
  await expect(a.getByText("进入当前获准课程")).toBeVisible();
  assert.equal((await mine(a)).id, ea.id);
  assert.equal((await api(a, readUrl(ea))).status, 200);
  checks.push(
    "administrator UI restores same enrollment; self claim never creates a replacement state",
  );
  await a.screenshot({ path: path.join(out, "self-1366.png"), fullPage: true });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({ path: path.join(out, "self-390.png"), fullPage: true });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  checks.push("1366 and390 actual screenshots; no narrow viewport overflow");
  await stop();
  await start();
  const reopened = await pageFor("fixture-learner");
  await expect(reopened.getByText("进入当前获准课程")).toBeVisible();
  const after = await mine(reopened);
  assert.equal(after.id, ea.id);
  assert.equal(after.revision, 3);
  assert.equal((await api(reopened, readUrl(ea))).status, 200);
  checks.push(
    "actual server and PGlite directory restart retain claim/revoke/restore identity without auto granting again",
  );
  await reopened
    .context()
    .addCookies([{ name: "zr_xyz_session", value: "revoked", url: origin }]);
  await reopened.evaluate(() => dispatchEvent(new Event("focus")));
  await expect(reopened.getByText("进入当前获准课程")).toHaveCount(0);
  checks.push(
    "revoked central session masks personal entitlement content on return",
  );
  server.kill("SIGUSR2");
  for (let i = 0; i < 100 && !existsSync(path.join(out, "ledger.json")); i++)
    await pause(50);
  const ledger = JSON.parse(readFileSync(path.join(out, "ledger.json")));
  assert.equal(ledger.enrollments.length, 2);
  assert.equal(ledger.classes, 0);
  assert.equal(ledger.sessions, 0);
  assert(
    ledger.enrollments.every(
      (e) => e.class_id === null && e.mode === "self_paced_online",
    ),
  );
  assert(ledger.goals.some((g) => g.id === "local-goal"));
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  result = "PASS_L20101_SELF_ENTITLEMENTS_BROWSER";
} finally {
  await browser?.close();
  if (server?.exitCode === null) await stop();
  writeFileSync(path.join(out, "server.log"), log);
  const receipt = {
    task: "L2-F01-01",
    result,
    verificationId: id,
    checks,
    pageErrors: errors,
    externalRequests: external.length,
    modelCalls: 0,
    realCloudCalls: 0,
    gate: "NOT_RUN",
    scope:
      "controlled actual SSR/PGlite entitlement flow; media/prerequisite/full package and native PG/real SSO NOT_RUN",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/self-entitlements-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
