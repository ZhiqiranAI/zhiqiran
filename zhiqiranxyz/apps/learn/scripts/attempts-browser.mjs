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
  throw Error("ATTEMPTS_BROWSER_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/attempts-browser", id),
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
      LEARN_ATTEMPTS_REHEARSAL: "1",
      LEARN_STUDY_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/attempts-fixture.mjs"),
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
  graph.tasks.forEach((t) => {
    t.requires = [];
    t.entryLessonId = "study.text";
    t.requiredBlockIds = ["study.text.body"];
  });
  await admin.goto(origin + "/manage/courses/study/prerequisites");
  await admin.getByLabel("前置图（JSON）").fill(JSON.stringify(graph));
  await admin.getByText("校验并发布前置图", { exact: true }).click();
  await expect(admin.getByText(/个人前置图已发布/)).toBeVisible();
  const a = await login("fixture-learner", course(ctxA)),
    other = await login("fixture-other", course(ctxB));
  a.on("dialog", (d) => d.accept());
  const goalResult = await api(a, "/api/personal/goals", "POST", {
    action: "create",
    requestId: randomUUID(),
    enrollmentId: "study-u1",
    profile: {
      objective: "本人填写：保存并说明原始核对成果",
      minutesPerWeek: 90,
      scenario: "虚构练习",
      audience: "本人",
      deliverable: "原始核对记录",
      criteria: "说明输入、帮助和限制",
      timeNotes: "本次12分钟",
    },
  });
  assert.equal(goalResult.status, 200);
  const goalId = goalResult.data.data.goalId;
  const independent = await api(a, "/api/personal/goals", "POST", {
    action: "create",
    requestId: randomUUID(),
    enrollmentId: null,
    profile: {
      objective: "独立个人实践，无课程绑定",
      minutesPerWeek: null,
      scenario: "虚构数据",
      audience: "本人",
      deliverable: "个人原件",
      criteria: "自行检查",
      timeNotes: "",
    },
  });
  assert.equal(independent.status, 200);
  await a.goto(origin + "/workspace/attempts");
  await a.getByLabel("关联本人目标").selectOption(independent.data.data.goalId);
  for (const label of [
    "个人实践说明",
    "个人预期成果",
    "个人检查标准",
    "个人允许辅助",
  ])
    await a.getByLabel(label).fill("本人填写：" + label);
  await a.getByRole("button", { name: "固定本人条件并开始个人实践" }).click();
  await expect(
    a.getByRole("heading", { name: "本人草稿", exact: true }),
  ).toBeVisible();
  const standaloneId = new URL(a.url()).searchParams.get("attemptId");
  await a.getByLabel("原始成果文本").fill("独立个人原始成果，不伪造课程任务");
  await a.getByLabel("实际工具（未使用请填写“无”）").fill("无");
  await a.getByLabel("实际用时（分钟）").fill("0");
  await a.getByRole("button", { name: "保存原始成果草稿" }).click();
  await expect(
    a.getByText("原始成果草稿已保存。", { exact: true }),
  ).toBeVisible();
  await a
    .getByLabel("已核对原始成果、实际帮助、用时和来源，确认提交当前保存版本")
    .check();
  await a.getByRole("button", { name: "提交当前原始成果" }).click();
  await expect(
    a.getByText("判定状态：已提交，个人实践不计课程达标"),
  ).toBeVisible();
  assert.equal(
    (await api(a, "/api/personal/attempts/" + standaloneId)).data.data
      .enrollmentId,
    null,
  );
  const view = await api(
    a,
    "/api/learner/courses/study/prerequisites?context=" +
      encodeURIComponent(ctxA),
  );
  const entry = (task) =>
    "/workspace/attempts?task=" +
    encodeURIComponent(view.data.data.tasks.find((t) => t.id === task).url);
  async function create(task) {
    await a.goto(origin + entry(task));
    await a.getByLabel("关联本人目标").selectOption(goalId);
    await a.getByRole("button", { name: "核对当前任务条件" }).click();
    await expect(a.getByLabel("尝试条件快照")).toContainText("本人填写：");
    await a.getByRole("button", { name: "确认并创建本人尝试" }).click();
    await expect(
      a.getByRole("heading", { name: "本人草稿", exact: true }),
    ).toBeVisible();
    return new URL(a.url()).searchParams.get("attemptId");
  }
  async function draft(text) {
    await a.getByLabel("原始成果文本").fill(text);
    await a
      .getByLabel("实际工具（未使用请填写“无”）")
      .fill("本地编辑器，无模型调用");
    await a.getByLabel("实际用时（分钟）").fill("12");
    await a.getByRole("button", { name: "保存原始成果草稿" }).click();
    await expect(
      a.getByText("原始成果草稿已保存。", { exact: true }),
    ).toBeVisible();
  }
  const attemptId = await create("study.submit"),
    attemptUrl = "/api/personal/attempts/" + attemptId;
  checks.push(
    "real UI submits an independent personal attempt without course enrollment, then chooses an owned manual goal for a course task, reauthorizes task inputs and freezes requirements rubric assistance and source digests; no result is produced by creation",
  );
  await a
    .getByLabel("原始成果文本")
    .fill("本人原始文本\n<script>原样保存，不执行</script>");
  await a.getByRole("button", { name: "添加附说明外链" }).click();
  await a.getByLabel("外链地址").fill("https://example.invalid/original");
  await a.getByLabel("外链说明").fill("仅作出处说明，关键原件另存");
  await a
    .getByLabel("实际工具（未使用请填写“无”）")
    .fill("本地编辑器，无模型调用");
  await a.getByLabel("实际用时（分钟）").fill("12");
  await a.getByRole("button", { name: "保存原始成果草稿" }).click();
  await expect(
    a.getByText("原始成果草稿已保存。", { exact: true }),
  ).toBeVisible();
  await a.reload();
  await expect(a.getByLabel("原始成果文本")).toHaveValue(
    "本人原始文本\n<script>原样保存，不执行</script>",
  );
  await expect(a.getByLabel("外链说明")).toHaveValue(
    "仅作出处说明，关键原件另存",
  );
  checks.push(
    "explicit UI draft save and reload preserve exact raw text annotated inert link and actual assistance; external links are never fetched",
  );
  const code = Buffer.from(
    'throw new Error("L20301 source must never execute");',
  );
  await a.getByLabel("选择成果文件").setInputFiles({
    name: "example.js",
    mimeType: "application/javascript",
    buffer: code,
  });
  await a.getByRole("button", { name: "上传所选文件" }).click();
  await expect(a.getByText(/文件字节、大小和校验值已核验并保存/)).toBeVisible();
  const current = (await api(a, attemptUrl)).data.data;
  assert.equal(current.files[0].state, "ready");
  const fileUrl = attemptUrl + "/files/" + current.files[0].id;
  const attachment = await a.evaluate(async (url) => {
    const r = await fetch(url);
    return {
      status: r.status,
      disposition: r.headers.get("content-disposition"),
      nosniff: r.headers.get("x-content-type-options"),
      text: await r.text(),
    };
  }, fileUrl);
  assert.equal(attachment.status, 200);
  assert.match(attachment.disposition, /attachment/);
  assert.equal(attachment.nosniff, "nosniff");
  assert.equal(attachment.text, code.toString());
  checks.push(
    "real browser uploads and downloads verified inert JavaScript as a private attachment, with exact original bytes and no execution or preview",
  );
  assert.equal((await api(other, attemptUrl)).status, 403);
  assert(
    !(await api(other, "/api/personal/attempts")).data.data.attempts.some(
      (x) => x.id === attemptId,
    ),
  );
  const stale = await api(a, attemptUrl, "POST", {
    action: "save",
    requestId: randomUUID(),
    expectedRevision: 1,
    text: "stale overwrite",
    links: [],
    assistance: current.assistance,
  });
  assert.equal(stale.status, 409);
  const forged = await api(a, attemptUrl, "POST", {
    action: "submit",
    requestId: randomUUID(),
    expectedRevision: current.revision,
    confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    result: "passed",
  });
  assert.equal(forged.status, 400);
  const csrf = await a.evaluate(
    async (url) =>
      (
        await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": "bad",
          },
          body: "{}",
        })
      ).status,
    attemptUrl,
  );
  assert.equal(csrf, 403);
  checks.push(
    "cross-owner detail/index, stale revision overwrite, forged passing result and invalid CSRF are rejected through actual HTTP routes",
  );
  await a
    .getByLabel("已核对原始成果、实际帮助、用时和来源，确认提交当前保存版本")
    .check();
  await a.getByRole("button", { name: "提交当前原始成果" }).click();
  await expect(
    a.getByRole("heading", { name: "不可改写的已提交成果", exact: true }),
  ).toBeVisible();
  await expect(a.getByText("判定状态：已提交，仅满足提交型条件")).toBeVisible();
  await expect(a.getByLabel("原始成果文本")).toBeDisabled();
  const receipt = (await api(a, attemptUrl)).data.data;
  assert.match(receipt.evidenceDigest, /^[a-f0-9]{64}$/);
  const v2 = await api(
    a,
    "/api/learner/courses/study/prerequisites?context=" +
      encodeURIComponent(ctxA),
  );
  assert.equal(
    v2.data.data.tasks.find((t) => t.id === "study.submit").satisfied,
    true,
  );
  checks.push(
    "explicit UI confirmation creates one immutable submission and only its submission-kind prerequisite is satisfied",
  );
  for (const kind of ["rule", "mentor"]) {
    await create("study." + kind);
    await draft("本人" + kind + "原始成果，仍待独立判定");
    await a
      .getByLabel("已核对原始成果、实际帮助、用时和来源，确认提交当前保存版本")
      .check();
    await a.getByRole("button", { name: "提交当前原始成果" }).click();
    await expect(
      a.getByRole("heading", { name: "不可改写的已提交成果", exact: true }),
    ).toBeVisible();
    await expect(
      a.getByText(
        kind === "rule"
          ? "判定状态：确定规则未通过"
          : "判定状态：已提交，等待导师确认",
      ),
    ).toBeVisible();
  }
  const ledger = await control("ledger");
  assert.equal(ledger.attempts.length, 4);
  assert.equal(ledger.receipts.length, 2);
  assert(ledger.receipts.some((r) => r.kind === "submission"));
  assert(
    ledger.receipts.some((r) => r.kind === "rule" && r.result === "failed"),
  );
  assert.equal(ledger.outcomes.length, 0);
  writeFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(ledger, null, 2) + "\n",
  );
  checks.push(
    "real UI displays an actual deterministic rule failure and a pending mentor submission; observer proves no passing result mentor confirmation or legacy outcome was fabricated",
  );
  await a.goto(origin + "/workspace/attempts?attemptId=" + attemptId);
  await expect(a.getByLabel("原始成果文本")).toBeVisible();
  await a.screenshot({
    path: path.join(out, "attempts-1366.png"),
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: path.join(out, "attempts-390.png"),
    fullPage: true,
  });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await control("revoke");
  await a.reload();
  await expect(a.getByText(/旧任务教材快照已遮蔽/)).toBeVisible();
  await expect(a.getByLabel("原始成果文本")).toHaveValue(
    "本人原始文本\n<script>原样保存，不执行</script>",
  );
  await a.context().clearCookies();
  await expect(a.getByRole("alert")).toContainText("内容已遮蔽", {
    timeout: 10000,
  });
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  checks.push(
    "desktop and390 layouts pass; revoked material snapshot is masked while original evidence remains owned; invalid session clears the view with zero external model or cloud calls",
  );
  result = "PASS_L20301_ATTEMPTS_BROWSER";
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
    task: "L2-F03-01",
    result,
    verificationId: id,
    checks,
    pageErrors: errors,
    externalRequests: external.length,
    realCloudCalls: 0,
    modelCalls: 0,
    gate: "NOT_RUN",
    producerScope:
      "Actual local personal attempt UI/API and immutable submission with persisted rule check; assigned human queue is separately covered by F03-02",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(proof, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/attempts-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
