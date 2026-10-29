import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { readFile, readdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const origin = "http://127.0.0.1:3020";
const directory = await mkdtemp(path.join(tmpdir(), "learn-http-"));
let logs = "";
function start() {
  const child = spawn(process.execPath, [".output/server/index.mjs"], {
    env: { ...process.env, LEARN_FIXTURE_DIRECTORY: directory },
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
  assert.match(await home.text(), /从理解，到独立完成/);
  assert.equal((await call("/api/workspace")).status, 401);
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
  assert.match(pageHtml, /本地学习用户/);
  assert.match(pageHtml, /尚未开放/);
  assert.match(pageHtml, /我的学习概况/);
  assert.equal(page.headers.get("cache-control"), "private, no-store");
  const session = await (
    await call("/api/auth/session", { headers: { cookie } })
  ).json();
  assert.equal(session.data.authenticated, true);
  assert.equal(session.data.isAdmin, undefined);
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
  // Authenticated HTTP reads must reflect persisted SQL, including after restart.
  await stop();
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(directory);
  await pg.waitReady;
  await pg.exec(
    "INSERT INTO public.learn_goals(id,user_id,objective) VALUES('after-restart','fixture-learner','重启恢复的目标');INSERT INTO public.learn_goals(id,user_id,objective) VALUES('unrelated','fixture-other','其他人的目标');INSERT INTO learn_course_creators VALUES('fixture-learner','2099-01-01',false)",
  );
  await pg.close();
  server = start();
  for (let i = 0; i < 80; i++) {
    try {
      if ((await call("/api/health")).status === 200) break;
    } catch {}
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
  const cookie2 = login2.headers.getSetCookie()[0].split(";")[0];
  const restoredSummary = await (
    await call("/api/workspace", { headers: { cookie: cookie2 } })
  ).json();
  assert.deepEqual(restoredSummary.data.summary, {
    selfPaced: 0,
    cohort: 0,
    personalGoals: 2,
  });
  assert.match(
    await (await call("/workspace", { headers: { cookie: cookie2 } })).text(),
    /我的学习概况/,
  );
  // Actual management SSR/API with an explicitly provisioned local grant.
  const managerPage = await call("/manage/courses", {
    headers: { cookie: cookie2 },
  });
  assert.equal(managerPage.status, 200);
  assert.equal(managerPage.headers.get("cache-control"), "private, no-store");
  assert.match(await managerPage.text(), /课程工作稿/);
  const manageSession = await (
    await call("/api/manage/courses", { headers: { cookie: cookie2 } })
  ).json();
  const configuredCourse = JSON.parse(
    await readFile("content/fixtures/sample-planning.json", "utf8"),
  );
  configuredCourse.lessons = [configuredCourse.lessons[0]];
  configuredCourse.nodes = [configuredCourse.nodes[0]];
  configuredCourse.editorialState = "review_ready";
  const importInit = {
    method: "POST",
    headers: {
      origin,
      cookie: cookie2,
      "content-type": "application/json",
      "x-csrf-token": manageSession.data.csrfToken,
    },
    body: JSON.stringify({ course: configuredCourse, expectedDigest: null }),
  };
  assert.equal((await call("/api/manage/courses", importInit)).status, 200);
  assert.equal((await call("/api/manage/courses", importInit)).status, 409);
  assert.equal((await call("/api/manage/courses/sample-planning")).status, 401);
  const importedDraft = await call("/api/manage/courses/sample-planning", {
    headers: { cookie: cookie2 },
  });
  assert.equal(importedDraft.headers.get("cache-control"), "private, no-store");
  assert.equal(
    (await importedDraft.json()).data.course.subject.id,
    "sample-planning",
  );
  assert.equal(
    (
      await call("/api/learner/courses/sample-planning?role=teacher", {
        headers: { cookie: cookie2 },
      })
    ).status,
    403,
  );
  await stop();
  const stored = new PGlite(directory);
  await stored.waitReady;
  assert.equal(
    (
      await stored.query(
        "SELECT payload->'subject'->>'id' AS id FROM learn_subject_drafts WHERE subject_id='sample-planning'",
      )
    ).rows[0].id,
    "sample-planning",
  );
  assert.equal(
    (await stored.query("SELECT * FROM learn_current_courses")).rows.length,
    0,
  );
  await stored.exec(`
    INSERT INTO learn_publish_grants SELECT 'fixture-learner','sample-planning',cap,'2099-01-01',false FROM unnest(ARRAY['content_review','safety_review','artifact_review','publish']) cap;
    INSERT INTO learn_offerings VALUES('smoke-offline','sample-planning','offline_cohort');
    INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES('smoke-class','sample-planning','smoke-offline','2099-01-01');
    INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('smoke-class','fixture-learner','2099-01-01');
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES('smoke-e','fixture-learner','sample-planning','smoke-offline','offline_cohort','smoke-class','2099-01-01');
    INSERT INTO learn_trial_test_accounts VALUES('fixture-learner','2099-01-01',false);
    INSERT INTO learn_subject_grants VALUES('fixture-learner','sample-planning','teacher','read',false,'2099-01-01');
    INSERT INTO learn_lessons VALUES('sample-planning.lesson-1','sample-planning');
    INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('smoke-session','smoke-class','sample-planning','smoke-offline','sample-planning.lesson-1',true);
  `);
  const bytes = await readFile("content/fixtures/publishing/input.txt");
  const fileSha = createHash("sha256").update(bytes).digest("hex");
  await stored.query(
    "INSERT INTO learn_storage_objects VALUES('learn/local/smoke-input','course','sample-planning',$1,$2,'ready')",
    [fileSha, bytes.length],
  );
  await stored.query(
    "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('smoke-input','sample-planning','learn/local/smoke-input',$1,'text/plain','learner')",
    [fileSha],
  );
  await stored.close();
  server = start();
  for (let i = 0; i < 80; i++) {
    try {
      if ((await call("/api/health")).status === 200) break;
    } catch {}
    await pause(100);
  }
  const thirdForm = await call("/auth/fixture-login"),
    thirdHtml = await thirdForm.text();
  const thirdCsrf = thirdHtml.match(/name="csrfToken" value="([^"]+)"/)[1];
  const thirdLogin = await call("/auth/fixture-login", {
    method: "POST",
    headers: {
      origin,
      cookie: thirdForm.headers.getSetCookie()[0].split(";")[0],
    },
    body: new URLSearchParams({
      csrfToken: thirdCsrf,
      returnTo: "/manage/courses",
    }),
  });
  assert.equal(thirdLogin.status, 303);
  const cookie3 = thirdLogin.headers.getSetCookie()[0].split(";")[0];
  const manage3 = await (
    await call("/api/manage/courses", { headers: { cookie: cookie3 } })
  ).json();
  const draft3 = await (
    await call("/api/manage/courses/sample-planning", {
      headers: { cookie: cookie3 },
    })
  ).json();
  const publicationUrl = "/api/manage/courses/sample-planning/publication";
  const pubCall = async (data) =>
    call(publicationUrl, {
      method: "POST",
      headers: {
        origin,
        cookie: cookie3,
        "content-type": "application/json",
        "x-csrf-token": manage3.data.csrfToken,
      },
      body: JSON.stringify(data),
    });
  const preparedResponse = await pubCall({
    action: "prepare",
    expectedDraftDigest: draft3.data.draftDigest,
    expectedCurrentDigest: "unpublished",
    plan: {
      target: "trial",
      releaseScope: "L1-offline-teaching",
      offeringIds: ["smoke-offline"],
      trialUsers: [
        { userId: "fixture-learner", surface: "learner" },
        { userId: "fixture-learner", surface: "teacher" },
      ],
      trialUntil: "2098-01-01T00:00:00Z",
      artifacts: [
        {
          assetId: "smoke-input",
          nodeId: "sample-planning.chapter-1",
          audience: "learner",
          purpose: "download",
          offeringId: "smoke-offline",
          release: "lesson",
          required: true,
        },
      ],
    },
  });
  assert.equal(preparedResponse.status, 200);
  const prepared = (await preparedResponse.json()).data;
  const fixedUrl =
    publicationUrl +
    "?" +
    new URLSearchParams({
      candidateId: prepared.candidateId,
      candidateDigest: prepared.candidateDigest,
      view: "management",
    });
  assert.equal(
    (await call(fixedUrl, { headers: { cookie: cookie3 } })).status,
    200,
  );
  for (const kind of ["content", "safety"])
    assert.equal(
      (
        await pubCall({
          action: "review",
          ...prepared,
          kind,
          approved: true,
          evidence: "LOCAL_HTTP_SYNTHETIC_REVIEW",
        })
      ).status,
      200,
    );
  let pubContext = await (
    await call(publicationUrl, { headers: { cookie: cookie3 } })
  ).json();
  const candidate = pubContext.data.candidates[0],
    target = candidate.targets[0];
  assert.equal(target.fileSha256, fileSha);
  assert.equal(
    (
      await pubCall({
        action: "artifact-review",
        ...prepared,
        targetId: target.id,
        fingerprint: target.fingerprint,
        approved: true,
        evidence: "LOCAL_FIXED_BYTES:" + fileSha,
      })
    ).status,
    200,
  );
  pubContext = await (
    await call(publicationUrl, { headers: { cookie: cookie3 } })
  ).json();
  const publishRequest = {
    action: "publish",
    ...prepared,
    publishNonce: candidate.publishNonce,
    expectedDraftDigest: candidate.draftDigest,
    expectedCurrentDigest: candidate.baseDigest,
    expectedReviewRevision: pubContext.data.candidates[0].reviewRevision,
  };
  assert.equal((await pubCall(publishRequest)).status, 200);
  assert.equal((await pubCall(publishRequest)).status, 409);
  const learnerUrl =
    "/api/learner/courses/sample-planning?" +
    new URLSearchParams({
      context: JSON.stringify({
        kind: "cohort",
        enrollmentId: "smoke-e",
        classId: "smoke-class",
        teachingSessionId: "smoke-session",
      }),
    });
  const currentResponse = await call(learnerUrl, {
    headers: { cookie: cookie3 },
  });
  assert.equal(currentResponse.status, 200);
  const currentBody = await currentResponse.text();
  assert.match(currentBody, /独立编写的学员正文/);
  assert.doesNotMatch(
    currentBody,
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|objectKey|private\//,
  );
  assert.equal((await call(fixedUrl)).status, 401);
  const readerSearch = new URL(learnerUrl, "http://127.0.0.1").search;
  const studentPage = await call(
    "/learn/courses/sample-planning" + readerSearch,
    { headers: { cookie: cookie3 }, redirect: "follow" },
  );
  assert.equal(studentPage.status, 200);
  assert.equal(studentPage.headers.get("cache-control"), "private, no-store");
  const studentHtml = await studentPage.text();
  assert.match(studentHtml, /学员当前内容/);
  assert.doesNotMatch(
    studentHtml,
    /TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL|STAGED_ANSWER_SENTINEL/,
  );
  const teacherPage = await call("/teach/courses/sample-planning", {
    headers: { cookie: cookie3 },
    redirect: "follow",
  });
  assert.equal(teacherPage.status, 200);
  assert.match(await teacherPage.text(), /TEACHER_ONLY_SENTINEL/);
  const beforeArrange = await (
    await call("/api/manage/courses/sample-planning", {
      headers: { cookie: cookie3 },
    })
  ).json();
  const arrangeUrl = "/api/manage/courses/sample-planning/arrangement";
  const arrange = await call(arrangeUrl, {
    method: "POST",
    headers: {
      origin,
      cookie: cookie3,
      "content-type": "application/json",
      "x-csrf-token": manage3.data.csrfToken,
    },
    body: JSON.stringify({
      expectedDigest: beforeArrange.data.draftDigest,
      operation: {
        action: "rename",
        nodeId: "sample-planning.chapter-1",
        code: "S01",
        title: "HTTP编排更新标题",
      },
    }),
  });
  assert.equal(arrange.status, 200);
  const arranged = (await arrange.json()).data;
  assert.doesNotMatch(
    await (await call(learnerUrl, { headers: { cookie: cookie3 } })).text(),
    /HTTP编排更新标题/,
  );
  const prepared2Response = await pubCall({
    action: "prepare",
    expectedDraftDigest: arranged.draftDigest,
    expectedCurrentDigest: candidate.candidateDigest,
    plan: candidate.plan,
  });
  assert.equal(prepared2Response.status, 200);
  const prepared2 = (await prepared2Response.json()).data;
  assert.equal(
    (
      await call(
        publicationUrl +
          "?" +
          new URLSearchParams({ ...prepared2, view: "management" }),
        { headers: { cookie: cookie3 } },
      )
    ).status,
    200,
  );
  for (const kind of ["content", "safety"])
    assert.equal(
      (
        await pubCall({
          action: "review",
          ...prepared2,
          kind,
          approved: true,
          evidence: "LOCAL_HTTP_ARRANGEMENT_REVIEW",
        })
      ).status,
      200,
    );
  const context2 = await (
    await call(publicationUrl, { headers: { cookie: cookie3 } })
  ).json();
  const candidate2 = context2.data.candidates.find(
    (c) => c.id === prepared2.candidateId,
  );
  assert.equal(candidate2.targets[0].approvalNonce, target.approvalNonce);
  assert.equal(
    (
      await pubCall({
        action: "publish",
        ...prepared2,
        publishNonce: candidate2.publishNonce,
        expectedDraftDigest: candidate2.draftDigest,
        expectedCurrentDigest: candidate2.baseDigest,
        expectedReviewRevision: candidate2.reviewRevision,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await call(learnerUrl, {
        headers: { cookie: cookie3, "If-Match": candidate.candidateDigest },
      })
    ).status,
    409,
  );
  assert.equal(
    (await call(learnerUrl + "&version=old", { headers: { cookie: cookie3 } }))
      .status,
    400,
  );
  assert.equal(
    (
      await call(learnerUrl + "&nodeId=removed", {
        headers: { cookie: cookie3 },
      })
    ).status,
    404,
  );
  const updatedPage = await call(
    "/learn/courses/sample-planning" + readerSearch,
    { headers: { cookie: cookie3 }, redirect: "follow" },
  );
  assert.equal(updatedPage.status, 200);
  assert.match(await updatedPage.text(), /HTTP编排更新标题/);
  await stop();
  const finalStore = new PGlite(directory);
  await finalStore.waitReady;
  assert.equal(
    (
      await finalStore.query(
        "SELECT publish_nonce FROM learn_course_publications",
      )
    ).rows[0].publish_nonce,
    candidate2.publishNonce,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT approval_nonce FROM learn_download_targets WHERE id=$1",
        [target.id],
      )
    ).rows[0].approval_nonce,
    target.approvalNonce,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT * FROM learn_publication_outbox WHERE NOT delivered",
      )
    ).rows.length,
    4,
  );
  await finalStore.close();
  async function scan(dir) {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) await scan(full);
      else if (/\.(js|map)$/.test(item.name)) {
        const text = await readFile(full, "utf8");
        for (const marker of [
          "fixture-only-csrf-secret-not-for-real",
          "createFixtureAuthority",
          "fixture-auth.invalid",
          "LEARN_CSRF_SECRET",
          "node:crypto",
          "@electric-sql/pglite",
          "learn_resolve_access",
          "oidc_role_arn",
          "fixture-secret",
          "__learnFixtureDriver",
          "learn_workspace_summary",
          "learn_import_course",
          "learn_read_course_draft",
          "learn_publish_subject",
          "learn_prepare_publish",
          "learn_resolve_current_access",
          "learn_artifact_versions",
          "TEACHER_ONLY_SENTINEL",
          "INTERNAL_ANSWER_SENTINEL",
          "STAGED_ANSWER_SENTINEL",
        ])
          assert.ok(
            !text.includes(marker),
            "Server authentication code leaked into " + item.name,
          );
      }
    }
  }
  await scan(".output/public");
  console.log(
    JSON.stringify({
      result: "PASS_FIXTURE_HTTP_ONLY",
      checks: [
        "SSR home",
        "anonymous SSR redirect",
        "fixture login with CSRF",
        "authenticated SSR and no-store",
        "same-origin session/workspace",
        "cross-origin logout refusal",
        "central logout and old-cookie replay refusal",
        "unknown route 404",
        "frontchannel relay",
        "persistent SQL workspace after server restart, owner isolation",
        "client bundle excludes auth/SQL/STS and test database code",
        "management SSR, guarded import, conflict 409, fixed DTO and anonymous refusal",
        "HTTP-imported draft persists after SQL reopen without publication",
        "fixed candidate HTTP preview, content/safety and registered-file review",
        "atomic internal-trial publication, same approval nonce and replay 409",
        "authorized learner DTO excludes restricted body; undelivered outbox does not govern access",
        "learner/teacher SSR enforce separate DTOs with no-store",
        "HTTP arrangement CAS stays draft-only then reviewed publish preserves stable IDs and valid approval",
        "current SSR refresh, stale digest 409, history selector 400 and removed link 404",
      ],
      realCloudCalls: 0,
      realAuthOrModel: false,
    }),
  );
} finally {
  await stop();
  await rm(directory, { recursive: true, force: true });
}
