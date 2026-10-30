import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { fixture, person } from "./platform-fixture";
import {
  setupPublishing,
  prepare,
  approve,
  publish,
  context,
  type Store,
} from "./publishing-fixture";
import { importCourse, currentCourse } from "../src/server/courses.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { CourseReader } from "../src/course-reader";
import { Presentation } from "../src/presentation";
import { presentation } from "../src/server/presentation.server";
let f: Store;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  const setup = await setupPublishing(f),
    extra = JSON.parse(
      await readFile("content/fixtures/reading-experience.json", "utf8"),
    );
  setup.course.lessons[0].blocks.push(extra.extraBlock);
  setup.course.experience = extra.experience;
  await importCourse(
    f.db,
    person("manager"),
    setup.course,
    setup.draft.draftDigest,
  );
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await f.pg.exec(
    "INSERT INTO learn_class_teachers VALUES('publish-class','teacher','2099-01-01',false);INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('publish-session','publish-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',true)",
  );
});
const forbidden =
  /TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL|STAGED_ANSWER_SENTINEL|BLOCKED_PROMPT_SENTINEL|BLOCKED_STEP_ACTION_SENTINEL|notesBlockId|private\//;
function api() {
  let time = Date.now();
  const authority = createFixtureAuthority(() => time),
    runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db);
  const cookies = new Map<string, string>();
  return {
    authority,
    runtime,
    expire: () => {
      time += 3600001;
    },
    call: (url: string, actor = "u1", headers: Record<string, string> = {}) => {
      if (!cookies.has(actor))
        cookies.set(actor, "zr_xyz_session=" + authority.login(actor));
      return runtime.api(
        new Request("http://127.0.0.1:3020" + url, {
          headers: { cookie: cookies.get(actor)!, ...headers },
        }),
      );
    },
  };
}
const learner =
  "/api/learner/courses/sample-inquiry?" +
  new URLSearchParams({ context: JSON.stringify(context) });
it("F0603-DIRECT anonymous/editor/learner cannot obtain teacher or management data through fixed API roles or role/history tricks", async () => {
  const a = api();
  for (const path of [
    "/api/teacher/courses/sample-inquiry",
    "/api/presenter/classes/publish-class/sessions/publish-session",
    "/api/projection/classes/publish-class/sessions/publish-session",
    "/api/manage/courses/sample-inquiry/file-reviews",
  ]) {
    expect(
      (await a.runtime.api(new Request("http://127.0.0.1:3020" + path))).status,
    ).toBe(401);
    const denied = await a.call(path);
    expect(denied.status).toBe(403);
    expect(await denied.text()).not.toMatch(forbidden);
  }
  expect((await a.call(learner + "&role=teacher")).status).toBe(200);
  expect(await (await a.call(learner + "&role=teacher")).text()).not.toMatch(
    forbidden,
  );
  expect((await a.call(learner + "&version=old")).status).toBe(400);
});
it("F0603-SERIALIZE learner and projection JSON/server-rendered markup contain only current readable blocks; authorized teacher SSR remains distinct", async () => {
  const student = await currentCourse(
      f.db,
      person(),
      "learner",
      "sample-inquiry",
      context,
    ),
    projector = await presentation(f.db, person("teacher"), "projection", {
      classId: "publish-class",
      sessionId: "publish-session",
    });
  for (const value of [
    JSON.stringify(student),
    renderToString(
      createElement(CourseReader, { data: student, deviceScope: "test" }),
    ),
    JSON.stringify(projector),
    renderToString(createElement(Presentation, { data: projector })),
  ])
    expect(value).not.toMatch(forbidden);
  const teacher = await currentCourse(
    f.db,
    person("teacher"),
    "teacher",
    "sample-inquiry",
  );
  expect(
    renderToString(
      createElement(CourseReader, { data: teacher, teacher: true }),
    ),
  ).toContain("TEACHER_ONLY_SENTINEL");
});
it("F0603-PREFETCH prefetch/conditional headers never widen DTOs or return cache-based 304 after revocation", async () => {
  const a = api(),
    headers = {
      Purpose: "prefetch",
      "Sec-Purpose": "prefetch",
      "X-TanStack-Router-Preload": "true",
      "If-None-Match": "*",
      "If-Modified-Since": "Tue, 01 Jan 2030 00:00:00 GMT",
    };
  const allowed = await a.call(learner, "u1", headers);
  expect(allowed.status).toBe(200);
  expect(allowed.headers.get("cache-control")).toBe("private, no-store");
  expect(await allowed.text()).not.toMatch(forbidden);
  await f.pg.exec(
    "UPDATE learn_memberships SET active=false WHERE class_id='publish-class' AND user_id='u1'",
  );
  const denied = await a.call(learner, "u1", headers);
  expect(denied.status).toBe(403);
  expect(await denied.text()).not.toMatch(forbidden);
});
it("F0603-REVOKE direct body and projection revalidate central session/account/course/class/session independently without stale fallback", async () => {
  const a = api(),
    path = "/api/projection/classes/publish-class/sessions/publish-session";
  expect((await a.call(path, "teacher")).status).toBe(200);
  await f.pg.exec(
    "UPDATE learn_sessions SET opened=false WHERE id='publish-session'",
  );
  expect((await a.call(path, "teacher")).status).toBe(403);
  await f.pg.exec(
    "UPDATE learn_sessions SET opened=true WHERE id='publish-session';UPDATE learn_class_teachers SET revoked=true WHERE class_id='publish-class'",
  );
  expect((await a.call(path, "teacher")).status).toBe(403);
  await f.pg.exec(
    "UPDATE learn_class_teachers SET revoked=false WHERE class_id='publish-class';UPDATE learn_subject_grants SET revoked=true WHERE user_id='teacher' AND capability='read'",
  );
  expect(
    (await a.call("/api/teacher/courses/sample-inquiry", "teacher")).status,
  ).toBe(403);
  expect((await a.call(learner)).status).toBe(200);
  a.expire();
  expect((await a.call(learner)).status).toBe(401);
});
