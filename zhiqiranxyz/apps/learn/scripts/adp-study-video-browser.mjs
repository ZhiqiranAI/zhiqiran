import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { createRequire } from "node:module";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";

if (process.env.LEARN_ADAPTER_MODE !== "fixture" || process.env.LEARN_LOCAL_FIXTURE !== "1")
  throw Error("ADP_MEDIA_FIXTURE_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID();
const socket = createServer();
socket.listen(0, "127.0.0.1");
await once(socket, "listening");
const port = String(socket.address().port);
socket.close();
await once(socket, "close");
const origin = "http://127.0.0.1:" + port;
const base = "/api/manage/courses/adp-fde/study";
const lesson = "adp-fde.lesson.01-01";
const study = "/api/learner/courses/adp-fde/study/" + lesson;
const context = encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId: "adp-fde.full.enrollment" }));
const manage = "/manage/courses/adp-fde/study";
const roster = "/workspace/courses";
const course = "/learn/courses/adp-fde?context=" + context;
const temp = await mkdtemp(path.join(tmpdir(), "adp-media-browser-"));
const out = path.resolve(".artifacts/adp-study-video-browser");
const checks = [], external = [], errors = [];
let server, browser, log = "", result = "FAIL";
try {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: { ...process.env, PORT: port, LEARN_ORIGIN: origin,
      LEARN_ADP_FDE_COURSE: "1", LEARN_FIXTURE_DIRECTORY: path.join(temp, "db") },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => log += chunk);
  server.stderr.on("data", (chunk) => log += chunk);
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null || attempt === 200) throw Error("ADP media local server unavailable");
    if (log.includes("Listening on: " + origin) &&
        await fetch(origin + "/api/health").then((r) => r.ok).catch(() => false)) break;
    await pause(100);
  }
  const require = createRequire(path.join(homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json"));
  const { chromium, expect } = require("playwright/test");
  browser = await chromium.launch({ headless: true,
    args: ["--disable-background-networking", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });

  async function login(account, target) {
    const tab = await browser.newContext({ viewport: { width: 1366, height: 950 } });
    await tab.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      external.push(url.origin);
      return route.abort();
    });
    const page = await tab.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(origin + "/auth/login?returnTo=" + encodeURIComponent(target), { waitUntil: "domcontentloaded" });
    await page.getByLabel("合成账号").selectOption(account);
    await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
    await page.waitForURL((url) => url.pathname + url.search === target, { waitUntil: "domcontentloaded", timeout: 120000 });
    return page;
  }

  const editor = await login("fixture-other", manage);
  const reviewer = await login("fixture-reviewer", manage);
  const learner = await login("fixture-learner", roster);
  const editorPanel = editor.getByRole("region", { name: "图文课视频管理" });
  const reviewPanel = reviewer.getByRole("region", { name: "图文课视频管理" });
  await editorPanel.getByLabel("图文课节").selectOption(lesson);
  await reviewPanel.getByLabel("图文课节").selectOption(lesson);
  await expect(reviewPanel.getByRole("button", { name: "新建视频草稿" })).toHaveCount(0);
  const get = (page, url) => page.request.get(new URL(url, origin).href);
  const learnerStudy = async () => (await (await get(learner, study + "?context=" + context)).json()).data;
  const original = await learnerStudy();
  assert.equal(original.status, "ready");
  assert.equal(original.video, undefined);

  async function approve(index) {
    await editorPanel.getByRole("button", { name: "新建视频草稿" }).click();
    await expect(editorPanel.getByText("草稿已创建，可逐项上传。")).toBeVisible();
    await expect(editorPanel.getByLabel("选择版本")).toHaveValue(/^[a-f0-9-]{36}$/);
    const version = await editorPanel.getByLabel("选择版本").inputValue();
    assert.match(version, /^[a-f0-9-]{36}$/);
    const asset = (name) => path.resolve("content/fixtures/study-media", name);
    await editorPanel.getByLabel("视频", { exact: true }).setInputFiles(asset("segment-" + index + ".webm"));
    await expect(editorPanel.getByText("视频已上传。", { exact: true })).toBeVisible();
    await editorPanel.getByLabel("WebVTT 字幕").setInputFiles(asset("caption-" + index + ".vtt"));
    await expect(editorPanel.getByText("WebVTT 字幕已上传。")).toBeVisible();
    await editorPanel.getByLabel("封面", { exact: true }).setInputFiles(asset("poster.png"));
    await expect(editorPanel.getByText("封面已上传。", { exact: true })).toBeVisible();
    await editorPanel.getByRole("button", { name: "提交审核" }).click();
    await expect(editorPanel.getByText("已提交独立审核。")).toBeVisible();
    assert.equal((await get(learner, base + "?" + new URLSearchParams({ media: version, part: "video" }))).status(), 403);
    await reviewPanel.getByRole("button", { name: "刷新媒体状态" }).click();
    await expect(reviewPanel.getByLabel("选择版本").locator("option").filter({ hasText: version })).toHaveCount(1);
    await reviewPanel.getByLabel("选择版本").selectOption(version);
    await expect(reviewPanel.getByText("浏览器读取时长 2000 毫秒")).toBeVisible({ timeout: 25000 });
    const video = reviewPanel.getByLabel("审核视频预览");
    await video.evaluate((node) => node.play());
    await expect.poll(() => video.evaluate((node) => node.currentTime)).toBeGreaterThan(0);
    await reviewPanel.getByLabel("审核记录").fill("受控测试媒体，核对实际解码、字幕、封面和权限。");
    await reviewPanel.getByLabel("已核对实际播放、字幕、封面、内容和使用权限").check();
    await reviewPanel.getByRole("button", { name: "审核通过" }).click();
    await expect(reviewPanel.getByText("审核通过，可由编辑挂接。")).toBeVisible();
    await editorPanel.getByRole("button", { name: "刷新媒体状态" }).click();
    return version;
  }

  const versionA = await approve(1);
  await editorPanel.getByRole("button", { name: "挂接到课节" }).click();
  await expect(editorPanel.getByText("当前修订 1", { exact: false })).toBeVisible();
  const a = await learnerStudy();
  assert.equal(a.fingerprint, original.fingerprint);
  assert.deepEqual(a.steps, original.steps);
  const urlA = a.video.segments[0].url;
  assert.equal((await get(learner, urlA)).status(), 200);
  await learner.goto(origin + course, { waitUntil: "domcontentloaded", timeout: 120000 });
  const player = learner.getByLabel("课节视频", { exact: true });
  await expect(player).toBeVisible({ timeout: 25000 });
  await expect.poll(() => player.evaluate((video) => video.duration)).toBe(2);
  await player.evaluate((video) => video.play());
  await expect.poll(() => player.evaluate((video) => video.currentTime)).toBeGreaterThan(0);
  checks.push("editor uploads 3 immutable parts, independent reviewer decodes and approves, learner plays A");

  await approve(2);
  await editorPanel.getByRole("button", { name: "替换当前视频" }).click();
  await expect(editorPanel.getByText("当前修订 2", { exact: false })).toBeVisible();
  const urlB = (await learnerStudy()).video.segments[0].url;
  assert.notEqual(urlA, urlB);
  assert.equal((await get(learner, urlA)).status(), 403);
  await expect(learner.getByText(/视频版本或权限已变化/)).toBeVisible({ timeout: 15000 });
  await expect(player).toHaveCount(0);
  await editorPanel.getByText("挂接历史与回退").click();
  await editorPanel.getByRole("button", { name: "回退至修订 1", exact: true }).click();
  await expect(editorPanel.getByText("当前修订 3", { exact: false })).toBeVisible();
  const urlRestored = (await learnerStudy()).video.segments[0].url;
  assert.notEqual(urlRestored, urlA);
  assert.equal((await get(learner, urlA)).status(), 403);
  assert.equal((await get(learner, urlB)).status(), 403);
  assert.equal((await get(learner, urlRestored)).status(), 200);
  checks.push("replace and rollback issue new links and stop stale playback while reading stays available");

  await reviewPanel.getByLabel("选择版本").selectOption(versionA);
  reviewer.once("dialog", (dialog) => dialog.accept());
  await reviewPanel.getByRole("button", { name: "撤回媒体授权" }).click();
  await expect(reviewPanel.getByText("媒体已撤回，图文仍可学习。")).toBeVisible();
  assert.equal((await get(learner, urlRestored)).status(), 403);
  assert.deepEqual(await learnerStudy(), original);
  await editorPanel.getByRole("button", { name: "回退为图文" }).click();
  await expect(editorPanel.getByText("当前修订 4", { exact: false })).toBeVisible();
  assert.deepEqual(await learnerStudy(), original);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  checks.push("independent reviewer withdrawal disables the last link; editor can return to text");
  result = "PASS_ADP_MEDIA_BROWSER_FIXTURE";
} finally {
  await browser?.close();
  if (server?.exitCode === null) {
    const closed = new Promise((resolve) => server.once("close", resolve));
    server.kill("SIGTERM");
    await Promise.race([closed, pause(5000)]);
    if (server.exitCode === null) {
      server.kill("SIGKILL");
      await closed;
    }
  }
  await rm(temp, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const receipt = { verificationId: id, result, checks, realCloudCalls: 0, blockedNonLoopback: external, pageErrors: errors };
  await writeFile(path.join(out, id + ".json"), JSON.stringify(receipt, null, 2) + "\n");
  if (result === "FAIL") await writeFile(path.join(out, id + ".log"), log);
  console.log(JSON.stringify(receipt));
}
