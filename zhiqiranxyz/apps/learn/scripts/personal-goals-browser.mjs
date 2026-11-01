import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw Error("GOAL_BROWSER_FIXTURE_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/personal-goals-browser", id),
  origin = "http://127.0.0.1:3020";
mkdirSync(out, { recursive: true });
let server,
  browser,
  result = "FAIL",
  logs = "",
  seq = 0,
  lost = false;
const checks = [],
  external = [],
  errors = [],
  posts = [],
  pages = [];
async function start() {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_FIXTURE_DIRECTORY: path.join(out, "db"),
      LEARN_GOAL_REHEARSAL: "1",
      LEARN_SELF_REHEARSAL: "1",
      LEARN_SELF_REPORT: path.join(out, "self-ledger.json"),
      LEARN_GOAL_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/personal-goals-fixture.mjs"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (b) => (logs += b));
  server.stderr.on("data", (b) => (logs += b));
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null) throw Error(logs);
    try {
      if ((await fetch(origin + "/api/health")).ok) return;
    } catch {}
    await pause(100);
  }
  throw Error("SERVER_TIMEOUT " + logs);
}
async function stop() {
  server.kill("SIGTERM");
  await Promise.race([
    new Promise((r) => server.once("close", r)),
    pause(5000),
  ]);
  if (server.exitCode === null) server.kill("SIGKILL");
}
async function ledger() {
  const n = seq++;
  server.kill("SIGUSR1");
  const file = path.join(out, "ledger-" + n + ".json");
  for (let i = 0; i < 100 && !existsSync(file); i++) await pause(50);
  return JSON.parse(readFileSync(file));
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
  async function login(account, target = "/workspace/goals") {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 1000 },
    });
    await ctx.route("**/*", async (route) => {
      const r = route.request(),
        url = new URL(r.url());
      if (url.origin !== origin) {
        external.push(r.url());
        return route.abort();
      }
      if (url.pathname === "/api/personal/goals" && r.method() === "POST") {
        const body = r.postDataJSON();
        posts.push(body);
        if (body.action === "baseline" && !lost) {
          lost = true;
          await route.fetch();
          return route.abort();
        }
      }
      return route.continue();
    });
    const page = await ctx.newPage();
    pages.push(page);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      origin + "/auth/login?returnTo=" + encodeURIComponent(target),
    );
    await page.getByLabel("合成账号").selectOption(account);
    await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
    await page.waitForURL("**" + target);
    return page;
  }
  const api = (page, url, method = "GET", body) =>
    page.evaluate(
      async ({ url, method, body }) => {
        const session = (await (await fetch("/api/auth/session")).json()).data,
          r = await fetch(url, {
            method,
            headers: {
              "content-type": "application/json",
              "x-csrf-token": session.csrfToken,
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
          });
        return { status: r.status, data: await r.json() };
      },
      { url, method, body },
    );
  let a = await login("fixture-other");
  await expect(a.getByLabel("每周可用分钟")).toHaveValue("");
  await expect(a.getByLabel("关联自学课程")).toHaveValue("");
  await expect(a.getByLabel("本人原始文本")).toHaveCount(0);
  await a.getByLabel("目标", { exact: true }).fill("MANUAL_GOAL 原始目标");
  await a.getByRole("button", { name: "保存目标与时间", exact: true }).click();
  await expect(a.getByText(/目标与可用时间已保存/)).toBeVisible();
  const before = await ledger();
  assert.equal(before.goals.length, 1);
  assert.equal(before.goals[0].minutes_per_week, null);
  assert.equal(before.goals[0].enrollment_id, null);
  assert.equal(before.enrollments.length, 0);
  assert.equal(before.baselines.length, 0);
  checks.push(
    "actual independent tool user creates minimal manual goal with unknown capacity and no course enrollment class session or baseline",
  );
  const raw =
    '本人原始首版\n<img src="https://unsafe.invalid/private" onerror="alert(1)">\n保留换行与原始内容。';
  await a.getByLabel("本人基线任务").fill("独立列出事实与待核对项");
  await a.getByLabel("本人基线状态").selectOption("incomplete");
  await a.getByLabel("本人原始文本").fill(raw);
  await a.getByLabel("允许使用的工具").fill("查原文；AI不得代写基线");
  await a.getByRole("checkbox").check();
  await a.getByText("保存本人原始基线", { exact: true }).click();
  await expect(a.getByText("确认原保存请求", { exact: true })).toBeVisible();
  await expect(a.getByLabel("本人原始文本")).toHaveValue(raw);
  await a.getByText("确认原保存请求", { exact: true }).click();
  await expect(a.getByText(/已保存本人原始基线/)).toBeVisible();
  const afterFirst = await ledger(),
    goal = afterFirst.goals[0],
    first = afterFirst.baselines[0];
  assert.equal(afterFirst.baselines.length, 1);
  assert.equal(first.work, raw);
  assert.equal(first.elapsed_minutes, null);
  assert.equal(first.entry_method, "self_reported_manual");
  assert.equal(first.goal_snapshot.objective, "MANUAL_GOAL 原始目标");
  const attempts = posts.filter((p) => p.action === "baseline");
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.equal(
    await a.getByLabel("基线原始文本 " + first.id).textContent(),
    raw,
  );
  assert.equal(await a.locator("img").count(), 0);
  checks.push(
    "real post committed then response dropped; UI keeps draft and confirms identical request; one immutable original with exact raw text unknown elapsed manual attestation and no HTML execution",
  );
  const b = await login("fixture-learner");
  await expect(
    b.getByRole("button", { name: "打开目标：MANUAL_GOAL 原始目标" }),
  ).toHaveCount(0);
  assert.equal((await api(b, "/api/personal/goals/" + goal.id)).status, 403);
  assert.equal(
    (
      await api(b, "/api/personal/goals", "POST", {
        action: "baseline",
        goalId: goal.id,
        expectedRevision: 1,
        requestId: randomUUID(),
        entry: {
          prompt: "forged",
          state: "completed",
          work: "forged",
          elapsedMinutes: 1,
          allowedTools: "AI",
          usedTools: "AI",
          attested: true,
        },
      })
    ).status,
    403,
  );
  await a.bringToFront();
  await a.getByLabel("本人基线任务").fill("暂时不会完成的任务");
  await a.getByLabel("本人基线状态").selectOption("unable");
  await a.getByLabel("允许使用的工具").fill("尚不使用辅助工具");
  await a.getByRole("checkbox").check();
  await a.getByText("保存本人原始基线", { exact: true }).click();
  await expect(
    a.getByRole("heading", { name: "不会", exact: true }),
  ).toBeVisible();
  const second = await ledger();
  assert.equal(second.baselines.length, 2);
  assert.equal(second.baselines[1].work, "");
  assert.equal(second.baselines[1].elapsed_minutes, null);
  assert.equal(second.taskOutcomes, 0);
  assert.equal(second.prerequisiteReceipts, 0);
  checks.push(
    "other owner cannot read or append; unable baseline saves empty work and unknown time without writing any task outcome or prerequisite passing",
  );
  await a.getByLabel("目标", { exact: true }).fill("MANUAL_GOAL 调整后的目标");
  await a.getByLabel("每周可用分钟").fill("45");
  await a
    .getByText("补充场景、受众与完成标准（可稍后填写）", { exact: true })
    .click();
  await a.getByLabel("使用场景").fill("人工核对资料");
  await a.getByLabel("面向受众").fill("本人");
  await a.getByLabel("希望形成的成果").fill("一张可核对的事实表");
  await a.getByLabel("本人完成标准").fill("每项结论附原始出处");
  await a.getByText("保存目标与时间", { exact: true }).click();
  await expect(a.getByText(/目标与可用时间已保存/)).toBeVisible();
  const changed = await ledger();
  assert.equal(changed.goals[0].minutes_per_week, 45);
  assert.deepEqual(changed.baselines[0], first);
  await a.context().close();
  await b.context().close();
  pages.length = 0;
  await stop();
  logs += "\nSERVER_RESTART\n";
  await start();
  a = await login("fixture-other");
  await a
    .getByRole("button", { name: "打开目标：MANUAL_GOAL 调整后的目标" })
    .click();
  await expect(a.getByLabel("每周可用分钟")).toHaveValue("45");
  await expect(a.getByLabel("基线原始文本 " + first.id)).toBeVisible();
  const reopened = await ledger();
  assert.equal(reopened.baselines.length, 2);
  assert.deepEqual(reopened.baselines[0], first);
  checks.push(
    "manual goal fields can be progressively completed; immutable original and goal snapshot survive target edits and actual server/PGlite directory restart",
  );
  const claim = await api(a, "/api/self/claim", "POST", {
    offeringId: "self-controlled.online",
    expectedPolicyRevision: 1,
  });
  assert.equal(claim.status, 200);
  const enrollmentId = claim.data.data.enrollmentId;
  await a.reload();
  await a
    .getByRole("button", { name: "打开目标：MANUAL_GOAL 调整后的目标" })
    .click();
  await a.getByLabel("关联自学课程").selectOption(enrollmentId);
  await a.getByText("保存目标与时间", { exact: true }).click();
  await expect(a.getByText(/目标与可用时间已保存/)).toBeVisible();
  const admin = await login("fixture-publisher", "/manage/enrollments"),
    offering = (
      await api(admin, "/api/manage/enrollments")
    ).data.data.offerings.find((o) => o.id === "self-controlled.online");
  assert.equal(
    (
      await api(admin, "/api/manage/enrollments", "POST", {
        action: "revoke",
        offeringId: offering.id,
        userId: "fixture-other",
        expectedRevision: offering.enrollments.find(
          (e) => e.id === enrollmentId,
        ).revision,
        requestId: randomUUID(),
      })
    ).status,
    200,
  );
  await a.bringToFront();
  await a.reload();
  await a
    .getByRole("button", { name: "打开目标：MANUAL_GOAL 调整后的目标" })
    .click();
  await expect(a.getByLabel("基线原始文本 " + first.id)).toBeVisible();
  await a.getByLabel("每周可用分钟").fill("0");
  await a.getByText("保存目标与时间", { exact: true }).click();
  await expect(a.getByText(/目标与可用时间已保存/)).toBeVisible();
  const kept = await ledger();
  assert.equal(kept.goals[0].enrollment_id, enrollmentId);
  assert.equal(kept.goals[0].minutes_per_week, 0);
  assert.equal(kept.baselines.length, 2);
  assert.equal(kept.enrollments.length, 1);
  assert.equal(kept.enrollments[0].active, false);
  assert.equal(kept.classes, 0);
  assert.equal(kept.sessions, 0);
  checks.push(
    "course association requires explicit separate claim; actual admin revoke denies course rights while personal goal and original baselines remain editable without replacement enrollment",
  );
  const exported = (await api(a, "/api/account/export")).data.data
    .personalGoalPlans;
  assert.equal(exported.baselines.length, 2);
  assert.equal(exported.baselines[0].work, raw);
  await a.screenshot({
    path: path.join(out, "goals-1366.png"),
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({ path: path.join(out, "goals-390.png"), fullPage: true });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert(
    !(await a.evaluate(
      (raw) => JSON.stringify(localStorage).includes(raw),
      raw,
    )),
  );
  checks.push(
    "owner account export contains original work and provenance;1366/390 actual layout has no overflow and private goal/baseline text is not stored in localStorage",
  );
  await a
    .getByLabel("本人原始文本")
    .fill("PRIVATE_UNSAVED_AFTER_SESSION_REVOKE");
  await a
    .context()
    .addCookies([{ name: "zr_xyz_session", value: "revoked", url: origin }]);
  await expect(a.getByText(/当前身份或目标访问已变化/)).toBeVisible();
  await expect(a.getByLabel("本人原始文本")).toHaveCount(0);
  await expect(
    a.getByText("PRIVATE_UNSAVED_AFTER_SESSION_REVOKE", { exact: true }),
  ).toHaveCount(0);
  const final = await ledger();
  writeFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(final, null, 2) + "\n",
  );
  assert.equal(final.baselines.length, 2);
  assert.equal(final.commands, 6);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  checks.push(
    "current central session revoke clears private rendered drafts and original text; all writes remain manual self-report and no model/cloud/external call occurs",
  );
  result = "PASS_L20201_MANUAL_GOALS_BROWSER";
} finally {
  if (result === "FAIL")
    for (let i = 0; i < pages.length; i++) {
      if (pages[i].isClosed()) continue;
      writeFileSync(
        path.join(out, "page-" + i + ".html"),
        await pages[i].content(),
      );
      await pages[i].screenshot({
        path: path.join(out, "page-" + i + ".png"),
        fullPage: true,
      });
    }
  await browser?.close();
  if (server?.exitCode === null) await stop();
  writeFileSync(path.join(out, "server.log"), logs);
  const proof = {
    task: "L2-F02-01",
    verificationId: id,
    result,
    checks,
    pageErrors: errors,
    externalRequests: external.length,
    modelCalls: 0,
    realCloudCalls: 0,
    gate: "NOT_RUN",
    scope:
      "Manual goal/time/raw baseline only; self-reported origin not forensic proof; F02 account playback/draft continuation and F03 evaluation NOT_RUN",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(proof, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/personal-goals-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
