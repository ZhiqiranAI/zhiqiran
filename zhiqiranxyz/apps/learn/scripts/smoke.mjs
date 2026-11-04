import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import {
  readFile,
  readdir,
  mkdtemp,
  rm,
  cp,
  writeFile,
  mkdir,
} from "node:fs/promises";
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
  // Authenticated HTTP reads must reflect persisted SQL, including after restart.
  await stop();
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(directory);
  await pg.waitReady;
  await pg.exec(
    "INSERT INTO public.learn_goals(id,user_id,objective) VALUES('after-restart','fixture-learner','重启恢复的目标');INSERT INTO public.learn_goals(id,user_id,objective) VALUES('unrelated','fixture-other','其他人的目标');INSERT INTO learn_course_creators VALUES('fixture-learner','2099-01-01',false)",
  );
  const { importSourceBundle, createDatabase } =
    await import("../.output/package-worker/sources.mjs");
  const sourceImport = await importSourceBundle(
    createDatabase({ transaction: (work) => pg.transaction(work) }),
    {
      userId: "fixture-learner",
      sessionId: "source-import-fixture",
      displayName: "本地来源导入员",
      expiresAt: "2099-01-01T00:00:00Z",
    },
    null,
    null,
  );
  await rm(".artifacts/source-import", { recursive: true, force: true });
  await mkdir(".artifacts/source-import", { recursive: true });
  await writeFile(
    ".artifacts/source-import/import.json",
    JSON.stringify(sourceImport, null, 2) + "\n",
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
  configuredCourse.lessons[0].blocks.find((b) =>
    b.id.endsWith(".staged"),
  ).stageKey = "practice";
  const readingFixture = JSON.parse(
    (await readFile("content/fixtures/reading-experience.json", "utf8"))
      .replaceAll("sample-inquiry", "sample-planning")
      .replaceAll("publish-input", "smoke-input"),
  );
  configuredCourse.lessons[0].blocks.push(readingFixture.extraBlock);
  configuredCourse.experience = readingFixture.experience;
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
    INSERT INTO learn_people_admins VALUES('fixture-learner','sample-planning','2099-01-01',false);
    INSERT INTO learn_publish_grants SELECT 'fixture-learner','sample-planning',cap,'2099-01-01',false FROM unnest(ARRAY['content_review','safety_review','artifact_review','publish']) cap;
    INSERT INTO learn_offerings VALUES('smoke-offline','sample-planning','offline_cohort');
    INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES('smoke-class','sample-planning','smoke-offline','2099-01-01');
    INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('smoke-class','fixture-learner','2099-01-01');
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES('smoke-e','fixture-learner','sample-planning','smoke-offline','offline_cohort','smoke-class','2099-01-01');
    INSERT INTO learn_trial_test_accounts VALUES('fixture-learner','2099-01-01',false),('fixture-other','2099-01-01',false);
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
  const reviewFixtures = JSON.parse(
    await readFile("content/fixtures/file-review/objects.json", "utf8"),
  );
  for (const [key, item] of Object.entries(reviewFixtures)) {
    const id = item.file.endsWith(".pdf") ? "review-pdf" : "review-docx";
    await stored.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course','sample-planning',$2,$3,'ready')",
      [key, item.sha256, item.size],
    );
    await stored.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,'sample-planning',$2,$3,$4,'learner')",
      [id, key, item.sha256, item.mime],
    );
  }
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
        ...["review-pdf", "review-docx"].map((assetId) => ({
          assetId,
          nodeId: "sample-planning.chapter-1",
          audience: "learner",
          purpose: "download",
          offeringId: "smoke-offline",
          release: "lesson",
          required: false,
        })),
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
    target = candidate.targets.find((t) => t.assetId === "smoke-input");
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
  assert.equal(
    candidate2.targets.find((t) => t.assetId === "smoke-input").approvalNonce,
    target.approvalNonce,
  );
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
  // F04-01 real loopback HTTP: two synthetic SSO identities, no external invitation delivery.
  const peoplePage = await call("/manage/classes", {
    headers: { cookie: cookie3 },
  });
  assert.equal(peoplePage.status, 200);
  assert.equal(peoplePage.headers.get("cache-control"), "private, no-store");
  assert.match(await peoplePage.text(), /班级与课程职责/);
  const peopleState = async () =>
    (
      await (
        await call("/api/manage/classes", { headers: { cookie: cookie3 } })
      ).json()
    ).data;
  async function peopleWrite(command) {
    const state = await peopleState();
    return call("/api/manage/classes", {
      method: "POST",
      headers: {
        origin,
        cookie: cookie3,
        "content-type": "application/json",
        "x-csrf-token": state.csrfToken,
      },
      body: JSON.stringify({
        subjectId: "sample-planning",
        expectedRevision: state.subjects[0].revision,
        ...command,
      }),
    });
  }
  assert.equal(
    (
      await peopleWrite({
        action: "create_class",
        classId: "smoke-class-2",
        offeringId: "smoke-offline",
        title: "第二班",
        accessUntil: "2099-01-01T00:00:00Z",
      })
    ).status,
    200,
  );
  const issue = await peopleWrite({
    action: "invite",
    recipientId: "fixture-other",
    classId: "smoke-class-2",
    accessUntil: "2098-01-01T00:00:00Z",
    inviteUntil: "2090-01-01T00:00:00Z",
  });
  assert.equal(issue.status, 200);
  const issued = (await issue.json()).data;
  assert.ok(issued.invitationPath);
  assert.equal(
    (
      await call("/api" + issued.invitationPath, {
        headers: { cookie: cookie3 },
      })
    ).status,
    403,
  );
  const otherForm = await call("/auth/fixture-login"),
    otherHtml = await otherForm.text();
  const otherLogin = await call("/auth/fixture-login", {
    method: "POST",
    headers: {
      origin,
      cookie: otherForm.headers.getSetCookie()[0].split(";")[0],
    },
    body: new URLSearchParams({
      csrfToken: otherHtml.match(/name="csrfToken" value="([^"]+)"/)[1],
      accountId: "fixture-other",
      returnTo: issued.invitationPath,
    }),
  });
  assert.equal(otherLogin.status, 303);
  const otherCookie = otherLogin.headers.getSetCookie()[0].split(";")[0];
  const inviteSSR = await call(issued.invitationPath, {
    headers: { cookie: otherCookie },
  });
  assert.equal(inviteSSR.status, 200);
  assert.equal(inviteSSR.headers.get("referrer-policy"), "no-referrer");
  assert.match(await inviteSSR.text(), /接受邀请/);
  const preview = (
    await (
      await call("/api" + issued.invitationPath, {
        headers: { cookie: otherCookie },
      })
    ).json()
  ).data;
  const acceptInvite = () =>
    call("/api" + issued.invitationPath, {
      method: "POST",
      headers: {
        origin,
        cookie: otherCookie,
        "x-csrf-token": preview.csrfToken,
      },
    });
  assert.equal((await acceptInvite()).status, 200);
  assert.equal((await acceptInvite()).status, 200);
  const otherClasses = async () =>
    (
      await (
        await call("/api/learner/classes", { headers: { cookie: otherCookie } })
      ).json()
    ).data;
  assert.deepEqual(
    (await otherClasses()).learner.map((c) => c.id),
    ["smoke-class-2"],
  );
  const mySSR = await call("/workspace/classes", {
    headers: { cookie: otherCookie },
  });
  assert.equal(mySSR.status, 200);
  assert.match(await mySSR.text(), /第二班/);
  assert.equal(
    (
      await peopleWrite({
        action: "class_teacher",
        classId: "smoke-class",
        userId: "fixture-learner",
        active: true,
        accessUntil: "2098-01-01T00:00:00Z",
      })
    ).status,
    200,
  );
  const teacherClasses = (
    await (
      await call("/api/teacher/classes", { headers: { cookie: cookie3 } })
    ).json()
  ).data;
  assert.deepEqual(
    teacherClasses.teacher.map((c) => c.id),
    ["smoke-class"],
  );
  const teacherClassSSR = await call("/workspace/teaching", {
    headers: { cookie: cookie3 },
  });
  assert.equal(teacherClassSSR.status, 200);
  assert.match(await teacherClassSSR.text(), /获授权授课班级/);
  assert.equal(
    (
      await peopleWrite({
        action: "member",
        classId: "smoke-class-2",
        userId: "fixture-other",
        active: false,
        accessUntil: "2098-01-01T00:00:00Z",
      })
    ).status,
    200,
  );
  assert.equal((await acceptInvite()).status, 200); // acknowledged receipt never re-grants.
  assert.deepEqual((await otherClasses()).learner, []);
  assert.equal(
    (await call("/api/manage/classes", { headers: { cookie: otherCookie } }))
      .status,
    403,
  );
  assert.equal((await call("/api/manage/classes")).status, 401);
  assert.ok(
    !JSON.stringify(await peopleState()).includes(
      issued.invitationPath.split("/").at(-1),
    ),
  );
  // F04-02 concrete classroom operations; complete teaching rehearsal/offline supplement is F04-03/P.
  const classroomUrl = "/api/teacher/classes/smoke-class/classroom";
  const classroomState = async () =>
    (await (await call(classroomUrl, { headers: { cookie: cookie3 } })).json())
      .data;
  async function classroomWrite(command, override) {
    const c = await classroomState();
    return call(classroomUrl, {
      method: "POST",
      headers: {
        origin,
        cookie: cookie3,
        "content-type": "application/json",
        "x-csrf-token": c.csrfToken,
      },
      body: JSON.stringify(
        override ?? {
          requestId: crypto.randomUUID(),
          expectedRevision: c.revision,
          expectedPolicy: c.policyFingerprint,
          ...command,
        },
      ),
    });
  }
  const classroomSSR = await call("/teach/classes/smoke-class", {
    headers: { cookie: cookie3 },
  });
  assert.equal(classroomSSR.status, 200);
  assert.match(await classroomSSR.text(), /确认开放当前初始清单/);
  assert.equal((await call(classroomUrl)).status, 401);
  assert.equal(
    (
      await call("/api/teacher/classes/smoke-class-2/classroom", {
        headers: { cookie: cookie3 },
      })
    ).status,
    403,
  );
  const madeResponse = await classroomWrite({
    action: "create_session",
    lessonId: "sample-planning.lesson-1",
    title: "D02 当前实训",
    scheduledAt: "2090-01-01T09:00:00Z",
  });
  assert.equal(madeResponse.status, 200);
  const teaching = (await madeResponse.json()).data;
  const sessionUrl =
    "/api/learner/classes/smoke-class/sessions/" +
    teaching.sessionId +
    "?enrollmentId=smoke-e";
  assert.equal(
    (await call(sessionUrl, { headers: { cookie: cookie3 } })).status,
    403,
  );
  assert.equal(
    (
      await classroomWrite({
        action: "open_initial",
        sessionId: teaching.sessionId,
      })
    ).status,
    200,
  );
  let allowed = (
    await (await call(sessionUrl, { headers: { cookie: cookie3 } })).json()
  ).data;
  assert.ok(
    allowed.materials.some(
      (m) => m.kind === "object" && m.purpose === "download",
    ),
  );
  assert.ok(!JSON.stringify(allowed).includes("STAGED_ANSWER_SENTINEL"));
  const c = await classroomState(),
    releaseRequest = {
      requestId: crypto.randomUUID(),
      expectedRevision: c.revision,
      expectedPolicy: c.policyFingerprint,
      action: "release_stage",
      sessionId: teaching.sessionId,
      stageKey: "practice",
    };
  assert.equal((await classroomWrite({}, releaseRequest)).status, 200);
  assert.equal((await classroomWrite({}, releaseRequest)).status, 200);
  allowed = (
    await (await call(sessionUrl, { headers: { cookie: cookie3 } })).json()
  ).data;
  assert.ok(JSON.stringify(allowed).includes("STAGED_ANSWER_SENTINEL"));
  assert.ok(
    !/TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL|objectKey|learn\/local/.test(
      JSON.stringify(allowed),
    ),
  );
  const materialsSSR = await call(
    "/learn/classes/smoke-class/sessions/" +
      teaching.sessionId +
      "?enrollmentId=smoke-e",
    { headers: { cookie: cookie3 } },
  );
  assert.equal(materialsSSR.status, 200);
  assert.equal(materialsSSR.headers.get("cache-control"), "private, no-store");
  assert.match(await materialsSSR.text(), /STAGED_ANSWER_SENTINEL/);
  assert.equal(
    (
      await classroomWrite({
        action: "revoke_stage",
        sessionId: teaching.sessionId,
        stageKey: "practice",
      })
    ).status,
    200,
  );
  assert.equal((await classroomWrite({}, releaseRequest)).status, 200);
  allowed = (
    await (await call(sessionUrl, { headers: { cookie: cookie3 } })).json()
  ).data;
  assert.ok(!JSON.stringify(allowed).includes("STAGED_ANSWER_SENTINEL"));
  assert.equal(
    (
      await classroomWrite(
        {},
        { ...releaseRequest, requestId: crypto.randomUUID() },
      )
    ).status,
    409,
  );
  // F04-03 full controlled flow: actual class/member commands and reviewed trial audience.
  assert.equal(
    (
      await peopleWrite({
        action: "member",
        classId: "smoke-class-2",
        userId: "fixture-other",
        active: true,
        accessUntil: "2098-01-01T00:00:00Z",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await peopleWrite({
        action: "class_teacher",
        classId: "smoke-class-2",
        userId: "fixture-learner",
        active: true,
        accessUntil: "2098-01-01T00:00:00Z",
      })
    ).status,
    200,
  );
  const trialPlan = structuredClone(candidate2.plan);
  trialPlan.trialUsers.push({ userId: "fixture-other", surface: "learner" });
  const prepare3 = await pubCall({
    action: "prepare",
    expectedDraftDigest: candidate2.draftDigest,
    expectedCurrentDigest: candidate2.candidateDigest,
    plan: trialPlan,
  });
  assert.equal(prepare3.status, 200);
  const prepared3 = (await prepare3.json()).data;
  assert.equal(
    (
      await call(
        publicationUrl +
          "?candidateId=" +
          prepared3.candidateId +
          "&candidateDigest=" +
          prepared3.candidateDigest +
          "&view=management",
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
          ...prepared3,
          kind,
          approved: true,
          evidence: "F0403_CONTROLLED_TWO_IDENTITIES",
        })
      ).status,
      200,
    );
  const ctx3 = (
    await (await call(publicationUrl, { headers: { cookie: cookie3 } })).json()
  ).data;
  const candidate3 = ctx3.candidates.find(
    (x) => x.id === prepared3.candidateId,
  );
  assert.equal(
    (
      await pubCall({
        action: "publish",
        ...prepared3,
        publishNonce: candidate3.publishNonce,
        expectedDraftDigest: candidate3.draftDigest,
        expectedCurrentDigest: candidate3.baseDigest,
        expectedReviewRevision: candidate3.reviewRevision,
      })
    ).status,
    200,
  );
  async function flowContext(cls) {
    return (
      await (
        await call("/api/teacher/classes/" + cls + "/classroom", {
          headers: { cookie: cookie3 },
        })
      ).json()
    ).data;
  }
  async function flowWrite(cls, extra, override) {
    const c = await flowContext(cls);
    return call("/api/teacher/classes/" + cls + "/classroom", {
      method: "POST",
      headers: {
        origin,
        cookie: cookie3,
        "content-type": "application/json",
        "x-csrf-token": c.csrfToken,
      },
      body: JSON.stringify(
        override ?? {
          requestId: crypto.randomUUID(),
          expectedRevision: c.revision,
          expectedPolicy: c.policyFingerprint,
          ...extra,
        },
      ),
    });
  }
  const makeFlow = async (cls, title) => {
    const r = await flowWrite(cls, {
      action: "create_session",
      lessonId: "sample-planning.lesson-1",
      title,
      scheduledAt: "2090-01-01T09:00:00Z",
    });
    assert.equal(r.status, 200);
    return (await r.json()).data.sessionId;
  };
  const flowA = await makeFlow("smoke-class", "D02 第一次"),
    flowB = await makeFlow("smoke-class-2", "D02 第二班"),
    flowNext = await makeFlow("smoke-class", "D02 重做新实例");
  const bClasses = (
    await (
      await call("/api/learner/classes", { headers: { cookie: otherCookie } })
    ).json()
  ).data;
  const bEnrollment = bClasses.learner.find(
    (x) => x.id === "smoke-class-2",
  ).enrollmentId;
  const flowUrl = (cls, id, enrollment) =>
    "/api/learner/classes/" +
    cls +
    "/sessions/" +
    id +
    "?enrollmentId=" +
    enrollment;
  const flowAUrl = flowUrl("smoke-class", flowA, "smoke-e"),
    flowBUrl = flowUrl("smoke-class-2", flowB, bEnrollment),
    flowNextUrl = flowUrl("smoke-class", flowNext, "smoke-e");
  const bBefore = await flowContext("smoke-class-2"),
    stageIds = bBefore.bindings
      .filter((x) => x.stageKey === "practice")
      .map((x) => x.id);
  assert.ok(stageIds.length > 0);
  const offline = {
    action: "record_offline",
    sessionId: flowB,
    bindingIds: stageIds,
    occurredAt: "2026-10-01T01:30:00Z",
    note: "OFFLINE_FACT_SENTINEL 仅事实，不恢复许可",
    attested: true,
  };
  assert.equal((await flowWrite("smoke-class-2", offline)).status, 200);
  assert.equal(
    (await flowContext("smoke-class-2")).policyFingerprint,
    bBefore.policyFingerprint,
  );
  assert.equal(
    (await call(flowBUrl, { headers: { cookie: otherCookie } })).status,
    403,
  );
  for (const [cls, id] of [
    ["smoke-class", flowA],
    ["smoke-class-2", flowB],
    ["smoke-class", flowNext],
  ])
    assert.equal(
      (await flowWrite(cls, { action: "open_initial", sessionId: id })).status,
      200,
    );
  const readFlow = async (url, cookie) => {
    const r = await call(url, { headers: { cookie } });
    assert.equal(r.status, 200);
    return (await r.json()).data;
  };
  const releaseCtx = await flowContext("smoke-class"),
    flowRelease = {
      requestId: crypto.randomUUID(),
      expectedRevision: releaseCtx.revision,
      expectedPolicy: releaseCtx.policyFingerprint,
      action: "release_stage",
      sessionId: flowA,
      stageKey: "practice",
    };
  assert.equal((await flowWrite("smoke-class", {}, flowRelease)).status, 200);
  assert.equal((await flowWrite("smoke-class", {}, flowRelease)).status, 200);
  assert.match(
    JSON.stringify(await readFlow(flowAUrl, cookie3)),
    /STAGED_ANSWER_SENTINEL/,
  );
  assert.doesNotMatch(
    JSON.stringify(await readFlow(flowBUrl, otherCookie)),
    /STAGED_ANSWER_SENTINEL|OFFLINE_FACT_SENTINEL/,
  );
  assert.doesNotMatch(
    JSON.stringify(await readFlow(flowNextUrl, cookie3)),
    /STAGED_ANSWER_SENTINEL/,
  );
  assert.equal(
    (await call(flowAUrl, { headers: { cookie: otherCookie } })).status,
    403,
  );
  assert.equal(
    (await call(flowBUrl, { headers: { cookie: cookie3 } })).status,
    403,
  );
  assert.equal(
    (
      await flowWrite("smoke-class-2", {
        action: "release_stage",
        sessionId: flowB,
        stageKey: "practice",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await flowWrite("smoke-class", {
        action: "revoke_stage",
        sessionId: flowA,
        stageKey: "practice",
      })
    ).status,
    200,
  );
  assert.equal((await flowWrite("smoke-class", {}, flowRelease)).status, 200);
  assert.doesNotMatch(
    JSON.stringify(await readFlow(flowAUrl, cookie3)),
    /STAGED_ANSWER_SENTINEL/,
  );
  assert.match(
    JSON.stringify(await readFlow(flowBUrl, otherCookie)),
    /STAGED_ANSWER_SENTINEL/,
  );
  const noteCtx = await flowContext("smoke-class"),
    noteRequest = {
      ...offline,
      sessionId: flowA,
      requestId: crypto.randomUUID(),
      expectedRevision: noteCtx.revision,
      expectedPolicy: noteCtx.policyFingerprint,
    };
  assert.equal((await flowWrite("smoke-class", {}, noteRequest)).status, 200);
  assert.equal((await flowWrite("smoke-class", {}, noteRequest)).status, 200);
  assert.doesNotMatch(
    JSON.stringify(await readFlow(flowAUrl, cookie3)),
    /STAGED_ANSWER_SENTINEL/,
  );
  const teacherFacts = await call("/teach/classes/smoke-class", {
    headers: { cookie: cookie3 },
  });
  assert.equal(teacherFacts.status, 200);
  assert.match(await teacherFacts.text(), /OFFLINE_FACT_SENTINEL/);
  const learnerFlowSSR = await call(
    "/learn/classes/smoke-class-2/sessions/" +
      flowB +
      "?enrollmentId=" +
      bEnrollment,
    { headers: { cookie: otherCookie } },
  );
  assert.equal(learnerFlowSSR.status, 200);
  assert.doesNotMatch(
    await learnerFlowSSR.text(),
    /OFFLINE_FACT_SENTINEL|TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL/,
  );
  assert.equal(
    (
      await peopleWrite({
        action: "member",
        classId: "smoke-class-2",
        userId: "fixture-other",
        active: false,
        accessUntil: "2098-01-01T00:00:00Z",
      })
    ).status,
    200,
  );
  assert.equal(
    (await call(flowBUrl, { headers: { cookie: otherCookie } })).status,
    403,
  );
  // F05-01 actual current PDF/DOCX raster review: no raw-original HTTP endpoint.
  const reviewsUrl = "/api/manage/courses/sample-planning/file-reviews";
  const reviewsState = async () =>
    (await (await call(reviewsUrl, { headers: { cookie: cookie3 } })).json())
      .data;
  const reviewSSR = await call("/manage/courses/sample-planning/file-reviews", {
    headers: { cookie: cookie3 },
  });
  assert.equal(reviewSSR.status, 200);
  assert.equal(reviewSSR.headers.get("cache-control"), "private, no-store");
  assert.match(await reviewSSR.text(), /当前文件审批/);
  assert.equal((await call(reviewsUrl)).status, 401);
  const reviewWrite = async (body) => {
    const state = await reviewsState();
    return call(reviewsUrl, {
      method: "POST",
      headers: {
        origin,
        cookie: cookie3,
        "content-type": "application/json",
        "x-csrf-token": state.csrfToken,
      },
      body: JSON.stringify(body),
    });
  };
  const beforeReview = await readFlow(flowAUrl, cookie3);
  assert.ok(
    !beforeReview.materials.some((m) =>
      ["review-pdf", "review-docx"].includes(m.targetId),
    ),
  );
  const fileReviewResults = [];
  for (const assetId of ["review-pdf", "review-docx"]) {
    const state = await reviewsState(),
      binding = state.bindings.find(
        (b) => b.assetId === assetId && b.audience === "learner",
      );
    assert.ok(binding.canReview);
    const preparedReview = await reviewWrite({
      action: "prepare",
      requestId: crypto.randomUUID(),
      bindingId: binding.id,
      expectedFingerprint: binding.fingerprint,
      deliveryMethod: "original_file",
    });
    assert.equal(preparedReview.status, 200);
    const r = (await preparedReview.json()).data;
    assert.equal(r.pageCount, 2);
    const approve = {
      action: "approve",
      requestId: crypto.randomUUID(),
      reviewId: r.reviewId,
      fingerprint: r.fingerprint,
      previewDigest: r.previewDigest,
      approvalNonce: r.approvalNonce,
      attested: true,
      note: "LOCAL_HTTP_CURRENT_FILE_REVIEW",
    };
    assert.equal((await reviewWrite(approve)).status, 409);
    for (let page = 1; page <= r.pageCount; page++) {
      const imageUrl =
        reviewsUrl + "/" + r.reviewId + "/pages/" + page + "?raw=true";
      assert.equal(
        (await call(imageUrl, { headers: { cookie: otherCookie } })).status,
        403,
      );
      const image = await call(imageUrl, {
        headers: { cookie: cookie3, accept: "application/pdf" },
      });
      assert.equal(image.status, 200);
      assert.equal(image.headers.get("content-type"), "image/png");
      assert.equal(image.headers.get("cache-control"), "private, no-store");
      assert.equal(
        Buffer.from(await image.arrayBuffer())
          .subarray(0, 8)
          .toString("hex"),
        "89504e470d0a1a0a",
      );
    }
    approve.requestId = crypto.randomUUID();
    assert.equal((await reviewWrite(approve)).status, 200);
    assert.ok(
      (await readFlow(flowAUrl, cookie3)).materials.some(
        (m) => m.targetId === assetId,
      ),
    );
    fileReviewResults.push({ r, approve });
    assert.equal(
      (
        await call(reviewsUrl + "/" + r.reviewId + "/original", {
          headers: { cookie: cookie3 },
        })
      ).status,
      404,
    );
  }
  const firstFile = fileReviewResults[0];
  assert.equal(
    (
      await reviewWrite({
        ...firstFile.approve,
        action: "revoke",
        requestId: crypto.randomUUID(),
        note: "LOCAL_HTTP_REVOKE",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await call(reviewsUrl + "/" + firstFile.r.reviewId + "/pages/1", {
        headers: { cookie: cookie3 },
      })
    ).status,
    403,
  );
  assert.equal((await reviewWrite(firstFile.approve)).status, 200);
  assert.ok(
    !(await readFlow(flowAUrl, cookie3)).materials.some(
      (m) => m.targetId === "review-pdf",
    ),
  );
  assert.ok(
    !/objectKey|learn\/local\/review/.test(
      JSON.stringify(await reviewsState()),
    ),
  );
  const available = await readFlow(flowAUrl, cookie3);
  const docxMaterial = available.materials.find(
    (m) => m.targetId === "review-docx",
  );
  assert.ok(docxMaterial);
  const downloadContext = {
    kind: "cohort",
    enrollmentId: "smoke-e",
    classId: "smoke-class",
    teachingSessionId: flowA,
  };
  const fileUrl =
    "/api/learner/assets/review-docx/download?bindingId=" +
    encodeURIComponent(docxMaterial.bindingId) +
    "&context=" +
    encodeURIComponent(JSON.stringify(downloadContext));
  assert.equal((await call(fileUrl, { method: "HEAD" })).status, 401);
  const head = await call(fileUrl, {
    method: "HEAD",
    headers: { cookie: cookie3 },
  });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("cache-control"), "private, no-store");
  const original = await readFile("content/fixtures/file-review/source.docx");
  assert.equal(Number(head.headers.get("content-length")), original.length);
  const ranged = await call(fileUrl, {
    headers: { cookie: cookie3, Range: "bytes=0-7" },
  });
  assert.equal(ranged.status, 206);
  assert.deepEqual(
    Buffer.from(await ranged.arrayBuffer()),
    original.subarray(0, 8),
  );
  assert.equal(
    (
      await call(fileUrl, {
        headers: { cookie: cookie3, Range: "bytes=0-1,4-5" },
      })
    ).status,
    416,
  );
  assert.equal(
    (
      await call(fileUrl.replace("/learner/", "/teacher/"), {
        headers: { cookie: cookie3 },
      })
    ).status,
    403,
  );
  const downloadCsrf = (await reviewsState()).csrfToken;
  const packageBody = {
    requestId: crypto.randomUUID(),
    inputs: [{ assetId: "review-docx", bindingId: docxMaterial.bindingId }],
    context: downloadContext,
    delegateSeconds: 600,
  };
  const packageHeaders = {
    cookie: cookie3,
    origin,
    "content-type": "application/json",
    "x-csrf-token": downloadCsrf,
  };
  assert.equal(
    (
      await call("/api/learner/packages", {
        method: "POST",
        headers: { cookie: cookie3 },
        body: JSON.stringify(packageBody),
      })
    ).status,
    403,
  );
  const queued = await call("/api/learner/packages", {
    method: "POST",
    headers: packageHeaders,
    body: JSON.stringify(packageBody),
  });
  assert.equal(queued.status, 202);
  const packageJob = (await queued.json()).data;
  const packageUrl = "/api/learner/packages/" + packageJob.id;
  let packageStatus;
  for (let i = 0; i < 100; i++) {
    const r = await call(packageUrl, { headers: { cookie: cookie3 } });
    assert.equal(r.status, 200);
    packageStatus = (await r.json()).data;
    if (["failed", "canceled", "succeeded"].includes(packageStatus.state))
      break;
    await pause(50);
  }
  assert.equal(packageStatus.state, "succeeded");
  assert.equal(packageStatus.canDownload, true);
  assert.ok(!/objectKey|learn\/packages/.test(JSON.stringify(packageStatus)));
  assert.equal(
    (await call(packageUrl, { headers: { cookie: otherCookie } })).status,
    403,
  );
  const zipResponse = await call(packageUrl + "/download", {
    headers: { cookie: cookie3 },
  });
  assert.equal(zipResponse.status, 200);
  const zipBytes = Buffer.from(await zipResponse.arrayBuffer());
  assert.equal(zipBytes.readUInt32LE(0), 0x04034b50);
  assert.ok(zipBytes.includes(original));
  assert.ok(zipBytes.includes(Buffer.from("manifest.json")));
  assert.equal(
    (
      await call(packageUrl + "/download", {
        method: "HEAD",
        headers: { cookie: cookie3 },
      })
    ).status,
    200,
  );
  // Persist both SQL and private package bytes across a real server stop/restart.
  await stop();
  server = start();
  for (let i = 0; i < 100; i++) {
    try {
      if ((await call("/api/health")).status === 200) break;
    } catch {}
    await pause(50);
  }
  const restartForm = await call("/auth/fixture-login"),
    restartHtml = await restartForm.text();
  const restartLogin = await call("/auth/fixture-login", {
    method: "POST",
    headers: {
      origin,
      cookie: restartForm.headers.getSetCookie()[0].split(";")[0],
    },
    body: new URLSearchParams({
      csrfToken: restartHtml.match(/name="csrfToken" value="([^"]+)"/)[1],
      returnTo: "/workspace",
    }),
  });
  assert.equal(restartLogin.status, 303);
  const freshCookie = restartLogin.headers.getSetCookie()[0].split(";")[0];
  const persisted = await call(packageUrl + "/download", {
    headers: { cookie: freshCookie, Range: "bytes=0-3" },
  });
  assert.equal(persisted.status, 206);
  assert.equal(
    Buffer.from(await persisted.arrayBuffer()).toString("hex"),
    "504b0304",
  );
  const newSession = await call("/api/auth/session", {
    headers: { cookie: freshCookie },
  });
  const freshCsrf = (await newSession.json()).data.csrfToken;
  assert.equal(
    (
      await call(packageUrl, {
        method: "DELETE",
        headers: { cookie: freshCookie, origin, "x-csrf-token": freshCsrf },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await call(packageUrl + "/download", {
        method: "HEAD",
        headers: { cookie: freshCookie },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await call(packageUrl + "/download", {
        headers: { cookie: freshCookie, Range: "bytes=0-3" },
      })
    ).status,
    403,
  );
  // F05-03: reapproval must never revive an older nonce, page or package.
  const reviewAfterRestart = async () =>
    (
      await (
        await call(reviewsUrl, { headers: { cookie: freshCookie } })
      ).json()
    ).data;
  const reviewAfterWrite = (body) =>
    call(reviewsUrl, {
      method: "POST",
      headers: {
        cookie: freshCookie,
        origin,
        "x-csrf-token": freshCsrf,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const docxOld = fileReviewResults[1];
  assert.equal(
    (
      await reviewAfterWrite({
        ...docxOld.approve,
        requestId: crypto.randomUUID(),
        action: "revoke",
        note: "F0503_REVOKE_CURRENT",
      })
    ).status,
    200,
  );
  for (const method of ["HEAD", "GET"])
    assert.equal(
      (
        await call(fileUrl, {
          method,
          headers: { cookie: freshCookie, Range: "bytes=0-3" },
        })
      ).status,
      403,
    );
  assert.equal((await reviewAfterWrite(docxOld.approve)).status, 200);
  assert.equal(
    (await call(fileUrl, { method: "HEAD", headers: { cookie: freshCookie } }))
      .status,
    403,
  );
  assert.equal(
    (
      await call(reviewsUrl + "/" + docxOld.r.reviewId + "/pages/1", {
        headers: { cookie: freshCookie },
      })
    ).status,
    403,
  );
  async function freshPrepare() {
    const state = await reviewAfterRestart();
    const b = state.bindings.find((x) => x.id === docxMaterial.bindingId);
    const r = await reviewAfterWrite({
      action: "prepare",
      requestId: crypto.randomUUID(),
      bindingId: b.id,
      expectedFingerprint: b.fingerprint,
      deliveryMethod: "original_file",
    });
    assert.equal(r.status, 200);
    const prepared = (await r.json()).data;
    for (let page = 1; page <= prepared.pageCount; page++) {
      const png = await call(
        reviewsUrl + "/" + prepared.reviewId + "/pages/" + page,
        { headers: { cookie: freshCookie } },
      );
      assert.equal(png.status, 200);
      assert.equal(png.headers.get("content-type"), "image/png");
    }
    return prepared;
  }
  const rejected = await freshPrepare();
  const actionFor = (r, action) => ({
    action,
    requestId: crypto.randomUUID(),
    reviewId: r.reviewId,
    fingerprint: r.fingerprint,
    previewDigest: r.previewDigest,
    approvalNonce: r.approvalNonce,
    attested: true,
    note: "F0503_CHECKED_CURRENT_ALL_PAGES",
  });
  assert.equal(
    (await reviewAfterWrite(actionFor(rejected, "reject"))).status,
    200,
  );
  assert.equal(
    (await reviewAfterWrite(actionFor(rejected, "approve"))).status,
    409,
  );
  assert.equal(
    (await call(fileUrl, { method: "HEAD", headers: { cookie: freshCookie } }))
      .status,
    403,
  );
  const reapproved = await freshPrepare();
  assert.notEqual(reapproved.approvalNonce, docxOld.r.approvalNonce);
  assert.equal(
    (
      await reviewAfterWrite({
        ...actionFor(reapproved, "approve"),
        approvalNonce: docxOld.r.approvalNonce,
      })
    ).status,
    409,
  );
  assert.equal(
    (await reviewAfterWrite(actionFor(reapproved, "approve"))).status,
    200,
  );
  const currentBytes = await call(fileUrl, {
    headers: { cookie: freshCookie, Range: "bytes=0-3" },
  });
  assert.equal(currentBytes.status, 206);
  assert.deepEqual(
    Buffer.from(await currentBytes.arrayBuffer()),
    original.subarray(0, 4),
  );
  assert.equal(
    (await call(packageUrl + "/download", { headers: { cookie: freshCookie } }))
      .status,
    403,
  );
  const renewed = await call("/api/learner/packages", {
    method: "POST",
    headers: {
      ...packageHeaders,
      cookie: freshCookie,
      "x-csrf-token": freshCsrf,
    },
    body: JSON.stringify({ ...packageBody, requestId: crypto.randomUUID() }),
  });
  assert.equal(renewed.status, 202);
  const renewedJob = (await renewed.json()).data;
  for (let i = 0; i < 100; i++) {
    const state = (
      await (
        await call("/api/learner/packages/" + renewedJob.id, {
          headers: { cookie: freshCookie },
        })
      ).json()
    ).data;
    if (state.state === "succeeded") break;
    assert.ok(!["failed", "canceled"].includes(state.state));
    await pause(50);
  }
  const renewedDownload = await call(
    "/api/learner/packages/" + renewedJob.id + "/download",
    { headers: { cookie: freshCookie } },
  );
  assert.equal(renewedDownload.status, 200);
  const renewedZip = Buffer.from(await renewedDownload.arrayBuffer());
  assert.ok(renewedZip.includes(original));
  await mkdir(".artifacts/file-lifecycle", { recursive: true });
  await writeFile(".artifacts/file-lifecycle/reapproved-http.zip", renewedZip);
  const opened = spawnSync(
    "/usr/bin/python3",
    [
      "-c",
      "import zipfile,json,hashlib,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;m=json.loads(z.read('manifest.json'));f=m['files'][0];assert hashlib.sha256(z.read(f['name'])).hexdigest()==f['sha256'];print(json.dumps({'result':'PASS_REAPPROVED_HTTP_ZIP','names':z.namelist()}))",
      ".artifacts/file-lifecycle/reapproved-http.zip",
    ],
    { encoding: "utf8" },
  );
  assert.equal(opened.status, 0);
  await writeFile(
    ".artifacts/file-lifecycle/reapproved-inspection.json",
    opened.stdout,
  );
  // F0601: real local SSR/API and hydrated Chromium; no external service requests.
  const presenterPath = `/teach/classes/smoke-class/sessions/${flowA}/presenter`;
  const projectionPath = `/present/classes/smoke-class/sessions/${flowA}`;
  const projectionApi = `/api/projection/classes/smoke-class/sessions/${flowA}`;
  assert.equal((await call(projectionApi)).status, 401);
  assert.equal(
    (
      await call(projectionApi + "?role=teacher", {
        headers: { cookie: freshCookie },
      })
    ).status,
    400,
  );
  const projectedResponse = await call(projectionApi, {
    headers: { cookie: freshCookie },
  });
  assert.equal(projectedResponse.status, 200);
  assert.equal(
    projectedResponse.headers.get("cache-control"),
    "private, no-store",
  );
  const projected = (await projectedResponse.json()).data;
  assert.equal(projected.slides.length, 2);
  assert.equal(projected.notes, undefined);
  assert.doesNotMatch(
    JSON.stringify(projected),
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|BLOCKED_|notesBlockId|source|objectKey/,
  );
  const privateView = (
    await (
      await call(`/api/presenter/classes/smoke-class/sessions/${flowA}`, {
        headers: { cookie: freshCookie },
      })
    ).json()
  ).data;
  assert.match(JSON.stringify(privateView.notes), /TEACHER_ONLY/);
  const projectedSSR = await call(projectionPath, {
    headers: { cookie: freshCookie },
  });
  assert.equal(projectedSSR.status, 200);
  assert.doesNotMatch(
    await projectedSSR.text(),
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|BLOCKED_PROMPT|notesBlockId/,
  );
  assert.equal(
    (await call(presenterPath, { headers: { cookie: freshCookie } })).status,
    200,
  );
  const readingPath =
    "/learn/courses/sample-planning?" +
    new URLSearchParams({ context: JSON.stringify(downloadContext) });
  const reading = (
    await (
      await call(
        "/api/learner/courses/sample-planning?" +
          new URLSearchParams({ context: JSON.stringify(downloadContext) }),
        { headers: { cookie: freshCookie } },
      )
    ).json()
  ).data;
  assert.equal(reading.experience.practices[0].steps[0].status, "ready");
  assert.doesNotMatch(
    JSON.stringify(reading),
    /TEACHER_ONLY|INTERNAL_ANSWER|BLOCKED_PROMPT|BLOCKED_STEP_ACTION|STAGED_PRACTICE/,
  );
  const { runReadingBrowser } = await import("./reading-browser.mjs");
  await runReadingBrowser({
    origin,
    cookie: freshCookie,
    presenterPath,
    projectionPath,
    readingPath,
    entryPath: `/learn/classes/smoke-class/sessions/${flowA}?enrollmentId=smoke-e`,
    revokeTeacher: async () => {
      const people = (
        await (
          await call("/api/manage/classes", {
            headers: { cookie: freshCookie },
          })
        ).json()
      ).data;
      const subject = people.subjects.find(
        (s) => s.id === "sample-planning" || s.subjectId === "sample-planning",
      );
      const revoked = await call("/api/manage/classes", {
        method: "POST",
        headers: {
          cookie: freshCookie,
          origin,
          "content-type": "application/json",
          "x-csrf-token": freshCsrf,
        },
        body: JSON.stringify({
          action: "class_teacher",
          subjectId: "sample-planning",
          expectedRevision: subject.revision,
          classId: "smoke-class",
          userId: "fixture-learner",
          active: false,
          accessUntil: "2098-01-01T00:00:00Z",
        }),
      });
      assert.equal(revoked.status, 200, await revoked.text());
      assert.equal(
        (await call(projectionApi, { headers: { cookie: freshCookie } }))
          .status,
        403,
      );
    },
  });
  await stop();
  const finalStore = new PGlite(directory);
  await finalStore.waitReady;
  assert.equal(
    (
      await finalStore.query(
        "SELECT publish_nonce FROM learn_course_publications",
      )
    ).rows[0].publish_nonce,
    candidate3.publishNonce,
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
    6,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT active FROM learn_memberships WHERE class_id='smoke-class-2' AND user_id='fixture-other'",
      )
    ).rows[0].active,
    false,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT * FROM learn_enrollments WHERE class_id='smoke-class-2' AND user_id='fixture-other'",
      )
    ).rows.length,
    1,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT * FROM learn_delivery_events WHERE action='release_stage' AND session_id=$1",
        [teaching.sessionId],
      )
    ).rows.length,
    1,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT * FROM learn_delivery_grants WHERE session_id=$1 AND active AND binding_id IN(SELECT id FROM learn_access_bindings WHERE stage_key='practice')",
        [teaching.sessionId],
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (await finalStore.query("SELECT * FROM learn_offline_delivery_notes")).rows
      .length,
    2,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT * FROM learn_delivery_events WHERE session_id=$1 AND action='release_stage'",
        [flowA],
      )
    ).rows.length,
    1,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT * FROM learn_delivery_grants WHERE session_id=$1 AND active AND binding_id=ANY($2::text[])",
        [flowA, stageIds],
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (await finalStore.query("SELECT * FROM learn_file_review_pages")).rows
      .length,
    8,
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT state FROM learn_file_review_requests WHERE id=$1",
        [fileReviewResults[0].r.reviewId],
      )
    ).rows[0].state,
    "revoked",
  );
  assert.equal(
    (
      await finalStore.query(
        "SELECT state FROM learn_file_review_requests WHERE id=$1",
        [fileReviewResults[1].r.reviewId],
      )
    ).rows[0].state,
    "revoked",
  );
  const { generateSmokeDocuments, verifySmokeDocuments } =
    await import("./document-smoke.mjs");
  const generatedDocuments = await generateSmokeDocuments(
    finalStore,
    directory,
  );
  await finalStore.close();
  server = start();
  for (let n = 0; n < 80; n++) {
    try {
      if ((await call("/api/health")).status === 200) break;
    } catch {}
    await pause(100);
  }
  const documentScope = await verifySmokeDocuments({
    call,
    origin,
    generated: generatedDocuments,
    plan: trialPlan,
    flowA,
  });
  const { verifyTeachingPaths } = await import("./teaching-paths-browser.mjs");
  await verifyTeachingPaths({
    call,
    origin,
    scope: documentScope,
    flowA,
    flowB,
  });
  const { verifySourceImport } = await import("./source-smoke.mjs");
  await verifySourceImport({ call, origin });
  const { verifyOfflineBundles } = await import("./verify-offline-bundles.mjs");
  await verifyOfflineBundles(origin);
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
          "learn_people_command",
          "learn_invitations",
          "learn_set_course_duty",
          "learn_classroom_command",
          "learn_delivery_grants",
          "learn_record_offline_delivery",
          "learn_offline_delivery_notes",
          "OFFLINE_FACT_SENTINEL",
          "learn_share_course_object",
          "learn_prepare_object_collection",
          "learn_claim_file_conversion",
          "learn_claim_package",
          "learn_complete_package",
          "learn_package_input",
          "learn_register_file_review",
          "learn_file_review_input",
          "ORIGINAL_PDF_SENTINEL",
          "ORIGINAL_DOCX_SENTINEL",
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
  const workerStandalone = await mkdtemp(
    path.join(tmpdir(), "learn-worker-build-"),
  );
  try {
    await cp(".output/package-worker", workerStandalone, { recursive: true });
    const refused = spawnSync(
      process.execPath,
      [path.join(workerStandalone, "index.mjs")],
      {
        env: { PATH: process.env.PATH, LEARN_ADAPTER_MODE: "fixture" },
        encoding: "utf8",
        timeout: 10000,
      },
    );
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /WORKER_REQUIRES_EXPLICIT_REAL/);
    for (const [file, marker] of [
      ["collector.mjs", /COLLECTOR_REQUIRES_EXPLICIT_REAL/],
      ["preview.mjs", /PREVIEW_WORKER_REQUIRES_EXPLICIT_REAL/],
    ]) {
      const refused = spawnSync(
        process.execPath,
        [path.join(workerStandalone, file)],
        {
          env: { PATH: process.env.PATH, LEARN_ADAPTER_MODE: "fixture" },
          encoding: "utf8",
          timeout: 10000,
        },
      );
      assert.notEqual(refused.status, 0);
      assert.match(refused.stderr, marker);
    }
    const generatorLauncher = spawnSync(
      process.execPath,
      ["scripts/production-document-generator.mjs"],
      {
        env: { PATH: process.env.PATH, LEARN_ADAPTER_MODE: "fixture" },
        encoding: "utf8",
        timeout: 10000,
      },
    );
    assert.notEqual(generatorLauncher.status, 0);
    assert.match(
      generatorLauncher.stderr,
      /PRODUCTION_REQUIRES_REAL_WITHOUT_FIXTURE/,
    );
    const launcher = spawnSync(
      process.execPath,
      ["scripts/production-worker.mjs"],
      {
        env: { PATH: process.env.PATH, LEARN_ADAPTER_MODE: "fixture" },
        encoding: "utf8",
        timeout: 10000,
      },
    );
    assert.notEqual(launcher.status, 0);
    assert.match(launcher.stderr, /PRODUCTION_REQUIRES_REAL_WITHOUT_FIXTURE/);
  } finally {
    await rm(workerStandalone, { recursive: true, force: true });
  }
  console.log(
    JSON.stringify({
      result: "PASS_FIXTURE_HTTP_ONLY",
      verificationId: process.env.LEARN_VERIFICATION_ID ?? null,
      workerStartupGuard: "PASS_STANDALONE_BUILD_REFUSES_FIXTURE",
      checks: [
        "F0701-HTTP imported actual three-day private manuscript draft survives SQL restart; fixed-role SSR/API/raw paths and publication hold stay closed",
        "F0701-ORIGINALS two original PDFs and three original Word files natively opened and rendered with source hashes and roles retained",

        "F0603-BROWSER fixed roles/direct SSR/hydration/serverFn replay/preload/copy/thumbnail/download/logout and history paths",
        "F0603-OFFLINE four actual downloaded role archives opened with native network-denied readers and Chromium offline; live health control stays up",
        "F0602-HTTP generated PDF/DOCX require independent actual PNG review before current original download",
        "F0602-HTTP teacher and learner background ZIP files/manifest stay separated; learner handout direct route denied",
        "F0601-HTTP fixed-role presenter/projection SSR, learner-safe hydration, input-blocked guidance and no-store",
        "F0601-BROWSER two independent windows, keyboard/fullscreen, mobile reading, mocked tool return, local self-check and live revocation",
        "F0503-HTTP revoke blocks HEAD/Range/preview and old accepted command cannot revive",
        "F0503-HTTP reject and reapprove fresh pages/nonces, stale nonce denied, fresh original/ZIP succeeds while old package stays denied",
        "F0502-HTTP single-file HEAD/exact Range/current binding and role, 416 and CSRF refusal",
        "F0502-HTTP actual background ZIP with approved original/manifest, owner-only status and byte gateway",
        "F0502-HTTP SQL plus private ZIP survive server restart, cancellation stops subsequent HEAD/Range",
        "F0501-HTTP current-file review SSR, independent role and actual PDF/DOCX page conversion",
        "F0501-HTTP all-page receipts required; PNG-only gateway denies wrong role/raw-original bypass before approval",
        "F0501-HTTP live approval/nonces/current material filtering, revoke and old-command replay denial; pages persist after SQL reopen",
        "F0403-HTTP class/member/teacher commands plus reviewed two-person trial audience, live same-session learner refresh",
        "F0403-HTTP two classes and new instance isolation, duplicate/revoked request interleaving and cross-owner refusal",
        "F0403-HTTP offline facts before opening/after revocation never grant rights; teacher-only facts persist across SQL reopen",
        "F0402-HTTP teacher SSR, authorized class/session creation and explicit initial opening",
        "F0402-HTTP exact current learner material/SSR filtering, staged body release/revoke and download approval separation",
        "F0402-HTTP idempotent command receipt, stale conflict and revoked-grant replay stays closed after SQL reopen",
        "F0401-HTTP management SSR, offline class creation and recipient-bound single-use invitation",
        "F0401-HTTP explicit acceptance under second SSO identity, class/teacher SSR and immediate revocation without token resurrection",
        "F0401-HTTP membership and single enrollment persist after SQL reopen; no token in listing or SQL code in client",
        "SSR home",
        "anonymous SSR redirect",
        "fixture login with CSRF",
        "authenticated SSR and no-store",
        "same-origin session/workspace",
        "mock history and report routes, owner-only no-store API",
        "assessment remediation personal todos route requires a session and uses no-store",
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

// Separate fresh database: the independent sample course cannot inherit legacy grants.
await import("./sample-edition-smoke.mjs");

await import("./sample-teaching-smoke.mjs");

await import("./operations-smoke.mjs");
