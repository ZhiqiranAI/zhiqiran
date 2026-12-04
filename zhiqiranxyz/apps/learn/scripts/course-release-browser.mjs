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
const { chromium, expect, request } = require("playwright/test");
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

try {
  await start(receipt.initialDatabase);
  browser = await chromium.launch({
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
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
  await expect(tab.getByText(/用同一段会议记录运行原版与改写版/)).toBeVisible();
  await stop();
  await start(receipt.database);
  // Reuse the browser context and the exact URL it previously read.
  const locked = await tab.reload();
  assert.equal(locked.headers()["cache-control"], "private, no-store");
  assert.match(locked.headers().vary, /cookie/i);
  await expect(
    tab.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  const html = await locked.text();
  for (const marker of [
    "仅合成修订版可见",
    '"readingBlockId"',
    '"markdownSource"',
  ])
    assert.ok(!html.includes(marker), marker);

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
  await expect(device.getByText(/已定位当前可达的账号记录/)).toBeVisible();
  await device.getByRole("link", { name: /^上一节/ }).click();
  await expect(device).toHaveURL(origin + previous);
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
  // Leave a paid lesson, change accounts in a second tab, then return via browser history.
  const privateText = "仅合成修订版可见";
  await device.addInitScript((marker) => {
    window.addEventListener("pagehide", () => { window.courseHistoryShow = null; });
    window.addEventListener("pageshow", (event) => {
      window.courseHistoryShow = {
        persisted: event.persisted,
        privateTextVisible: document.body.innerText.includes(marker),
      };
    });
  }, privateText);
  await device.goto(lesson);
  await expect(device.getByText(privateText, { exact: false })).toBeVisible();
  await device.goto(outline);
  const account = await own.newPage();
  await account.goto("/workspace");
  await account.getByRole("button", { name: "退出登录" }).click();
  await expect.poll(async () =>
    (await (await own.request.get("/api/auth/session")).json()).data.authenticated,
  ).toBe(false);
  await account.goto("/auth/login?returnTo=/workspace");
  await signIn(account, "fixture-learner");
  await expect.poll(async () =>
    (await (await own.request.get("/api/auth/session")).json()).data.user?.userId,
  ).toBe("fixture-learner");
  await device.goBack({ waitUntil: "commit" });
  await expect(device).toHaveURL(origin + lesson);
  await device.waitForFunction(() => window.courseHistoryShow != null);
  const historyReturn = await device.evaluate(() => window.courseHistoryShow);
  assert.equal(historyReturn.privateTextVisible, false);
  await expect(device.getByRole("heading", { name: "本课节需开通课程" })).toBeVisible();
  assert.ok(!(await device.content()).includes(privateText));

  // Restore the actual cached document with unchanged browser cookies after a server-side logout.
  await browser.close();
  browser = await chromium.launch({
    channel: "chromium",
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
      "--proxy-server=http://127.0.0.1:9",
      "--proxy-bypass-list=127.0.0.1;localhost",
      "--enable-features=BackForwardCache:should_ignore_blocklists/true,CacheControlNoStoreEnterBackForwardCache:level/restore-unless-cookie-change",
    ],
  });
  const restoredContext = await browser.newContext({ baseURL: origin, serviceWorkers: "block" });
  const restoredTab = await restoredContext.newPage();
  await restoredTab.addInitScript((marker) => {
    window.addEventListener("pagehide", () => { window.paidLessonRestore = null; });
    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      const markerVisible = () => document.body.innerText.includes(marker);
      const observation = { persisted: event.persisted, privateTextVisible: markerVisible(), frames: [] };
      window.paidLessonRestore = observation;
      const sample = () => {
        observation.frames.push(markerVisible());
        if (observation.frames.length < 10) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  }, privateText);
  await restoredTab.goto("/auth/login?returnTo=" + encodeURIComponent(lesson));
  await signIn(restoredTab, "fixture-other");
  await expect(restoredTab).toHaveURL(origin + lesson);
  const paidLesson = await restoredTab.goto(lesson);
  assert.equal(paidLesson.headers()["cache-control"], "private, no-store");
  await expect(restoredTab.getByText(privateText, { exact: false })).toBeVisible();
  await restoredTab.waitForLoadState("networkidle");
  const session = async () => (await (await restoredContext.request.get("/api/auth/session")).json()).data;
  const paidSession = await session();
  assert.equal(paidSession.user.userId, "fixture-other");
  const sessionCookie = (await restoredContext.cookies()).find(({ name }) => name === "zr_xyz_session");
  assert.ok(sessionCookie);
  await restoredTab.goto("/");
  const separateClient = await request.newContext({ baseURL: origin });
  try {
    const logout = await separateClient.post("/api/auth/logout", {
      headers: { origin, cookie: `${sessionCookie.name}=${sessionCookie.value}` },
      form: { csrfToken: paidSession.csrfToken },
      maxRedirects: 0,
    });
    assert.equal(logout.status(), 303);
  } finally {
    await separateClient.dispose();
  }
  assert.equal((await session()).authenticated, false);
  assert.ok((await restoredContext.cookies()).some(({ name, value }) =>
    name === sessionCookie.name && value === sessionCookie.value));
  assert.equal(await restoredTab.goBack({ waitUntil: "commit" }), null);
  await expect(restoredTab).toHaveURL(origin + lesson);
  await restoredTab.waitForFunction(() => window.paidLessonRestore?.frames.length === 10);
  const bfcacheRestore = await restoredTab.evaluate(() => window.paidLessonRestore);
  assert.equal(bfcacheRestore.persisted, true);
  assert.equal(bfcacheRestore.privateTextVisible, false);
  assert.ok(bfcacheRestore.frames.every((visible) => !visible), JSON.stringify(bfcacheRestore));
  await expect(restoredTab.getByRole("heading", { name: "本课节需开通课程" })).toBeVisible();
  await expect(restoredTab.getByText(privateText, { exact: false })).toHaveCount(0);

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
        historyReturn,
        bfcacheRestore: {
          ...bfcacheRestore,
          browserVersion: browser.version(),
          policy: "local Chromium test override with cookie-change eviction retained",
          serverSessionRevoked: true,
          sessionCookieUnchanged: true,
        },
        checked: [
          "same-page reload after public-to-paid",
          "three access states",
          "legacy outline/node/anchor and sign-in",
          "second-device reading position and lesson navigation",
          "approved original",
          "history return to paid lesson after switching to an unpaid account",
          "actual BFCache restore after server logout with no private text in the first ten animation frames",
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
    "PASS release revision, legacy links, cross-device reading position and approved original",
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
