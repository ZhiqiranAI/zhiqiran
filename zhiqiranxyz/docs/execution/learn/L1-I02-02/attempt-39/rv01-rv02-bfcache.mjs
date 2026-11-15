import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { access, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";
import * as api from "../.output/package-worker/edition.mjs";
import { setupEdition, subject } from "./sample-edition-fixture.mjs";

const receiptPath = process.argv[2];
assert.ok(receiptPath, "Pass a path for the JSON receipt");
assert.notEqual(process.env.NODE_ENV, "production");
const origin = "http://127.0.0.1:3032";
const expectedSha = "f43602ac0fb17a06f15a0f32f41e14ba4979bbf1";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const teacherMark = "RV_BROWSER_TEACHER_BODY";
const laterMark = "RV_BROWSER_D02_LATER";
const replyMark = "RV_BROWSER_D06_R01";
const teacherFile = `${subject}.d02.synthetic-handout`;
const laterFile = `${subject}.d02.M04`;
const replyFile = `${subject}.d06-x01.R01`;
const hidden = new RegExp([teacherMark, laterMark, replyMark].join("|"));
const teacher = "fixture-learner";
const learner = "fixture-other";
const classroomPath = (cls) => `/api/teacher/classes/fde-class-${cls}/classroom`;
const archiveRoot = path.resolve(".artifacts/security-archives");
const directory = await mkdtemp(path.join(tmpdir(), "learn-rv01-rv02-"));
const archive = path.join(archiveRoot, sha(directory));
const env = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "SYSTEMROOT", "LANG"].map((key) => [key, process.env[key]]).filter(([, value]) => value),
);
Object.assign(env, {
  HOST: "127.0.0.1",
  PORT: "3032",
  LEARN_ORIGIN: origin,
  LEARN_ADAPTER_MODE: "fixture",
  LEARN_LOCAL_FIXTURE: "1",
  LEARN_FIXTURE_DIRECTORY: directory,
  LEARN_FILE_PREVIEW_DISABLED: "true",
});
const receipt = {
  candidateSha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  entry: "node --import ./scripts/fixture-guard.mjs scripts/rv01-rv02-bfcache.mjs <receipt.json>",
  environment: "LOCAL_LOOPBACK_HTTP_FIXTURE",
  filePreviewDisabled: true,
  formal: "NOT_RUN",
  l1Gi: "NOT_RUN",
  result: "FAIL",
  checks: [],
  cleanup: "PENDING",
};
const record = (id, evidence) => receipt.checks.push({ id, result: "PASS", ...evidence });
let pg, server, browser, serverExit;
let logs = "";

async function syntheticEdition() {
  // Preserve the registered lessons, authorizations and checkpoint rule. All test
  // material payloads and the teacher handout are synthetic plain text.
  const edition = await api.readSampleEdition();
  for (const lesson of edition.course.lessons) {
    for (const block of lesson.blocks) {
      block.markdown = block.stageKey === "d06-r01" ? replyMark
        : block.stageKey === "d02-m04" ? laterMark : `合成课次正文 ${lesson.code}`;
    }
  }
  const d02 = edition.course.lessons.find((lesson) => lesson.code === "D02");
  d02.blocks.push({
    id: `${subject}.d02.synthetic-teacher-body`,
    title: "合成教师讲义",
    kind: "text",
    audience: "teacher",
    release: "lesson",
    source: { ref: "rv01-rv02-fixture", kind: "teacher_manuscript" },
    markdown: teacherMark,
  });
  edition.resources.push({ assetId: teacherFile, classification: "teacher" });
  edition.artifactPlan.push({
    assetId: teacherFile,
    nodeId: `${subject}.d02.node`,
    audience: "teacher",
    purpose: "download",
    offeringId: null,
    release: "lesson",
    required: false,
  });
  for (const resource of edition.resources) {
    const { assetId } = resource;
    const body = assetId === teacherFile ? teacherMark : assetId === laterFile ? laterMark
      : assetId === replyFile ? replyMark : `合成原件 ${assetId}`;
    const bytes = Buffer.from(body);
    Object.assign(resource, { bytes, sha256: sha(bytes), size: bytes.length,
      mime: "text/plain", fileName: `${assetId}.txt` });
  }
  return edition;
}

