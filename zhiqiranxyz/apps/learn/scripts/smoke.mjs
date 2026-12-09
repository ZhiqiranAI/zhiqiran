import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const origin = "http://127.0.0.1:3020";
const directory = await mkdtemp(path.join(tmpdir(), "learn-http-"));
let logs = "";
function start() {
  const child = spawn(process.execPath, [".output/server/index.mjs"], {
    env: { ...process.env, LEARN_FIXTURE_DIRECTORY: directory,
      LEARN_STUDY_REHEARSAL: "1",
      NODE_OPTIONS: process.env.NODE_OPTIONS + " --import=" + path.resolve("scripts/study-media-fixture.mjs"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (s) => (logs += s));
  child.stderr.on("data", (s) => (logs += s));
  return child;
}
let server = start();
async function stop() {
  server.kill("SIGTERM");
  await new Promise((resolve) =>
    server.exitCode !== null ? resolve() : server.once("exit", resolve),
  );
}
const call = (url, init = {}) =>
  fetch(origin + url, { redirect: "manual", ...init });
try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null)
      throw new Error("Fixture server exited: " + logs);
    try {
      if ((await call("/api/health")).status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, "Fixture server failed to start: " + logs);
  const home = await call("/");
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /<html lang="zh-CN"/);
  assert.match(homeHtml, /到独立完成/);
  assert.match(homeHtml, /id="previews"/);
  for (const [previewPath, title] of [
    ["/previews/sample-inquiry-welcome", "资料核对合成样课"],
    ["/previews/sample-planning-welcome", "项目计划合成样课"],
  ]) {
    assert.ok(homeHtml.includes(`href="${previewPath}"`), previewPath);
    const preview = await call(previewPath);
    assert.equal(preview.status, 200, previewPath);
    const previewHtml = await preview.text();
    assert.ok(previewHtml.includes(`<h1>${title}</h1>`), previewPath);
    assert.match(previewHtml, /href="\/#previews"/);
  }
  assert.equal((await call("/previews/unknown-sample")).status, 404);
  assert.equal((await call("/api/workspace")).status, 401);
  assert.equal((await call("/api/learner/assessments")).status, 401);
  assert.equal((await call("/api/learner/remediation")).status, 401);
  const anonymous = await call("/workspace");
  assert.ok([302, 303, 307].includes(anonymous.status));
  const first = await call("/auth/login?returnTo=%2Fworkspace");
  assert.equal(first.status, 303);
  assert.match(first.headers.get("location"), /^\/auth\/fixture-login/);
  const form = await call(first.headers.get("location"));
  const html = await form.text();
  const nonce = form.headers.getSetCookie()[0].split(";")[0];
  const token = html.match(/name="csrfToken" value="([^"]+)"/)[1];
  const login = await call("/auth/fixture-login", {
    method: "POST",
    headers: { origin, cookie: nonce },
    body: new URLSearchParams({ csrfToken: token, returnTo: "/workspace" }),
  });
  assert.equal(login.status, 303);
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const page = await call("/workspace", { headers: { cookie } });
  assert.equal(page.status, 200);
  const pageHtml = await page.text();
  assert.doesNotMatch(pageHtml, /我的班级|授课班级|班级授权/);
  for (const path of ["/workspace/classes", "/workspace/teaching", "/teach/classes/old",
    "/present/classes/old/sessions/old", "/manage/classes", "/api/learner/classes",
    "/api/teacher/assets/old/download", "/api/learner/packages/old/download"]) {
    assert.equal((await call(path, { headers: { cookie } })).status, 404, path);
  }
  assert.match(pageHtml, /本地学习用户/);
  assert.match(pageHtml, /尚未开放/);
  assert.match(pageHtml, /我的学习概况/);
  assert.equal(page.headers.get("cache-control"), "private, no-store");
  const session = await (
    await call("/api/auth/session", { headers: { cookie } })
  ).json();
  assert.equal(session.data.authenticated, true);
  assert.equal(session.data.isAdmin, undefined);
  const mockHistory = await call("/api/learner/assessments", { headers: { cookie } });
  assert.equal(mockHistory.status, 200);
  assert.match(mockHistory.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await mockHistory.json()).data.report, []);
  const remediation = await call("/api/learner/remediation", { headers: { cookie } });
  assert.equal(remediation.status, 200);
  assert.match(remediation.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await remediation.json()).data.remediation, []);
  const unknownMock = "11111111-1111-4111-8111-111111111111";
  assert.equal((await call("/api/learner/assessments?attempt=" + unknownMock, { headers: { cookie } })).status, 403);
  for (const route of ["/learn/assessments", "/learn/assessments/" + unknownMock + "/report"]) {
    const shell = await call(route, { headers: { cookie } });
    assert.equal(shell.status, 200);
    assert.match(await shell.text(), /正在读取本人记录/);
  }

  const denied = await call("/api/auth/logout", {
    method: "POST",
    headers: { cookie, origin: "https://wrong.example" },
    body: new URLSearchParams({ csrfToken: session.data.csrfToken }),
  });
  assert.equal(denied.status, 403);
  const logout = await call("/api/auth/logout", {
    method: "POST",
    headers: { cookie, origin },
    body: new URLSearchParams({ csrfToken: session.data.csrfToken }),
  });
  assert.equal(logout.status, 303);
  assert.equal(
    (await call("/api/workspace", { headers: { cookie } })).status,
    401,
  );
  const restored = await call("/workspace", { headers: { cookie } });
  assert.ok([302, 303, 307].includes(restored.status));
  assert.equal((await call("/unknown")).status, 404);
  const relay = await call("/auth/frontchannel-logout");
  assert.equal(relay.status, 200);
  await stop();
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(directory);
  const fileKey = "learn/local/review/source.pdf";
  const { sha256, mime, size } = JSON.parse(await readFile("content/fixtures/file-review/objects.json"))[fileKey];
  await pg.query("INSERT INTO learn_storage_objects VALUES($1,'course','study',$2,$3,'ready')", [fileKey, sha256, size]);
  await pg.query("INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('smoke-original','study',$1,$2,$3,'learner')", [fileKey, sha256, mime]);
  await pg.exec(
    "INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES('smoke-download','study','smoke-original','study.text.node','study.text','learner_delivery','study.online','self_paced_online','learner','download','self_paced_prerequisite','smoke-condition','smoke-nonce','published')"
  );
  await pg.query("INSERT INTO learn_download_targets VALUES('smoke-target','smoke-download','smoke-original',$1,'smoke-condition','smoke-approval',true)", [sha256]);
  await pg.exec("INSERT INTO learn_download_approvals VALUES('smoke-target','smoke-approval',true)");
  await pg.close();
  server = start();
  for (let retry = 0; ; retry++) {
    if (server.exitCode !== null || retry >= 100) throw new Error("Fixture restart unavailable: " + logs);
    if (await call("/api/health").then((r) => r.ok).catch(() => false)) break;
    await pause(100);
  }
  const form2 = await call("/auth/fixture-login");
  const html2 = await form2.text();
  const csrf2 = html2.match(/name="csrfToken" value="([^"]+)"/)[1];
  const login2 = await call("/auth/fixture-login", {
    method: "POST",
    headers: { origin, cookie: form2.headers.getSetCookie()[0].split(";")[0] },
    body: new URLSearchParams({ csrfToken: csrf2, returnTo: "/workspace" }),
  });
  assert.equal(login2.status, 303);
  const current = { cookie: login2.headers.getSetCookie()[0].split(";")[0] };
  const context = JSON.stringify({ kind: "self_paced", enrollmentId: "study-u1" });
  const course = await call("/learn/courses/study?" + new URLSearchParams({ context }), { headers: current });
  assert.equal(course.status, 200);
  const content = await course.text();
  assert.match(content, /课程资料下载/);
  assert.match(content, /下载原文件/);
  assert.doesNotMatch(content, /创建 ZIP 作业|查看本课演示/);
  const download = "/api/learner/assets/smoke-original/download?" + new URLSearchParams({ bindingId: "smoke-download", context });
  assert.equal((await call(download)).status, 401);
  const head = await call(download, { method: "HEAD", headers: current });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-length"), String(size));
  assert.equal(head.headers.get("cache-control"), "private, no-store");
  const expected = await readFile("content/fixtures/file-review/source.pdf");
  const partial = await call(download, { headers: { ...current, Range: "bytes=0-7" } });
  assert.equal(partial.status, 206);
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()), expected.subarray(0, 8));
  const original = await call(download, { headers: current });
  assert.equal(original.status, 200);
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), expected);
  console.log("PASS learn online HTTP smoke: SSO, main SSR, retired routes, restart, individual original GET/HEAD/Range");
} finally {
  await stop();
  await rm(directory, { recursive: true, force: true });
}
