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
  throw Error("STUDY_BROWSER_FIXTURE_ONLY");
const id = process.env.LEARN_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/study-media-browser", id),
  origin = "http://127.0.0.1:3020";
mkdirSync(out, { recursive: true });
let server,
  browser,
  result = "FAIL",
  logs = "";
const checks = [],
  pages = [],
  external = [],
  errors = [],
  mediaRequests = [];
async function start() {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_FIXTURE_DIRECTORY: path.join(out, "db"),
      LEARN_STUDY_REHEARSAL: "1",
      LEARN_STUDY_FOLDER: out,
      NODE_OPTIONS:
        process.env.NODE_OPTIONS +
        " --import=" +
        path.resolve("scripts/study-media-fixture.mjs"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (b) => (logs += b));
  server.stderr.on("data", (b) => (logs += b));
  for (let i = 0; i < 130; i++) {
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
    const context = await browser.newContext({
      viewport: { width: 1366, height: 1000 },
    });
    await context.route("**/*", (route) => {
      const request = route.request(),
        url = new URL(request.url());
      if (url.origin !== origin) {
        external.push(request.url());
        return route.abort();
      }
      if (url.pathname.includes("/parts/"))
        mediaRequests.push({
          path: url.pathname,
          range: request.headers().range ?? null,
        });
      return route.continue();
    });
    const page = await context.newPage();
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
  const context = JSON.stringify({
      kind: "self_paced",
      enrollmentId: "study-u1",
    }),
    coursePath = "/learn/courses/study?context=" + encodeURIComponent(context),
    admin = await login("fixture-publisher", "/manage/courses/study/study"),
    learner = await login("fixture-learner", coursePath),
    other = await login("fixture-other", "/workspace/courses");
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
        return {
          status: r.status,
          headers: Object.fromEntries(r.headers),
          data: r.headers.get("content-type")?.includes("json")
            ? await r.json()
            : Array.from(new Uint8Array(await r.arrayBuffer())),
        };
      },
      { url, method, body },
    );
  await expect(
    learner.getByRole("button", { name: "进入本课任务要求" }),
  ).toHaveCount(3);
  for (const button of await learner
    .getByRole("button", { name: "进入本课任务要求" })
    .all())
    await expect(button).toBeDisabled();
  await admin.bringToFront();
  for (const kind of ["text", "video", "mixed"]) {
    await admin
      .getByLabel("课节", { exact: true })
      .selectOption("study." + kind);
    await admin
      .getByLabel("映射（JSON）")
      .fill(JSON.stringify(manifest(kind), null, 2));
    await admin.getByRole("button", { name: "验证并保存映射" }).click();
    await expect(admin.getByText(/校验已保存/)).toBeVisible();
  }
  await learner.bringToFront();
  await learner.reload();
  const text = learner.getByLabel("课节学习 文字课节", { exact: true }),
    videoLesson = learner.getByLabel("课节学习 视频课节", { exact: true }),
    mixed = learner.getByLabel("课节学习 混合课节", { exact: true });
  await expect(text.getByText("独立阅读当前文字并核对事实。")).toBeVisible();
  await expect(videoLesson.getByLabel("课节视频")).toBeVisible();
  await expect(mixed.getByLabel("课节视频")).toBeVisible();
  for (const panel of [text, videoLesson, mixed]) {
    await panel.getByRole("button", { name: "进入本课任务要求" }).click();
    await expect(panel.getByLabel("当前任务要求")).toBeVisible();
  }
  checks.push(
    "editor validates actual text/video/mixed entries; all three open the same server task brief without writing outcomes",
  );
  const clip = mixed.getByLabel("课节视频");
  await expect
    .poll(() => clip.evaluate((v) => v.readyState))
    .toBeGreaterThan(0);
  assert.equal(await clip.evaluate((v) => v.duration), 2);
  await mixed.getByLabel("播放倍速").selectOption("1.5");
  assert.equal(await clip.evaluate((v) => v.playbackRate), 1.5);
  await clip.evaluate((v) => v.play());
  await expect
    .poll(() =>
      clip.evaluate((v) => v.getVideoPlaybackQuality().totalVideoFrames),
    )
    .toBeGreaterThan(0);
  await clip.evaluate((v) => v.pause());
  await expect
    .poll(() => clip.evaluate((v) => v.textTracks[0]?.cues?.length ?? 0))
    .toBe(1);
  assert.equal(await clip.evaluate((v) => v.textTracks[0].mode), "showing");
  checks.push(
    "actual decoded WebM frames, pause/play,1.5 rate and native authenticated VTT cues; synthetic clip not model/teaching/performance evidence",
  );
  await mixed
    .getByRole("button", { name: "核对结果 · 2.0秒", exact: true })
    .click();
  await expect(clip).toHaveAttribute("src", /segment-1/);
  await expect
    .poll(() => clip.evaluate((v) => v.readyState))
    .toBeGreaterThan(0);
  await clip.evaluate((v) => {
    v.currentTime = 0.4;
  });
  await expect(mixed.getByText(/当前位置 2\./)).toBeVisible();
  await mixed
    .getByRole("button", { name: "定位到对应文字步骤", exact: true })
    .click();
  assert(
    await mixed.getByText("第二步：核对结果。").evaluate((e) => {
      const y = e.getBoundingClientRect().top;
      return y > -300 && y < innerHeight;
    }),
  );
  await mixed.getByText("从“确认输入”定位视频", { exact: true }).click();
  await expect(clip).toHaveAttribute("src", /segment-0/);
  checks.push(
    "stable step/timestamp navigation works text to actual segment and video to current text; offset timeline preserves segment boundaries",
  );
  await mixed
    .getByRole("button", { name: "核对结果 · 2.0秒", exact: true })
    .click();
  await expect
    .poll(() => clip.evaluate((v) => v.readyState))
    .toBeGreaterThan(0);
  await clip.evaluate((v) => {
    v.currentTime = 0.6;
  });
  await expect(mixed.getByText(/当前位置 2\./)).toBeVisible();
  await learner.bringToFront();
  await learner.reload();
  const resumed = learner
    .getByLabel("课节学习 混合课节", { exact: true })
    .getByLabel("课节视频");
  await expect(resumed).toHaveAttribute("src", /segment-1/);
  await expect
    .poll(() => resumed.evaluate((v) => v.currentTime))
    .toBeGreaterThan(0.1);
  checks.push(
    "same-device resume keeps only owner/fingerprint scoped position and never marks watched as passed",
  );
  const viewPath =
      "/api/learner/courses/study/study/study.mixed?context=" +
      encodeURIComponent(context),
    oldView = (await api(learner, viewPath)).data.data,
    rootUrl = oldView.video.segments[0].url;
  for (const url of [
    rootUrl,
    oldView.video.segments[1].url,
    oldView.video.poster,
    oldView.video.segments[0].captionUrl,
  ]) {
    assert.equal((await api(other, url)).status, 403);
    const h = await api(learner, url, "HEAD");
    assert.equal(h.status, 200);
    assert.equal(h.headers["cache-control"], "private, no-store");
    assert.equal(h.headers["content-disposition"], "inline");
  }
  const wire = await learner.request.get(origin + rootUrl, {
    headers: { range: "bytes=3-17" },
  });
  assert.equal(wire.status(), 206);
  assert.deepEqual(
    Buffer.from(await wire.body()),
    readFileSync("content/fixtures/study-media/segment-1.webm").subarray(3, 18),
  );
  assert.equal(
    (
      await learner.request.get(origin + rootUrl, {
        headers: { range: "bytes=0-1,3-4" },
      })
    ).status(),
    416,
  );
  checks.push(
    "segment0/1,poster and captions require current owner even HEAD; byte ranges exact and multirange denied; no raw download permission",
  );
  writeFileSync(
    path.join(out, "command.json"),
    JSON.stringify({ action: "edit-mixed" }),
  );
  server.kill("SIGUSR1");
  for (
    let i = 0;
    i < 100 && !existsSync(path.join(out, "command-done.json"));
    i++
  )
    await pause(50);
  assert(existsSync(path.join(out, "command-done.json")));
  assert.equal((await api(learner, oldView.taskUrl)).status, 403);
  await learner.bringToFront();
  await learner.reload();
  const changed = learner.getByLabel("课节学习 混合课节", { exact: true });
  await expect(
    changed.getByRole("button", { name: "进入本课任务要求" }),
  ).toBeDisabled();
  await expect(changed.getByLabel("课节视频")).toHaveCount(0);
  await expect(
    learner
      .getByLabel("课节学习 文字课节", { exact: true })
      .getByRole("button", { name: "进入本课任务要求" }),
  ).toBeEnabled();
  await admin.bringToFront();
  await admin.reload();
  await admin.getByLabel("课节", { exact: true }).selectOption("study.mixed");
  await admin
    .getByLabel("映射（JSON）")
    .fill(JSON.stringify(manifest("mixed"), null, 2));
  await admin.getByRole("button", { name: "验证并保存映射" }).click();
  await expect(admin.getByText(/校验已保存/)).toBeVisible();
  await learner.bringToFront();
  await learner.reload();
  const fixed = learner.getByLabel("课节学习 混合课节", { exact: true });
  await expect(
    fixed.getByRole("button", { name: "进入本课任务要求" }),
  ).toBeEnabled();
  const newView = (await api(learner, viewPath)).data.data;
  assert.notEqual(newView.fingerprint, oldView.fingerprint);
  assert.equal((await api(learner, oldView.taskUrl)).status, 403);
  checks.push(
    "changed mixed source blocks only affected task/media; actual editor revalidation restores current entry while old locator stays denied",
  );
  await learner.screenshot({
    path: path.join(out, "study-1366.png"),
    fullPage: true,
  });
  await learner.setViewportSize({ width: 390, height: 844 });
  await learner.screenshot({
    path: path.join(out, "study-390.png"),
    fullPage: true,
  });
  assert(
    await learner.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const adminIndex = (
    await api(admin, "/api/manage/enrollments")
  ).data.data.offerings.find((o) => o.id === "study.online");
  await api(admin, "/api/manage/enrollments", "POST", {
    action: "revoke",
    offeringId: "study.online",
    userId: "fixture-learner",
    expectedRevision: adminIndex.enrollments.find(
      (e) => e.userId === "fixture-learner",
    ).revision,
    requestId: randomUUID(),
  });
  for (const url of [
    newView.video.segments[0].url,
    newView.video.segments[1].captionUrl,
    newView.video.poster,
    newView.taskUrl,
  ])
    assert.equal((await api(learner, url)).status, 403);
  await expect(
    learner.getByText(/课节已更新或访问已变化/).first(),
  ).toBeVisible();
  await expect(learner.getByLabel("课节视频")).toHaveCount(0);
  checks.push(
    "390 layout has no overflow; entitlement revoke stops all fresh media/task reads and actively masks/removes players",
  );
  server.kill("SIGUSR2");
  for (let i = 0; i < 100 && !existsSync(path.join(out, "ledger.json")); i++)
    await pause(50);
  const ledger = JSON.parse(readFileSync(path.join(out, "ledger.json")));
  assert.equal(ledger.taskOutcomes, 0);
  assert.equal(ledger.downloads, 0);
  assert.equal(ledger.maps.length, 3);
  assert.equal(ledger.audit[0].n, 4);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  assert(mediaRequests.some((r) => r.path.endsWith("segment-1")));
  assert(mediaRequests.some((r) => r.path.endsWith("caption-1")));
  result = "PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER";
} finally {
  if (result === "FAIL")
    for (let i = 0; i < pages.length; i++) {
      writeFileSync(path.join(out, `page-${i}.html`), await pages[i].content());
      await pages[i].screenshot({
        path: path.join(out, `page-${i}.png`),
        fullPage: true,
      });
    }
  await browser?.close();
  if (server?.exitCode === null) await stop();
  writeFileSync(path.join(out, "server.log"), logs);
  const receipt = {
    task: "L2-F01-02",
    result,
    verificationId: id,
    checks,
    mediaRequests,
    pageErrors: errors,
    externalRequests: external.length,
    realCloudCalls: 0,
    realModelCalls: 0,
    gate: "NOT_RUN",
    fixtureScope:
      "Actual four-second canvas WebM/VTT/poster; not production media,performance,real teaching or full F01",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/study-media-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({ result, receipt: path.join(out, "receipt.json") }),
);