async function data(client, url) {
  const response = await client.get(url);
  assert.equal(response.status(), 200, url);
  return (await response.json()).data;
}
async function login(page, user, target = "/workspace") {
  await page.goto(`${origin}/auth/login?returnTo=${encodeURIComponent(target)}`);
  await page.locator('select[name="accountId"]').selectOption(user);
  await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
  assert.equal((await data(page.request, "/api/auth/session")).user.userId, user);
}
async function searchBrowser(page, url, { match, exclude = hidden, status = 200 } = {}) {
  const response = await page.goto(origin + url);
  assert.equal(response.status(), status, url);
  const cache = response.headers()["cache-control"] ?? null;
  assert.equal(cache, "private, no-store", url);
  const html = await response.text();
  await page.waitForFunction(() => window.__TSR_ROUTER__?.stores?.cachedMatches);
  const state = await page.evaluate(() => JSON.stringify({
    matches: window.__TSR_ROUTER__.state.matches,
    cached: window.__TSR_ROUTER__.stores.cachedMatches.get(),
    local: Object.values(localStorage),
    session: Object.values(sessionStorage),
  }));
  const dom = await page.locator("body").innerText();
  for (const [source, value] of Object.entries({ html, state, dom })) {
    assert.ok(!exclude || !exclude.test(value), `${url} ${source} contains a forbidden marker`);
    if (match) assert.ok(match.test(value), `${url} ${source} is missing the positive marker`);
  }
  return { status, cache, checked: ["SSR", "router", "DOM"] };
}

