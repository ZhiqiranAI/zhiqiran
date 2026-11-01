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
  throw Error("CONTINUATION_BROWSER_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/continuation-browser", id),
  origin = "http://127.0.0.1:3020";
mkdirSync(out, { recursive: true });
let server,
  browser,
  result = "FAIL",
  logs = "";
const checks = [],
  external = [],
  errors = [],
  pages = [];
async function control(action, kind, taskId) {
  const n = randomUUID();
  server.send({ id: n, action, kind, taskId });
  const p = path.join(out, "control-" + n + ".json");
  for (let i = 0; i < 100 && !existsSync(p); i++) await pause(50);
  const r = JSON.parse(readFileSync(p));
  assert(!r.error, r.error);
  return r.result;
}
const manifest = (kind) => ({
  schema: "lesson-study-v1",
  ...(kind !== "text"
    ? {
        video: {
          blockId: "study." + kind + ".video",
          segments: [
            { assetId: "study.segment-1", captionAssetId: "study.caption-1" },
            { assetId: "study.segment-2", captionAssetId: "study.caption-2" },
          ],
          posterAssetId: "study.poster",
        },
      }
    : {}),
  steps:
    kind === "text"
      ? [
          {
            id: "study.text.step-1",
            title: "阅读与核对",
            blockId: "study.text.body",
          },
        ]
      : [
          {
            id: "study." + kind + ".step-1",
            title: "确认输入",
            blockId:
              "study." + kind + (kind === "mixed" ? ".body-1" : ".video"),
            startMs: 0,
            endMs: 2000,
          },
          {
            id: "study." + kind + ".step-2",
            title: "核对结果",
            blockId:
              "study." + kind + (kind === "mixed" ? ".body-2" : ".video"),
            startMs: 2000,
            endMs: 4000,
          },
        ],
});
async function start() {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_FIXTURE_DIRECTORY: path.join(out, "db"),
      LEARN_STUDY_REHEARSAL: "1",
      LEARN_CONTINUATION_REHEARSAL: "1",
      LEARN_STUDY_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/continuation-fixture.mjs"),
    },
    stdio: ["ignore", "pipe", "pipe", "ipc"],
  });
  server.stdout.on("data", (b) => (logs += b));
  server.stderr.on("data", (b) => (logs += b));
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null) throw Error(logs);
    try {
      if ((await fetch(origin + "/api/health")).ok) break;
    } catch {}
    await pause(100);
  }
}
async function stop() {
  if (server?.exitCode === null) {
    server.kill("SIGTERM");
    await Promise.race([
      new Promise((r) => server.once("close", r)),
      pause(5000),
    ]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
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
  async function login(account, target) {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 1000 },
    });
    await ctx.route("**/*", (r) => {
      if (new URL(r.request().url()).origin !== origin) {
        external.push(r.request().url());
        return r.abort();
      }
      return r.continue();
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
  const graph = JSON.parse(
      readFileSync("content/fixtures/study-media/prerequisites.json"),
    ),
    ctxA = JSON.stringify({ kind: "self_paced", enrollmentId: "study-u1" }),
    ctxB = JSON.stringify({ kind: "self_paced", enrollmentId: "study-u2" }),
    course = (context) =>
      "/learn/courses/study?context=" + encodeURIComponent(context),
    admin = await login("fixture-publisher", "/manage/courses/study/study");
  for (const kind of ["text", "video", "mixed"]) {
    await admin
      .getByLabel("课节", { exact: true })
      .selectOption("study." + kind);
    await admin.getByLabel("映射（JSON）").fill(JSON.stringify(manifest(kind)));
    await admin.getByRole("button", { name: "验证并保存映射" }).click();
    await expect(admin.getByText(/校验已保存/)).toBeVisible();
  }
  graph.lessonGates = [];
  graph.tasks.push({
    ...graph.tasks[1],
    id: "study.retest",
    title: "独立复测待办",
    entryLessonId: "study.text",
    requiredBlockIds: ["study.text.body"],
    requires: [],
  });
  async function publishGraph() {
    await admin.goto(origin + "/manage/courses/study/prerequisites");
    await admin.getByLabel("前置图（JSON）").fill(JSON.stringify(graph));
    await admin.getByText("校验并发布前置图", { exact: true }).click();
    await expect(admin.getByText(/个人前置图已发布/)).toBeVisible();
  }
  async function policy() {
    await admin.goto(origin + "/manage/courses/study/continuation");
    await admin.getByLabel("本轮必修任务ID").fill(
      graph.tasks
        .filter((t) => t.id !== "study.retest")
        .map((t) => t.id)
        .join("\n"),
    );
    await admin.getByLabel("另列复测任务ID").fill("study.retest");
    await admin.getByText("校验并保存完成条件", { exact: true }).click();
    await expect(admin.getByText(/没有写入任何学习结果/)).toBeVisible();
  }
  await publishGraph();
  await policy();
  const url = "/api/learner/courses/study/continuation?enrollmentId=study-u1",
    original =
      '账号原始草稿\n<img src="https://unsafe.invalid/draft" onerror="alert(1)">\n保留原换行。';
  let a = await login("fixture-learner", course(ctxA));
  await expect(a.getByLabel("课节个人草稿")).toBeVisible();
  await a.getByLabel("阅读位置").selectOption("study.text.body");
  await a.getByLabel("课节个人草稿").fill(original);
  await a.getByLabel("本人准备状态").selectOption("ready_to_submit");
  await a.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(a.getByText(/已保存到本人账号/)).toBeVisible();
  const initial = await control("ledger");
  writeFileSync(
    path.join(out, "initial-ledger.json"),
    JSON.stringify(initial, null, 2) + "\n",
  );
  assert.equal(initial.continuations.length, 1);
  assert.equal(initial.receipts.length, 0);
  assert.equal(initial.continuations[0].draft, original);
  await expect(
    a.getByText("本轮课程任务尚未完成", { exact: true }),
  ).toBeVisible();
  checks.push(
    "actual current owner explicitly saves reading exact draft preparation to account, without producing any task or human result",
  );
  const b = await login("fixture-other", course(ctxB));
  await expect(b.getByLabel("课节个人草稿")).toHaveValue("");
  assert.equal((await api(b, url)).status, 403);
  const a2 = await login("fixture-learner", course(ctxA));
  await expect(a2.getByLabel("课节个人草稿")).toHaveValue(original);
  await a2.getByText("从账号保存位置继续", { exact: true }).click();
  await expect(a2).toHaveURL(/#study.text.body/);
  checks.push(
    "two independent browser contexts for the same stable account restore private draft and reading while another account remains empty and cannot reuse enrollment",
  );
  await control("result", "submission");
  await a.reload();
  await a.getByLabel("续学课节").selectOption("study.video");
  await expect(a.getByLabel("课节个人草稿")).toHaveValue("");
  const video = a.getByLabel("课节学习 视频课节").getByLabel("课节视频");
  await video.evaluate(async (el) => {
    el.currentTime = 0.6;
    await el.play();
  });
  await expect
    .poll(() => video.evaluate((el) => el.currentTime))
    .toBeGreaterThan(0.7);
  await video.evaluate((el) => {
    el.pause();
    el.currentTime = 1.4;
  });
  await expect(a.getByText(/账号播放位置：1.4 秒/)).toBeVisible();
  await a.getByLabel("阅读位置").selectOption("study.video.video");
  await a.getByLabel("课节个人草稿").fill("视频核对草稿");
  await a.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(a.getByText(/已保存到本人账号/)).toBeVisible();
  const contact = (await api(a, url)).data.data;
  assert(
    contact.lessons.some(
      (l) =>
        l.lessonId === "study.video" &&
        l.positionMs >= 1300 &&
        l.positionMs <= 1500,
    ),
  );
  assert.equal(contact.completion.courseTasksComplete, false);
  checks.push(
    "actual fixture video decodes and plays and explicit save persists cumulative milliseconds separately from rule or mentor completion",
  );
  await control("correct-text");
  await admin.goto(origin + "/manage/courses/study/study");
  for (const kind of ["text", "video", "mixed"]) {
    await admin
      .getByLabel("课节", { exact: true })
      .selectOption("study." + kind);
    await admin.getByLabel("映射（JSON）").fill(JSON.stringify(manifest(kind)));
    await admin.getByRole("button", { name: "验证并保存映射" }).click();
    await expect(admin.getByText(/校验已保存/)).toBeVisible();
  }
  await publishGraph();
  await a.reload();
  await expect(a.getByLabel("课节个人草稿")).toHaveValue(original);
  assert.deepEqual((await api(a, url)).data.data.lessons, contact.lessons);
  checks.push(
    "real correction of current text followed by explicit media and graph revalidation preserves stable account reading playback draft preparation and revisions",
  );
  await control("result", "submission");
  await control("result", "rule");
  await a.reload();
  await expect(
    a.getByText("本轮课程任务尚未完成", { exact: true }),
  ).toBeVisible();
  await expect(
    a.getByText("导师确认（指定人工确认）：待补练习或确认", { exact: true }),
  ).toBeVisible();
  await control("result", "mentor");
  await a.reload();
  await expect(a.getByText("本轮课程任务完成", { exact: true })).toBeVisible();
  await expect(
    a.getByText("独立复测待办：待复测", { exact: true }),
  ).toBeVisible();
  const completed = (await api(a, url)).data.data.completion;
  assert.equal(
    completed.required.every((t) => t.satisfied),
    true,
  );
  assert.equal(completed.retests[0].satisfied, false);
  checks.push(
    "rule result alone cannot replace designated current human confirmation; all required typed contracts show course tasks complete while independent retest stays pending",
  );
  graph.tasks.push({
    ...graph.tasks[0],
    id: "study.extra",
    title: "新增必修练习",
  });
  await publishGraph();
  await policy();
  await a.reload();
  await expect(
    a.getByText("新增必修练习（提交契约）：待补练习或确认", { exact: true }),
  ).toBeVisible();
  const supplement = (await api(a, url)).data.data.completion;
  assert.equal(supplement.history.length, completed.history.length);
  assert.deepEqual(
    supplement.required.filter((t) => !t.satisfied).map((t) => t.id),
    ["study.extra"],
  );
  assert.equal(supplement.courseTasksComplete, false);
  checks.push(
    "newly published required item keeps earlier completion history and unchanged task contracts while showing only the supplement pending without mastery or certification",
  );
  const before = await control("ledger");
  writeFileSync(
    path.join(out, "before-restart.json"),
    JSON.stringify(before, null, 2) + "\n",
  );
  for (const page of pages) await page.context().close();
  pages.length = 0;
  await stop();
  await start();
  a = await login("fixture-learner", course(ctxA));
  await expect(a.getByLabel("课节个人草稿")).toHaveValue(original);
  await a.getByLabel("续学课节").selectOption("study.video");
  await expect(a.getByLabel("课节个人草稿")).toHaveValue("视频核对草稿");
  await a.getByText("从账号保存位置继续", { exact: true }).click();
  await expect
    .poll(() =>
      a
        .getByLabel("课节学习 视频课节")
        .getByLabel("课节视频")
        .evaluate((el) => el.currentTime),
    )
    .toBeGreaterThan(1.2);
  const after = await control("ledger");
  assert.deepEqual(after.continuations, before.continuations);
  assert.equal(after.receipts.length, before.receipts.length);
  writeFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(after, null, 2) + "\n",
  );
  const exported = await api(a, "/api/account/export");
  assert.equal(exported.status, 200);
  assert(exported.data.data.continuation.some((l) => l.draft === original));
  await a.screenshot({
    path: path.join(out, "continuation-1366.png"),
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: path.join(out, "continuation-390.png"),
    fullPage: true,
  });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await a.getByLabel("课节个人草稿").fill("会话失效时清除");
  assert.equal(
    await a.evaluate(() =>
      Object.values(localStorage).some((v) => v.includes("会话失效时清除")),
    ),
    false,
  );
  await a.context().clearCookies();
  await expect(a.getByText(/已清除私有草稿/)).toBeVisible({ timeout: 10000 });
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  checks.push(
    "actual server and persistent engine restart with fresh login restores exact account records and video resume; own export, desktop/mobile layout and invalid-session draft clearing pass",
  );
  result = "PASS_L20202_ACCOUNT_CONTINUATION_BROWSER";
} finally {
  if (result === "FAIL")
    for (let i = 0; i < pages.length; i++) {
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
  if (server?.exitCode === null) {
    server.kill("SIGTERM");
    await Promise.race([
      new Promise((r) => server.once("close", r)),
      pause(5000),
    ]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
  writeFileSync(path.join(out, "server.log"), logs);
  const proof = {
    task: "L2-F02-02",
    result,
    verificationId: id,
    checks,
    pageErrors: errors,
    externalRequests: external.length,
    realCloudCalls: 0,
    modelCalls: 0,
    gate: "NOT_RUN",
    producerScope:
      "Local independent typed SQL receipt seam; no actual F03 submission,evaluator or mentor queue acceptance",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(proof, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/continuation-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
