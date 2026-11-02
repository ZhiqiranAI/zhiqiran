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
  throw Error("REVIEWS_BROWSER_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/reviews-browser", id),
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
      LEARN_REVIEWS_REHEARSAL: "1",
      LEARN_STUDY_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/reviews-fixture.mjs"),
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
    adminInitial = await login(
      "fixture-publisher",
      "/manage/courses/study/study",
    );
  let admin = adminInitial;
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
  await admin.goto(origin + "/manage/reviews");
  await admin.getByRole("button", { name: /study.mentor.policy/ }).click();
  const policy = JSON.parse(
    await admin.getByLabel("配置（JSON）").inputValue(),
  );
  policy.title = "逐提交个人导师责任";
  await admin.getByLabel("配置（JSON）").fill(JSON.stringify(policy));
  await admin
    .getByRole("button", { name: "确认责任与工作日历并保存配置" })
    .click();
  await expect(
    admin.getByText("责任、规则与公布工作日历已保存。"),
  ).toBeVisible();
  let owner = await login("fixture-learner", course(ctxA)),
    mentor = await login("fixture-reviewer", "/mentor/reviews"),
    other = await login("fixture-other", course(ctxB));
  for (const page of [owner, mentor, other])
    page.on("dialog", (d) => d.accept());
  assert.equal((await api(other, "/api/manage/reviews")).status, 403);
  assert.equal(
    (await api(admin, "/api/mentor/reviews")).data.data.queue.length,
    0,
  );
  checks.push(
    "actual scoped manager UI saves responsibility and published calendar; supervisor configuration does not grant original evidence or a forced-pass control",
  );
  const goal = (
    await api(owner, "/api/personal/goals", "POST", {
      action: "create",
      requestId: randomUUID(),
      enrollmentId: "study-u1",
      profile: {
        objective: "本人逐提交复核目标",
        minutesPerWeek: 90,
        scenario: "虚构数据",
        audience: "本人",
        deliverable: "原始事实与源码",
        criteria: "核对条件与异常",
        timeNotes: "12分钟",
      },
    })
  ).data.data.goalId;
  const view = (
    await api(
      owner,
      "/api/learner/courses/study/prerequisites?context=" +
        encodeURIComponent(ctxA),
    )
  ).data.data;
  async function create(task) {
    await owner.goto(
      origin +
        "/workspace/attempts?task=" +
        encodeURIComponent(view.tasks.find((t) => t.id === task).url),
    );
    await owner.getByLabel("关联本人目标").selectOption(goal);
    await owner.getByRole("button", { name: "核对当前任务条件" }).click();
    await expect(owner.getByLabel("尝试条件快照")).toBeVisible();
    await owner.getByRole("button", { name: "确认并创建本人尝试" }).click();
    await expect(
      owner.getByRole("heading", { name: "本人草稿", exact: true }),
    ).toBeVisible();
    return new URL(owner.url()).searchParams.get("attemptId");
  }
  async function save(text) {
    await owner.getByLabel("原始成果文本").fill(text);
    await owner.getByLabel("实际工具（未使用请填写“无”）").fill("无");
    await owner.getByLabel("实际用时（分钟）").fill("12");
    await owner.getByRole("button", { name: "保存原始成果草稿" }).click();
    await expect(
      owner.getByText("原始成果草稿已保存。", { exact: true }),
    ).toBeVisible();
  }
  async function submit() {
    await owner
      .getByLabel("已核对原始成果、实际帮助、用时和来源，确认提交当前保存版本")
      .check();
    await owner.getByRole("button", { name: "提交当前原始成果" }).click();
    await expect(
      owner.getByRole("heading", { name: "不可改写的已提交成果", exact: true }),
    ).toBeVisible();
  }
  const pass = await create("study.rule");
  await save("本人核对完成，保存原始事实");
  await submit();
  await expect(owner.getByText("判定状态：确定规则通过")).toBeVisible();
  const fail = await create("study.rule");
  await save("缺少指定关键事实");
  await submit();
  await expect(owner.getByText("判定状态：确定规则未通过")).toBeVisible();
  assert.equal(
    (await api(owner, "/api/personal/attempts/" + pass + "/feedback")).data.data
      .feedback[0].method,
    "rule",
  );
  assert.equal(
    (await api(owner, "/api/personal/attempts/" + fail + "/feedback")).data.data
      .currentResult,
    "failed",
  );
  checks.push(
    "real owner UI obtains an actual frozen deterministic rule pass and failure from saved evidence; the client never supplies a passing result",
  );
  const draft = await create("study.mentor");
  await save("未送审的私人草稿，不得对导师开放");
  assert.equal((await api(mentor, "/api/mentor/reviews/" + draft)).status, 403);
  const mid = await create("study.mentor");
  await save("本人导师原始成果，核对完成 <script>不得执行</script>");
  await owner.getByLabel("选择成果文件").setInputFiles({
    name: "original.js",
    mimeType: "application/javascript",
    buffer: Buffer.from('throw new Error("this attachment must not execute")'),
  });
  await owner.getByRole("button", { name: "上传所选文件" }).click();
  await expect(
    owner.getByText(/文件字节、大小和校验值已核验并保存/),
  ).toBeVisible();
  await submit();
  await expect(owner.getByText("判定状态：已提交，等待导师确认")).toBeVisible();
  await mentor.goto(origin + "/mentor/reviews");
  await mentor.getByRole("button", { name: /study.mentor/ }).click();
  await expect(
    mentor.getByLabel("已提交原始文本", { exact: true }),
  ).toContainText("本人导师原始成果");
  assert.equal((await api(other, "/api/mentor/reviews/" + mid)).status, 403);
  assert.equal((await api(admin, "/api/mentor/reviews/" + mid)).status, 403);
  const evidence = (await api(mentor, "/api/mentor/reviews/" + mid)).data.data;
  assert(!JSON.stringify(evidence).includes("未送审的私人草稿"));
  const attachment = await mentor.evaluate(
    async (url) => {
      const r = await fetch(url);
      return {
        status: r.status,
        disposition: r.headers.get("content-disposition"),
        text: await r.text(),
      };
    },
    "/api/mentor/reviews/" + mid + "/files/" + evidence.files[0].id,
  );
  assert.equal(attachment.status, 200);
  assert.match(attachment.disposition, /attachment/);
  assert.match(attachment.text, /must not execute/);
  const stale = await login("fixture-reviewer", "/mentor/reviews");
  await stale.getByRole("button", { name: /study.mentor/ }).click();
  await expect(
    stale.getByLabel("已提交原始文本", { exact: true }),
  ).toBeVisible();
  checks.push(
    "only the assigned mentor can open the submitted original and verified source attachment; ordinary teacher/supervisor and another learner cannot read originals or drafts",
  );
  async function human(page, result, feedback, reason) {
    await page.getByLabel("本次结论").selectOption(result);
    await page.getByLabel("引用已提交原始文本").check();
    await page.getByLabel("向本人公开的反馈").fill(feedback);
    await page
      .getByLabel("内部备注（不向学员或本人导出提供）")
      .fill("内部仅供分配导师讨论");
    await page.getByLabel("判断或纠正理由").fill(reason);
    await page.getByLabel("已核对所选原件及固定标准，确认追加人工结论").check();
    const response = page.waitForResponse(
      (r) =>
        /\/api\/mentor\/reviews\/[a-f0-9-]{36}$/.test(
          new URL(r.url()).pathname,
        ) && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "确认并追加人工结论" }).click();
    await response;
  }
  await human(
    mentor,
    "mentor_confirmed",
    "人工初次核对：已覆盖原始事实",
    "依据本次提交的原件和固定标准",
  );
  await expect(
    mentor.getByText("人工结论已追加；原反馈和原件保留。"),
  ).toBeVisible();
  let status = (await api(owner, "/api/personal/attempts/" + mid + "/feedback"))
    .data.data;
  assert.equal(status.currentResult, "mentor_confirmed");
  assert(!JSON.stringify(status).includes("internalNote"));
  assert(!JSON.stringify(status).includes("内部仅供"));
  assert.equal(
    (
      await api(
        owner,
        "/api/learner/courses/study/prerequisites?context=" +
          encodeURIComponent(ctxA),
      )
    ).data.data.tasks.find((t) => t.id === "study.mentor").satisfied,
    true,
  );
  writeFileSync(
    path.join(out, "confirmed-ledger.json"),
    JSON.stringify(await control("ledger"), null, 2) + "\n",
  );
  checks.push(
    "explicit human UI confirmation records selected immutable evidence reason and separated public/internal feedback; only the assigned confirmation satisfies the mentor prerequisite",
  );
  await human(
    stale,
    "rejected",
    "过时页面结论，必须保留待核对",
    "旧页面不得覆盖",
  );
  await expect(stale.getByText(/记录或条件已变化/)).toBeVisible();
  await expect(stale.getByLabel("向本人公开的反馈")).toHaveValue(
    "过时页面结论，必须保留待核对",
  );
  await stale.getByRole("button", { name: "查询服务器队列与结论" }).click();
  await expect(stale.getByLabel("服务器最新评价")).toBeVisible();
  await human(
    mentor,
    "rejected",
    "人工纠正：异常路径尚未覆盖",
    "保留原确认并追加纠正：漏查异常路径",
  );
  await expect(
    mentor.getByText("人工结论已追加；原反馈和原件保留。"),
  ).toBeVisible();
  status = (await api(owner, "/api/personal/attempts/" + mid + "/feedback"))
    .data.data;
  assert.equal(status.feedback.length, 2);
  assert.equal(status.currentResult, "rejected");
  assert.equal(status.feedback[1].supersedesId, status.feedback[0].id);
  assert.equal(status.feedback[0].valid, false);
  assert.equal(
    (
      await api(
        owner,
        "/api/learner/courses/study/prerequisites?context=" +
          encodeURIComponent(ctxA),
      )
    ).data.data.tasks.find((t) => t.id === "study.mentor").satisfied,
    false,
  );
  checks.push(
    "two real mentor contexts enforce stale-head CAS and retain losing input; an explicit evidence-based correction appends history and withdraws the former effective prerequisite",
  );
  await control("clock", "2026-11-06T04:15:00Z");
  const sid = await create("study.mentor");
  await save("逐提交期限原件，重启后保留");
  await submit();
  const before = (
    await api(owner, "/api/personal/attempts/" + sid + "/feedback")
  ).data.data;
  const oldCsrf = before.csrfToken;
  delete before.csrfToken;
  delete before.userId;
  assert.equal(
    new Date(before.queue.dueAt).toISOString(),
    "2026-11-11T04:15:00.000Z",
  );
  writeFileSync(
    path.join(out, "before-restart.json"),
    JSON.stringify(before, null, 2) + "\n",
  );
  for (const page of pages) if (!page.isClosed()) await page.close();
  await stop();
  await start();
  owner = await login(
    "fixture-learner",
    "/workspace/attempts?attemptId=" + sid,
  );
  owner.on("dialog", (d) => d.accept());
  const reopened = (
    await api(owner, "/api/personal/attempts/" + sid + "/feedback")
  ).data.data;
  assert.notEqual(reopened.csrfToken, oldCsrf);
  delete reopened.csrfToken;
  delete reopened.userId;
  assert.deepEqual(reopened, before);
  writeFileSync(
    path.join(out, "reopened.json"),
    JSON.stringify(reopened, null, 2) + "\n",
  );
  await control("clock", "2026-11-11T04:14:59Z");
  assert.equal(
    (await api(owner, "/api/personal/attempts/" + sid + "/feedback")).data.data
      .queue.state,
    "waiting",
  );
  await control("clock", "2026-11-11T04:15:00Z");
  await owner.getByRole("button", { name: "查询本次反馈状态" }).click();
  await expect(owner.getByText(/已超时，进入负责人队列/)).toBeVisible();
  admin = await login("fixture-publisher", "/manage/reviews");
  await admin.getByRole("button", { name: new RegExp(sid) }).click();
  await admin.getByLabel("复核导师账号").fill("fixture-other");
  await admin
    .getByLabel("分配到期时间（带时区ISO时间）")
    .fill("2026-12-15T00:00:00Z");
  await admin.getByLabel("调整或撤销理由").fill("超时负责人按个人提交调整分配");
  await admin.getByLabel("确认该范围及人员责任，保留原提交时间与截止").check();
  await admin.getByRole("button", { name: "确认调整分配" }).click();
  await expect(
    admin.getByText("分配已保存；截止未重置，旧导师读取立即停止。"),
  ).toBeVisible();
  const after = (
    await api(owner, "/api/personal/attempts/" + sid + "/feedback")
  ).data.data;
  assert.equal(after.queue.dueAt, before.queue.dueAt);
  mentor = await login("fixture-reviewer", "/mentor/reviews");
  assert.equal((await api(mentor, "/api/mentor/reviews/" + sid)).status, 403);
  other = await login("fixture-other", "/mentor/reviews");
  assert.equal((await api(other, "/api/mentor/reviews/" + sid)).status, 200);
  assert.equal((await control("ledger")).notifications.length, 1);
  checks.push(
    "Friday submission with a published holiday is due on the second working day; actual server/database restart retains it, exact-boundary escalation is persistent and unique, and supervisor UI reassignment never resets the deadline",
  );
  const personalPolicy = {
    ...policy,
    id: "personal.support",
    subjectId: null,
    offeringId: null,
    taskId: null,
    title: "独立个人导师服务",
  };
  await admin.getByLabel("配置（JSON）").fill(JSON.stringify(personalPolicy));
  await admin.getByLabel("预期配置修订").fill("0");
  await admin
    .getByRole("button", { name: "确认责任与工作日历并保存配置" })
    .click();
  await expect(
    admin.getByText("责任、规则与公布工作日历已保存。"),
  ).toBeVisible();
  const independent = (
    await api(owner, "/api/personal/goals", "POST", {
      action: "create",
      requestId: randomUUID(),
      enrollmentId: null,
      profile: {
        objective: "独立个人送审目标",
        minutesPerWeek: null,
        scenario: "虚构个人任务",
        audience: "本人",
        deliverable: "个人原件",
        criteria: "本人标准",
        timeNotes: "",
      },
    })
  ).data.data.goalId;
  await owner.goto(origin + "/workspace/attempts");
  await owner.getByLabel("关联本人目标").selectOption(independent);
  for (const label of [
    "个人实践说明",
    "个人预期成果",
    "个人检查标准",
    "个人允许辅助",
  ])
    await owner.getByLabel(label).fill("本人填写 " + label);
  await owner
    .getByRole("button", { name: "固定本人条件并开始个人实践" })
    .click();
  await expect(
    owner.getByRole("heading", { name: "本人草稿", exact: true }),
  ).toBeVisible();
  const pid = new URL(owner.url()).searchParams.get("attemptId");
  await save("独立个人原始成果，未关联课程");
  await submit();
  assert.equal((await api(mentor, "/api/mentor/reviews/" + pid)).status, 403);
  await owner.getByLabel("已公布导师服务").selectOption("personal.support");
  await owner.getByLabel("确认把本次已提交原件分配给所选服务导师").check();
  await owner.getByRole("button", { name: "申请本次导师复核" }).click();
  await expect(owner.getByText("已申请本人这次提交的导师复核。")).toBeVisible();
  await mentor.goto(origin + "/mentor/reviews");
  await mentor.getByRole("button", { name: /独立个人实践/ }).click();
  await human(
    mentor,
    "mentor_confirmed",
    "本人申请的独立实践已核对",
    "只判断这份个人原件，不复制课程通过",
  );
  await expect(
    mentor.getByText("人工结论已追加；原反馈和原件保留。"),
  ).toBeVisible();
  assert.equal(
    (await api(owner, "/api/personal/attempts/" + pid)).data.data.enrollmentId,
    null,
  );
  assert(
    !(await control("ledger")).receipts.some((r) => r.evidence_id === pid),
  );
  checks.push(
    "independent personal practice requires explicit owner service selection and consent before sharing; real human confirmation creates no invented course enrollment or course receipt",
  );
  await mentor.screenshot({
    path: path.join(out, "reviews-1366.png"),
    fullPage: true,
  });
  await owner.goto(origin + "/workspace/attempts?attemptId=" + sid);
  await expect(owner.getByText(/已超时，进入负责人队列/)).toBeVisible();
  await owner.setViewportSize({ width: 390, height: 844 });
  await owner.screenshot({
    path: path.join(out, "reviews-390.png"),
    fullPage: true,
  });
  assert(
    await owner.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await admin.getByRole("button", { name: "查询服务器责任与队列" }).click();
  await admin.getByRole("button", { name: new RegExp(pid) }).click();
  await admin.getByLabel("调整或撤销理由").fill("撤销本次个人导师分配");
  await admin.getByLabel("确认该范围及人员责任，保留原提交时间与截止").check();
  await admin.getByRole("button", { name: "确认撤销分配" }).click();
  await expect(
    admin.getByText("分配已撤销；旧导师不得再读取或提交。"),
  ).toBeVisible();
  await mentor.getByRole("button", { name: "查询服务器队列与结论" }).click();
  await expect(mentor.getByRole("alert")).toContainText("原件已遮蔽");
  assert.equal(
    (await api(owner, "/api/personal/attempts/" + pid + "/feedback")).data.data
      .currentResult,
    null,
  );
  const ledger = await control("ledger");
  assert.equal(ledger.notifications.length, 1);
  assert.equal(ledger.enrollments, 2);
  assert.equal(ledger.classes, 0);
  assert.deepEqual(ledger.outcomes, []);
  writeFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(ledger, null, 2) + "\n",
  );
  await owner.context().clearCookies();
  await expect(owner.getByRole("alert")).toContainText("内容已遮蔽", {
    timeout: 10000,
  });
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  checks.push(
    "live assignment revocation clears mentor originals and effective result while retaining history; desktop/390 layouts, session expiry, no fake class/outcome and zero external model/cloud requests pass",
  );
  result = "PASS_L20302_REVIEWS_BROWSER";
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
    task: "L2-F03-02",
    result,
    verificationId: id,
    checks,
    pageErrors: errors,
    externalRequests: external.length,
    realCloudCalls: 0,
    modelCalls: 0,
    gate: "NOT_RUN",
    producerScope:
      "Actual immutable evidence rule evaluation and scoped human review, correction, published-calendar SLA and station escalation; no final result producer seam",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(proof, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/reviews-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
