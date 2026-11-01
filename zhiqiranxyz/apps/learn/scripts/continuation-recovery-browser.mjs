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
  out = path.resolve(".artifacts/continuation-recovery-browser", id),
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
      LEARN_RECOVERY_REHEARSAL: "1",
      LEARN_STUDY_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/continuation-recovery-fixture.mjs"),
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
  await admin.goto(origin + "/manage/courses/study/prerequisites");
  await admin.getByLabel("前置图（JSON）").fill(JSON.stringify(graph));
  await admin.getByText("校验并发布前置图", { exact: true }).click();
  await expect(admin.getByText(/个人前置图已发布/)).toBeVisible();
  const url = "/api/learner/courses/study/continuation?enrollmentId=study-u1";
  let a = await login("fixture-learner", course(ctxA));
  const b = await login("fixture-learner", course(ctxA)),
    other = await login("fixture-other", course(ctxB));
  for (const p of [a, b, other]) p.on("dialog", (d) => d.accept());
  let blockB = false,
    loseAfter = false,
    loseBefore = false;
  const posts = [];
  await a
    .context()
    .route("**/api/learner/courses/study/continuation?*", async (route) => {
      const request = route.request();
      if (request.method() === "POST") {
        posts.push({
          body: request.postData(),
          payload: request.postDataJSON(),
        });
        if (loseAfter) {
          loseAfter = false;
          await route.fetch();
          return route.abort();
        }
        if (loseBefore) {
          loseBefore = false;
          return route.abort();
        }
      }
      return route.continue();
    });
  await b
    .context()
    .route("**/api/learner/courses/study/continuation?*", (route) =>
      blockB && route.request().method() === "GET"
        ? route.abort()
        : route.continue(),
    );
  await expect(a.getByLabel("课节个人草稿")).toHaveValue("");
  await expect(b.getByLabel("课节个人草稿")).toHaveValue("");
  blockB = true;
  await b.getByLabel("课节个人草稿").fill("设备B冲突前原始填写");
  await a.getByLabel("阅读位置").selectOption("study.text.body");
  await a.getByLabel("课节个人草稿").fill("设备A账号首版");
  await a.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(a.getByText(/已保存到本人账号/)).toBeVisible();
  await b.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(b.getByText(/修订冲突，填写保留/)).toBeVisible();
  await expect(b.getByLabel("课节个人草稿")).toHaveValue("设备B冲突前原始填写");
  await expect(
    b.getByText("保存阅读、播放与草稿", { exact: true }),
  ).toBeDisabled();
  blockB = false;
  await b.getByText("读取最新修订，保留填写", { exact: true }).click();
  await expect(
    b.getByText("保存阅读、播放与草稿", { exact: true }),
  ).toBeEnabled();
  await b.getByText("查看账号最新记录以比较", { exact: true }).click();
  await expect(b.getByText("设备A账号首版", { exact: true })).toBeVisible();
  await b.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(b.getByText(/已保存到本人账号/)).toBeVisible();
  await a.reload();
  await expect(a.getByLabel("课节个人草稿")).toHaveValue("设备B冲突前原始填写");
  assert.equal((await api(a, url)).data.data.lessons[0].revision, 2);
  checks.push(
    "two independent current-owner clients interleave stale edits; loser keeps exact input and explicitly refreshes revision before saving; both converge to revision2 without last-writer-wins",
  );
  const video = a.getByLabel("课节学习 视频课节").getByLabel("课节视频");
  await video.evaluate(async (el) => {
    el.muted = true;
    el.loop = true;
    await el.play();
  });
  await expect.poll(() => video.evaluate((el) => el.paused)).toBe(false);
  await a.getByText("保存并暂停账号续学", { exact: true }).click();
  await expect(a.getByText(/已保存并暂停/)).toBeVisible();
  await expect.poll(() => video.evaluate((el) => el.paused)).toBe(true);
  await expect(b.getByLabel("课节个人草稿")).toBeDisabled();
  const paused = (await api(a, url)).data.data;
  assert.equal(paused.session.state, "paused");
  assert.equal(paused.session.revision, 1);
  assert.equal(paused.lessons[0].revision, 3);
  await b.getByText("读取最新修订，保留填写", { exact: true }).click();
  await expect(b.getByText("恢复账号续学", { exact: true })).toBeEnabled();
  await b.getByText("恢复账号续学", { exact: true }).click();
  await expect(b.getByText(/账号续学已恢复/)).toBeVisible();
  const stale = {
    ...posts[0].payload,
    requestId: randomUUID(),
    expectedRevision: 3,
    expectedSessionRevision: 0,
    draft: "旧设备不得覆盖",
  };
  assert.equal((await api(a, url, "POST", stale)).status, 409);
  await a.getByText("读取最新修订，保留填写", { exact: true }).click();
  await expect(a.getByText(/状态修订 2/)).toBeVisible();
  checks.push(
    "pause atomically checkpoints revision3 and generation1, stops real playing video and freezes another client; explicit resume generation2 rejects old-device generation0 even with latest lesson revision",
  );
  await a
    .getByLabel("课节个人草稿")
    .fill("已经提交但响应丢失\n<private>原文</private>");
  loseAfter = true;
  await a.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(
    a.getByText("查询原保存结果（不提交）", { exact: true }),
  ).toBeVisible();
  const committed = posts.at(-1);
  await a.reload();
  await expect(
    a.getByText("恢复中断填写（不提交）", { exact: true }),
  ).toBeVisible();
  await a.getByText("恢复中断填写（不提交）", { exact: true }).click();
  await expect(
    a.getByText("查询原保存结果（不提交）", { exact: true }),
  ).toBeVisible();
  await a.getByText("查询原保存结果（不提交）", { exact: true }).click();
  await expect(a.getByText(/原请求已确认成功/)).toBeVisible();
  assert.equal(
    posts.filter((p) => p.payload.requestId === committed.payload.requestId)
      .length,
    1,
  );
  assert.equal((await api(a, url)).data.data.lessons[0].revision, 4);
  checks.push(
    "real POST commits then response is deliberately lost; same-tab reload restores frozen original request only after authorized read, read-only lookup confirms success with no second POST",
  );
  await a.getByLabel("课节个人草稿").fill("未到达服务器的填写，恢复后仍保留");
  loseBefore = true;
  await a.getByText("保存阅读、播放与草稿", { exact: true }).click();
  await expect(
    a.getByText("查询原保存结果（不提交）", { exact: true }),
  ).toBeVisible();
  const unsent = posts.at(-1);
  await a.reload();
  await a.getByText("恢复中断填写（不提交）", { exact: true }).click();
  await a.getByText("查询原保存结果（不提交）", { exact: true }).click();
  await expect(a.getByText(/不推断成功或零次执行/)).toBeVisible();
  await expect(a.getByLabel("课节个人草稿")).toBeDisabled();
  await a.getByText("确认原保存请求", { exact: true }).click();
  await expect(a.getByText(/已保存到本人账号/)).toBeVisible();
  const same = posts.filter(
    (p) => p.payload.requestId === unsent.payload.requestId,
  );
  assert.equal(same.length, 2);
  assert.equal(same[0].body, same[1].body);
  assert.equal((await api(a, url)).data.data.lessons[0].revision, 5);
  checks.push(
    "transport lost before dispatch survives tab reload, not-found remains unknown without claiming zero execution, explicit retry uses byte-identical UUID/body and creates exactly one new revision",
  );
  await expect(other.getByLabel("课节个人草稿")).toHaveValue("");
  assert.equal((await api(other, url)).status, 403);
  assert.equal(
    (
      await api(
        other,
        url.replace(
          "/continuation?",
          "/continuation/requests/" + committed.payload.requestId + "?",
        ),
      )
    ).status,
    403,
  );
  await b.getByText("读取最新修订，保留填写", { exact: true }).click();
  await b.getByText("放弃本页未保存填写", { exact: true }).click();
  await expect(b.getByLabel("课节个人草稿")).toHaveValue(
    "未到达服务器的填写，恢复后仍保留",
  );
  checks.push(
    "other owner cannot query state or known acknowledgement using A enrollment; second same-owner context explicitly adopts latest record and converges to recovered revision5",
  );
  await a.getByText("保存并暂停账号续学", { exact: true }).click();
  await expect(a.getByText(/已保存并暂停/)).toBeVisible();
  const before = await control("ledger");
  writeFileSync(
    path.join(out, "before-restart.json"),
    JSON.stringify(before, null, 2) + "\n",
  );
  assert.equal(before.lifecycle[0].state, "paused");
  assert.equal(before.lifecycle[0].revision, 3);
  assert.equal(before.continuations[0].revision, 6);
  for (const p of pages) await p.context().close();
  pages.length = 0;
  await stop();
  await start();
  a = await login("fixture-learner", course(ctxA));
  a.on("dialog", (d) => d.accept());
  await expect(a.getByText("恢复账号续学", { exact: true })).toBeVisible();
  await expect(a.getByLabel("课节个人草稿")).toHaveValue(
    "未到达服务器的填写，恢复后仍保留",
  );
  const reopened = await control("ledger");
  assert.deepEqual(reopened.continuations, before.continuations);
  assert.deepEqual(reopened.lifecycle, before.lifecycle);
  writeFileSync(
    path.join(out, "reopened.json"),
    JSON.stringify(reopened, null, 2) + "\n",
  );
  await a.getByText("恢复账号续学", { exact: true }).click();
  await expect(a.getByText(/账号续学已恢复/)).toBeVisible();
  const final = await control("ledger");
  assert.equal(final.lifecycle[0].state, "active");
  assert.equal(final.lifecycle[0].revision, 4);
  assert.equal(final.continuations[0].revision, 6);
  assert.equal(final.requests.length, 8);
  assert.equal(final.receipts.length, 0);
  writeFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(final, null, 2) + "\n",
  );
  checks.push(
    "actual server and PGlite close reopen preserve paused generation3 exact draft revision6 and request history; fresh authenticated client resumes generation4 without changing original record, task result or pending completion",
  );
  await a.screenshot({
    path: path.join(out, "recovery-1366.png"),
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: path.join(out, "recovery-390.png"),
    fullPage: true,
  });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await a.getByLabel("课节个人草稿").fill("会话失效必须清理的标签页副本");
  await expect
    .poll(() =>
      a.evaluate(() =>
        Object.keys(sessionStorage).some((k) =>
          k.startsWith("learn:continuation-recovery:v1:"),
        ),
      ),
    )
    .toBe(true);
  assert.equal(
    await a.evaluate(() =>
      Object.values(localStorage).some((v) => v.includes("会话失效必须清理")),
    ),
    false,
  );
  await a.context().clearCookies();
  await expect(a.getByText(/已清除私有草稿/)).toBeVisible({ timeout: 10000 });
  assert.equal(
    await a.evaluate(() =>
      Object.keys(sessionStorage).some((k) =>
        k.startsWith("learn:continuation-recovery:v1:"),
      ),
    ),
    false,
  );
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  checks.push(
    "desktop and390 layout, explicit tab-only recovery lifecycle and invalid-session clearing pass; no private localStorage, external requests, model/cloud calls, ability completion or synchronization-latency claim",
  );
  writeFileSync(
    path.join(out, "observed-posts.json"),
    JSON.stringify(posts, null, 2) + "\n",
  );
  result = "PASS_L20203_CONTINUATION_RECOVERY_BROWSER";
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
    task: "L2-F02-03",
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
    ".artifacts/continuation-recovery-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