try {
  assert.equal(receipt.candidateSha, expectedSha);
  pg = new PGlite(directory);
  await pg.waitReady;
  for (const file of (await readdir("db/initialization")).filter((name) => /^\d{3}-.*\.sql$/.test(name)).sort()) {
    await pg.exec(await readFile(path.join("db/initialization", file), "utf8"));
  }
  await pg.exec("UPDATE learn_runtime_boundary SET allow_local_controlled=true; INSERT INTO learn_accounts(user_id) VALUES('fixture-learner')");
  const fixture = await setupEdition({
    pg, db: api.createDatabase({ transaction: (work) => pg.transaction(work) }), api, directory,
    loadEdition: syntheticEdition,
    actors: { editor: teacher, teacher, reviewer: "fixture-reviewer", publisher: "fixture-publisher", learners: [learner] },
  });
  assert.deepEqual((await pg.query("SELECT state, alumni_access_enabled FROM learn_classes ORDER BY id")).rows,
    Array(2).fill({ state: "active", alumni_access_enabled: false }));
  await pg.close();
  pg = undefined;
  server = spawn(process.execPath, ["--import", "./scripts/fixture-guard.mjs", "--import", "./scripts/fixture-bootstrap.mjs", ".output/server/index.mjs"], { env, stdio: ["ignore", "pipe", "pipe"] });
  serverExit = once(server, "exit");
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => { logs += chunk; });
  let ready = false;
  for (let i = 0; i < 100 && server.exitCode === null; i++) {
    const response = await fetch(origin + "/api/health").catch(() => null);
    if (response?.ok) { ready = (await response.json()).data.mode === "fixture"; break; }
    await wait(100);
  }
  assert.ok(ready && server.exitCode === null, logs);
  const require = createRequire(path.join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json"));
  const { chromium, expect } = require("playwright/test");
  browser = await chromium.launch({ channel: "chromium", headless: true, ignoreDefaultArgs: ["--disable-back-forward-cache"], args: [
    "--disable-background-networking", "--disable-component-update", "--disable-sync",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
  ] });
  receipt.browser = browser.version();
  receipt.channel = "chromium";
  const context = await browser.newContext({ serviceWorkers: "block", baseURL: origin });
  context.setDefaultTimeout(10000);
  const external = [];
  context.on("request", (request) => {
    const requestOrigin = new URL(request.url()).origin;
    if (requestOrigin !== origin) external.push(requestOrigin);
  });
  await context.addInitScript(({ markers }) => {
    const markerPresent = () => markers.some((marker) => document.body?.innerText.includes(marker));
    window.__rvDocumentId = crypto.randomUUID();
    window.__rvHistoryShows = [];
    window.addEventListener("pageshow", (event) => {
      window.__rvHistoryShows.push({
        persisted: event.persisted,
        markerPresent: markerPresent(),
      });
    });
  }, { markers: [teacherMark, laterMark, replyMark] });
  const page = await context.newPage();
  const account = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const notUsed = [];
  await cdp.send("Page.enable");
  cdp.on("Page.backForwardCacheNotUsed", (event) => {
    notUsed.push(event.notRestoredExplanations.map(({ reason }) => reason));
  });

  const teacherPath = `/teach/courses/${subject}?nodeId=${subject}.d02.node`;
  const x01 = fixture.context("d06-x01");
  const sessionPath = `/learn/classes/${x01.classId}/sessions/${x01.teachingSessionId}?enrollmentId=${x01.enrollmentId}`;

  async function switchAccount(user) {
    await account.goto(origin + "/workspace");
    const logout = account.waitForResponse((r) => r.url() === origin + "/api/auth/logout");
    await account.getByRole("button", { name: "退出登录" }).click();
    assert.equal((await logout).status(), 303);
    assert.equal((await data(account.request, "/api/auth/session")).authenticated, false);
    await login(account, user);
    assert.equal((await data(page.request, "/api/auth/session")).user.userId, user);
  }

  async function observeHistoryReturn(id, route, marker, nextUser) {
    const source = await searchBrowser(page, route, {
      match: new RegExp(marker),
      exclude: null,
    });
    await page.waitForFunction(() => window.__rvHistoryShows?.length > 0);
    const original = await page.evaluate(() => ({
      id: window.__rvDocumentId,
      events: window.__rvHistoryShows.length,
    }));
    await page.goto(origin + "/");
    await switchAccount(nextUser);
    const priorReasons = notUsed.length;
    const response = await page.goBack({ waitUntil: "commit" });
    assert.equal(page.url(), origin + route);
    await page.waitForFunction(({ id, events }) => {
      if (!window.__rvHistoryShows?.length) return false;
      return window.__rvDocumentId !== id || window.__rvHistoryShows.length > events;
    }, original);
    const observed = await page.evaluate(() => ({
      documentId: window.__rvDocumentId,
      show: window.__rvHistoryShows.at(-1),
      navigationType: performance.getEntriesByType("navigation").at(-1)?.type,
    }));
    assert.equal(typeof observed.show.persisted, "boolean");
    assert.equal(observed.documentId === original.id, observed.show.persisted);
    const observation = {
      id,
      source,
      currentUser: nextUser,
      pageshowPersisted: observed.show.persisted,
      sameDocument: observed.documentId === original.id,
      historyHttpStatus: response?.status() ?? null,
      navigationType: observed.navigationType,
      bfcacheNotRestoredReasons: notUsed.slice(priorReasons).flat(),
      restoredPageLeakCheck: "NOT_RUN",
    };
    receipt.checks.push(observation);
    if (!observed.show.persisted) return;

    observation.restoredPageLeakCheck = "FAIL";
    observation.restrictedMarkerAtPageshow = observed.show.markerPresent;
    assert.equal(observed.show.markerPresent, false);
    await expect(page.getByRole("heading", { name: "无权访问" })).toBeVisible();
    const router = await page.evaluate(() => JSON.stringify({
      matches: window.__TSR_ROUTER__.state.matches,
      cached: window.__TSR_ROUTER__.stores.cachedMatches.get(),
    }));
    assert.doesNotMatch(await page.locator("body").innerText(), hidden);
    assert.doesNotMatch(router, hidden);
    observation.restoredPageLeakCheck = "PASS";
  }

  await login(account, teacher);
  const checkpointKey = "x01-inquiry-saved";
  async function applyStageCommand(input) {
    const current = await data(account.request, classroomPath("a"));
    const response = await account.request.post(classroomPath("a"), {
      headers: { origin, "x-csrf-token": current.csrfToken },
      data: {
        requestId: randomUUID(), expectedRevision: current.revision,
        expectedPolicy: current.policyFingerprint, sessionId: x01.teachingSessionId, ...input,
      },
    });
    assert.equal(response.status(), 200, await response.text());
  }
  await applyStageCommand({
    action: "record_checkpoint", enrollmentId: x01.enrollmentId, checkpointKey,
    fileName: "X01-inquiry.md", fileSha256: sha(checkpointKey), attested: true,
  });
  await applyStageCommand({ action: "release_stage", stageKey: "d06-r01" });

  await observeHistoryReturn("teacher-to-learner-history", teacherPath, teacherMark, learner);
  await observeHistoryReturn("learner-to-teacher-history", sessionPath, replyMark, teacher);
  assert.deepEqual(external, []);
  receipt.externalRequests = external.length;

  await browser.close();
  browser = undefined;
  server.kill("SIGTERM");
  await serverExit;
  pg = new PGlite(directory);
  await pg.waitReady;
  const { rows: [readback] } = await pg.query(
    "SELECT count(*)::int AS file_reviews FROM learn_file_review_requests",
  );
  assert.deepEqual(readback, { file_reviews: 0 });
  record("fixture-readback", readback);
  const restores = receipt.checks.filter((entry) => entry.pageshowPersisted).length;
  receipt.actualRestores = restores;
  receipt.result = restores === 2 ? "PASS_LOCAL_BFCACHE_ONLY"
    : restores === 0 ? "BLOCKED_BFCACHE_NOT_RESTORED" : "PARTIAL_LOCAL_BFCACHE";

} catch (error) {
  receipt.failure = error.stack;
  if (logs) console.error(logs);
  throw error;
} finally {
  await browser?.close();
  if (server && server.exitCode === null && !server.signalCode) {
    server.kill("SIGTERM");
    await serverExit;
  }
  await pg?.close();
  for (const target of [directory, archive]) {
    await rm(target, { recursive: true, force: true });
    await assert.rejects(access(target), { code: "ENOENT" });
  }
  receipt.cleanup = "PASS_LOCAL_BROWSER_SERVER_DB_OBJECTS_ARCHIVE_REMOVED";
  await writeFile(receiptPath, JSON.stringify(receipt, null, 2) + "\n");
}
