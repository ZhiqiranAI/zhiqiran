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
  throw Error("PREREQUISITE_BROWSER_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/prerequisites-browser", id),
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
async function control(action, kind) {
  const n = randomUUID();
  server.send({ id: n, action, kind });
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
try {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_FIXTURE_DIRECTORY: path.join(out, "db"),
      LEARN_STUDY_REHEARSAL: "1",
      LEARN_PREREQUISITE_REHEARSAL: "1",
      LEARN_STUDY_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/prerequisites-fixture.mjs"),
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
  await admin.goto(origin + "/manage/courses/study/prerequisites");
  const invalid = structuredClone(graph);
  invalid.tasks[0].requires = ["study.rule"];
  await admin.getByLabel("前置图（JSON）").fill(JSON.stringify(invalid));
  await admin.getByText("校验并发布前置图", { exact: true }).click();
  await expect(admin.getByText(/草稿保留/)).toBeVisible();
  await admin.getByLabel("前置图（JSON）").fill(JSON.stringify(graph));
  await admin.getByText("校验并发布前置图", { exact: true }).click();
  await expect(admin.getByText(/个人前置图已发布/)).toBeVisible();
  checks.push(
    "actual editor rejects cyclic graph retaining draft then publishes valid current three-kind graph after real media validation",
  );
  const a = await login("fixture-learner", course(ctxA)),
    b = await login("fixture-other", course(ctxB));
  await a.bringToFront();
  await expect(a.getByText("独立阅读当前文字并核对事实。")).toBeVisible();
  await expect(a.getByLabel("课节视频")).toHaveCount(0);
  await expect(
    a.getByRole("button", { name: "查看“提交核对记录”契约" }),
  ).toBeEnabled();
  await expect(
    a.getByRole("button", { name: "查看“规则核对通过”契约" }),
  ).toBeDisabled();
  await a.getByRole("button", { name: "查看“提交核对记录”契约" }).click();
  await expect(a.getByLabel("当前结果契约")).toBeVisible();
  checks.push(
    "new owner sees reachable starting input contract and explicit missing results; locked lesson bodies and players absent",
  );
  const graphUrl =
      "/api/learner/courses/study/prerequisites?context=" +
      encodeURIComponent(ctxA),
    initial = (await api(a, graphUrl)).data.data;
  assert.equal((await api(b, initial.tasks[0].url)).status, 403);
  assert.equal(
    (
      await api(a, initial.tasks[2].url, "POST", {
        result: "mentor_confirmed",
        source: "ai",
        owner: "fixture-learner",
      })
    ).status,
    405,
  );
  await control("legacy");
  assert.equal((await api(a, graphUrl)).data.data.tasks[2].satisfied, false);
  checks.push(
    "another owner cannot reuse context; forged learner POST/AI result and legacy mentor_confirmed rows cannot unlock typed mentor gate",
  );
  await control("result", "submission");
  await a.reload();
  await expect(
    a.getByLabel("课节学习 视频课节").getByLabel("课节视频"),
  ).toBeVisible();
  await expect(a.getByLabel("课节学习 混合课节")).toHaveCount(0);
  await b.bringToFront();
  await b.reload();
  await expect(b.getByLabel("课节视频")).toHaveCount(0);
  checks.push(
    "controlled independent submission producer receipt opens only A video gate; B stays locked with no shared class schedule",
  );
  await control("result", "rule");
  await a.bringToFront();
  await a.reload();
  await expect(
    a.getByRole("button", { name: "查看“导师确认”契约" }),
  ).toBeEnabled();
  await expect(a.getByLabel("课节学习 混合课节")).toHaveCount(0);
  await control("result", "mentor");
  await a.reload();
  await expect(
    a.getByLabel("课节学习 混合课节").getByLabel("课节视频"),
  ).toBeVisible();
  checks.push(
    "rule passed remains distinct from assigned human mentor confirmation; only all required typed receipts open mixed lesson; F03 real workflow NOT_RUN",
  );
  await a.screenshot({
    path: path.join(out, "prerequisites-1366.png"),
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: path.join(out, "prerequisites-390.png"),
    fullPage: true,
  });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const media = (
    await api(
      a,
      "/api/learner/courses/study/study/study.mixed?context=" +
        encodeURIComponent(ctxA),
    )
  ).data.data;
  await control("withdraw");
  assert.equal(
    (await a.request.get(origin + media.video.segments[0].url)).status(),
    403,
  );
  await expect(a.getByLabel("课节视频")).toHaveCount(0);
  await expect(a.getByText(/当前规则、证据或访问已变化/)).toBeVisible();
  checks.push(
    "390 layout has no overflow; upstream evidence withdrawal retires dependent receipts and stops already displayed media plus fresh reads",
  );
  const enrollmentIndex = (
    await api(admin, "/api/manage/enrollments")
  ).data.data.offerings.find((o) => o.id === "study.online");
  const revoked = await api(admin, "/api/manage/enrollments", "POST", {
    action: "revoke",
    offeringId: "study.online",
    userId: "fixture-learner",
    expectedRevision: enrollmentIndex.enrollments.find(
      (e) => e.userId === "fixture-learner",
    ).revision,
    requestId: randomUUID(),
  });
  assert.equal(revoked.status, 200);
  assert.equal((await api(a, graphUrl)).status, 403);
  assert.equal(
    (
      await api(
        b,
        "/api/learner/courses/study/prerequisites?context=" +
          encodeURIComponent(ctxB),
      )
    ).status,
    200,
  );
  checks.push(
    "actual admin entitlement revoke denies owner graph/task reads while the other personal enrollment remains independently authorized",
  );
  const ledger = await control("ledger");
  writeFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(ledger, null, 2) + "\n",
  );
  assert.equal(ledger.receipts.length, 3);
  assert(
    ledger.receipts.every((r) => r.enrollment_id === "study-u1" && r.revoked),
  );
  assert.equal(ledger.legacyRows, 1);
  assert.equal(ledger.downloads, 0);
  assert.equal(ledger.graphs.length, 1);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  result = "PASS_L20103_PREREQUISITE_BROWSER";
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
    task: "L2-F01-03",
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
    ".artifacts/prerequisites-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
