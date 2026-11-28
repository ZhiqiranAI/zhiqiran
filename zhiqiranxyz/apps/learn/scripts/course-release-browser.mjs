import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";

if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw new Error("COURSE_RELEASE_BROWSER_FIXTURE_ONLY");
const receiptPath = process.env.LEARN_RELEASE_RECEIPT;
if (!receiptPath || !path.isAbsolute(receiptPath))
  throw new Error(
    "Set LEARN_RELEASE_RECEIPT to the absolute receipt.json from test:course-release",
  );
const receipt = JSON.parse(await readFile(receiptPath, "utf8"));
for (const database of [receipt.database, receipt.initialDatabase])
  assert.equal(path.dirname(database), path.dirname(receiptPath));
const origin = "http://127.0.0.1:3020";
const outline = "/courses/" + receipt.subject;
const lesson = outline + "/lessons/" + receipt.third;
const previous = outline + "/lessons/" + receipt.second;
const old = "/learn/courses/" + receipt.subject;
const block = receipt.third + ".body";
const require = createRequire(
  path.join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
  ),
);
const { chromium, expect } = require("playwright/test");
let server, browser;
let logs = "";

async function start(database) {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_FIXTURE_DIRECTORY: database,
      LEARN_TEST_CHECKOUT: "1",
      // The release test has already published the course in both snapshots.
      LEARN_MARKDOWN_READER: "0",
      NODE_OPTIONS: "--import=tsx " + process.env.NODE_OPTIONS,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => {
      logs += chunk;
    });
  for (let n = 0; n < 150; n++) {
    if (server.exitCode !== null) break;
    try {
      if ((await fetch(origin + "/api/health")).ok) return;
    } catch {}
    await pause(100);
  }
  throw new Error("Learn not ready");
}

async function stop() {
  if (!server) return;
  const child = server;
  server = undefined;
  if (child.exitCode !== null || child.signalCode !== null) return;
  const closed = new Promise((done) => child.once("close", done));
  child.kill("SIGTERM");
  await Promise.race([closed, pause(3000)]);
  if (child.exitCode === null && child.signalCode === null)
    child.kill("SIGKILL");
  await closed;
}

async function context() {
  const ctx = await browser.newContext({
    baseURL: origin,
    serviceWorkers: "block",
  });
  await ctx.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
  return ctx;
}

async function signIn(page, id) {
  await page.getByLabel("合成账号").selectOption(id);
  await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
}

async function play(page) {
  const player = page.locator("video");
  await expect(player).toBeVisible();
  await player.evaluate(async (video) => {
    video.muted = true;
    await video.play();
  });
  await expect
    .poll(() => player.evaluate((video) => video.currentTime))
    .toBeGreaterThan(0.12);
  await player.evaluate((video) => video.pause());
}

try {
  await start(receipt.initialDatabase);
  browser = await chromium.launch({
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
    ],
  });
  const guest = await context();
  const tab = await guest.newPage();
  const open = await tab.goto(lesson);
  assert.equal(open.headers()["cache-control"], "private, no-store");
  await play(tab);
  await stop();
  await start(receipt.database);
  // Reuse the browser context and the exact URL it previously played.
  const seen = [];
  tab.on("request", (request) => seen.push(request.url()));
  const locked = await tab.reload();
  assert.equal(locked.headers()["cache-control"], "private, no-store");
  assert.match(locked.headers().vary, /cookie/i);
  await expect(
    tab.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  const html = await locked.text();
  for (const marker of [
    "仅合成修订版可见",
    "/media/",
    '"readingBlockId"',
    '"markdownSource"',
  ])
    assert.ok(!html.includes(marker), marker);
  assert.ok(!seen.some((url) => url.includes("/media/")));
  for (const part of receipt.oldParts)
    assert.equal((await guest.request.get(part)).status(), 403);

  await tab.goto(old);
  await expect(tab).toHaveURL(origin + outline);
  await tab.goto(old + "?nodeId=" + receipt.third + ".node");
  await expect(tab).toHaveURL(origin + lesson);
  await tab.goto(old + "#lesson-" + receipt.third);
  await expect(tab).toHaveURL(origin + lesson);
  await tab.goto(old + "?nodeId=retired.node");
  await expect(tab).toHaveURL(origin + outline + "?legacy=unavailable");
  await expect(
    tab.getByText("原链接已隐藏或移除，请从课程大纲重新定位。"),
  ).toBeVisible();

  await tab.goto(old + "#" + block);
  await expect(tab).toHaveURL(origin + lesson + "#" + block);
  await tab.getByRole("link", { name: "登录查看课程权益" }).click();
  await signIn(tab, "fixture-learner");
  await expect(tab).toHaveURL(origin + lesson + "#" + block);
  await expect(
    tab.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  await expect(tab.locator("video")).toHaveCount(0);
  const deniedFile = await guest.request.get(receipt.download);
  assert.equal(deniedFile.status(), 403, await deniedFile.text());

  const own = await context();
  const device = await own.newPage();
  await device.goto(old + "#" + block);
  await expect(device).toHaveURL(origin + lesson + "#" + block);
  await device.getByRole("link", { name: "登录查看课程权益" }).click();
  await signIn(device, "fixture-other");
  await expect(device).toHaveURL(origin + lesson + "#" + block);
  await expect(
    device.getByText("仅合成修订版可见。", { exact: false }),
  ).toBeVisible();
  await expect(device.locator('[id="' + block + '"]')).toBeVisible();
  await device.getByRole("button", { name: "从账号保存位置继续" }).click();
  await expect
    .poll(() => device.locator("video").evaluate((v) => v.currentTime))
    .toBeCloseTo(receipt.progressMs / 1000, 1);
  await play(device);
  await device.getByRole("link", { name: /^上一节/ }).click();
  await expect(device).toHaveURL(origin + previous);
  await expect(device.locator("video")).toBeVisible();
  await device.getByRole("link", { name: /^下一节/ }).click();
  await expect(device).toHaveURL(origin + lesson);
  await expect(
    device.getByRole("link", { name: /开始本人尝试/ }),
  ).toBeVisible();
  assert.equal((await own.request.head(receipt.download)).status(), 200);
  assert.equal(
    (
      await own.request.get(receipt.download, {
        headers: { Range: "bytes=0-7" },
      })
    ).status(),
    206,
  );
  const evidencePath = path.join(
    path.dirname(receiptPath),
    "browser-evidence.json",
  );
  const evidence =
    JSON.stringify(
      {
        verificationId: process.env.LEARN_VERIFICATION_ID,
        result: "PASS_COURSE_RELEASE_BROWSER_FIXTURE",
        scope: "fixture",
        revisions: receipt.revisions,
        lesson,
        panel: "account continuation",
        resumedMs: receipt.progressMs,
        checked: [
          "same-page reload after public-to-paid",
          "old poster/captions/video",
          "three access states",
          "legacy outline/node/anchor and sign-in",
          "second-device playback and lesson navigation",
          "approved original",
        ],
      },
      null,
      2,
    ) + "\n";
  await writeFile(evidencePath, evidence);
  const output = process.env.LEARN_FIRST_BATCH_EVIDENCE;
  if (output)
    await writeFile(path.join(output, "course-release-browser.json"), evidence);
  console.log(
    "PASS release revision, legacy links, cross-device playback and approved original",
  );
  console.log(evidencePath);
} catch (error) {
  console.error(
    logs
      .split("\n")
      .filter((line) => line.length < 1500)
      .slice(-35)
      .join("\n"),
  );
  throw error;
} finally {
  await browser?.close();
  await stop();
}
