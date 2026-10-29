import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fixture, person } from "./platform-fixture";
import {
  setupPublishing,
  prepare,
  approve,
  publish,
  context,
  type Store,
} from "./publishing-fixture";
import {
  importCourse,
  currentCourse,
  parseCourse,
} from "../src/server/courses.server";
import { presentation } from "../src/server/presentation.server";
import {
  classroomContext,
  classroomCommand,
} from "../src/server/classroom.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
let f: Store, setup: Awaited<ReturnType<typeof setupPublishing>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  setup = await setupPublishing(f);
  const config = JSON.parse(
    await readFile("content/fixtures/reading-experience.json", "utf8"),
  );
  setup.course.experience = config.experience;
  setup.course.lessons[0].blocks.push(config.extraBlock);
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
const params = { classId: "publish-class", sessionId: "publish-session" };
async function release(action: "release_stage" | "revoke_stage") {
  const c = await classroomContext(f.db, person("teacher"), "publish-class");
  return classroomCommand(f.db, person("teacher"), "publish-class", {
    action,
    requestId: randomUUID(),
    expectedRevision: c.revision,
    expectedPolicy: c.policyFingerprint,
    sessionId: "publish-session",
    stageKey: "sample-inquiry.lesson-1.staged",
  });
}
it("F0601-LECTURE current authorized teacher gets continuous handout while learner/editor/global flags cannot obtain private blocks", async () => {
  const teacher = await currentCourse(
    f.db,
    person("teacher"),
    "teacher",
    "sample-inquiry",
  );
  expect(JSON.stringify(teacher)).toContain("TEACHER_ONLY_SENTINEL");
  expect(JSON.stringify(teacher)).toContain("INTERNAL_ANSWER_SENTINEL");
  const learner = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(JSON.stringify(learner)).not.toMatch(
    /TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL|private\//,
  );
  await expect(
    currentCourse(f.db, person("manager"), "teacher", "sample-inquiry"),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0601-PROJECTION teacher-only actor without enrollment gets exact class learner rules; no notes/answers/stage in serialized projector DTO", async () => {
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE user_id='teacher'",
      )
    ).rows,
  ).toHaveLength(0);
  const dto = await presentation(f.db, person("teacher"), "projection", params);
  expect(dto.slides).toHaveLength(2);
  expect(JSON.stringify(dto)).not.toMatch(
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_|notesBlockId|private\/|"notes"/,
  );
  expect(dto.surface).toBe("projection");
  const speaker = await presentation(
    f.db,
    person("teacher"),
    "presenter",
    params,
  );
  expect(JSON.stringify(speaker.notes)).toContain("TEACHER_ONLY_SENTINEL");
  expect(JSON.stringify(speaker.notes)).toContain("INTERNAL_ANSWER_SENTINEL");
  expect(speaker.slides).toEqual(dto.slides);
});
it("F0601-RELEASE projection and learner practice recheck exact staged permission; reading/flipping never creates release/approval/events or enrollment", async () => {
  const before = await f.pg.query(
    "SELECT (SELECT count(*) FROM learn_enrollments) enrollments,(SELECT count(*) FROM learn_delivery_events) events,(SELECT count(*) FROM learn_download_approvals) approvals",
  );
  await presentation(f.db, person("teacher"), "projection", params);
  const read = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(read.experience?.practices.map((p) => p.id)).toEqual([
    "sample-inquiry.practice-1",
  ]);
  expect(
    await f.pg.query(
      "SELECT (SELECT count(*) FROM learn_enrollments) enrollments,(SELECT count(*) FROM learn_delivery_events) events,(SELECT count(*) FROM learn_download_approvals) approvals",
    ),
  ).toEqual(before);
  await release("release_stage");
  expect(
    (await presentation(f.db, person("teacher"), "projection", params)).slides,
  ).toHaveLength(3);
  expect(
    JSON.stringify(
      await currentCourse(f.db, person(), "learner", "sample-inquiry", context),
    ),
  ).toContain("STAGED_PRACTICE_SENTINEL");
  await release("revoke_stage");
  expect(
    JSON.stringify(
      await presentation(f.db, person("teacher"), "projection", params),
    ),
  ).not.toContain("STAGED_ANSWER_SENTINEL");
});
it("F0601-PRACTICE step fields/prompt and project continuation come from current published authorized block; missing inputs omit instructions", async () => {
  const dto = await currentCourse(
      f.db,
      person(),
      "learner",
      "sample-inquiry",
      context,
    ),
    experience = dto.experience!;
  expect(experience.practices[0].steps[0]).toMatchObject({
    status: "ready",
    input: expect.any(String),
    action: expect.any(String),
    expected: expect.any(String),
    check: expect.any(String),
    failure: expect.any(String),
    save: expect.any(String),
    digest: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  expect(experience.practices[0].steps[1]).toMatchObject({ status: "blocked" });
  expect(JSON.stringify(experience)).not.toMatch(
    /BLOCKED_STEP_ACTION_SENTINEL|BLOCKED_PROMPT_SENTINEL/,
  );
  expect(experience.projects[0].practiceIds).toEqual([
    "sample-inquiry.practice-1",
  ]);
  expect(experience.projects[0].updateRecord).toContain("F03");
  const target = (
    await f.pg.query<{ id: string }>(
      "SELECT id FROM learn_download_targets WHERE asset_id='publish-input'",
    )
  ).rows[0].id;
  await f.pg.query(
    "UPDATE learn_download_targets SET active=false WHERE id=$1",
    [target],
  );
  const blocked = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(JSON.stringify(blocked)).not.toContain("前提：已获得本课当前资料");
  expect(blocked.experience!.practices[0].steps[0].status).toBe("blocked");
});
it("F0601-CURRENT working draft never changes current practice, then reviewed current publication replaces it without body snapshots", async () => {
  const initial = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  const before = initial.experience!.practices[0].steps[0];
  setup.course.experience!.practices[0].steps[0].action =
    "CURRENT_PRACTICE_REVISION";
  const digest = (
    await f.pg.query<{ draft_digest: string }>(
      "SELECT draft_digest FROM learn_subject_drafts WHERE subject_id='sample-inquiry'",
    )
  ).rows[0].draft_digest;
  await importCourse(f.db, person("manager"), setup.course, digest);
  expect(
    JSON.stringify(
      await currentCourse(f.db, person(), "learner", "sample-inquiry", context),
    ),
  ).not.toContain("CURRENT_PRACTICE_REVISION");
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  const fresh = (
    await currentCourse(f.db, person(), "learner", "sample-inquiry", context)
  ).experience!.practices[0].steps[0];
  expect(fresh).toMatchObject({ action: "CURRENT_PRACTICE_REVISION" });
  expect(
    fresh.status === "ready" &&
      before.status === "ready" &&
      fresh.digest !== before.digest,
  ).toBe(true);
});
it("F0601-REVOKE closed/wrong class/session, withdrawn teacher duty, inactive account and cross-course reject both presenter and projection", async () => {
  for (const input of [
    { ...params, classId: "class1" },
    { ...params, sessionId: "session1" },
  ])
    await expect(
      presentation(f.db, person("teacher"), "projection", input),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    presentation(f.db, person(), "projection", params),
  ).rejects.toThrow();
  await f.pg.exec(
    "UPDATE learn_class_teachers SET revoked=true WHERE class_id='publish-class'",
  );
  for (const surface of ["presenter", "projection"] as const)
    await expect(
      presentation(f.db, person("teacher"), surface, params),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0601-CONFIG experience rejects teacher-original learner step links, broken references, credential-bearing tool URLs and duplicate stable IDs", () => {
  for (const mutate of [
    (c: typeof setup.course) => {
      c.experience!.practices[0].blockId = c.lessons[0].blocks.find(
        (b) => b.audience === "teacher",
      )!.id;
    },
    (c: typeof setup.course) => {
      c.experience!.projects[0].relatedLessonIds = ["missing"];
    },
    (c: typeof setup.course) => {
      c.experience!.practices[0].steps[0].tool!.url =
        "https://user:secret@tools.example.invalid/";
    },
    (c: typeof setup.course) => {
      c.experience!.slides[1].id = c.experience!.slides[0].id;
    },
  ]) {
    const copy = structuredClone(setup.course);
    mutate(copy);
    expect(() => parseCourse(copy)).toThrow("INVALID_COURSE");
  }
});
it("F0601-API fixed presenter/projection routes authorize current session with no client role switch, history selector or raw private data", async () => {
  const authority = createFixtureAuthority(),
    runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db),
    cookie = "zr_xyz_session=" + authority.login("teacher"),
    url =
      "http://127.0.0.1:3020/api/projection/classes/publish-class/sessions/publish-session";
  expect((await runtime.api(new Request(url))).status).toBe(401);
  const response = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.text()).not.toMatch(
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_/,
  );
  expect(
    (
      await runtime.api(
        new Request(url + "?role=teacher", { headers: { cookie } }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(url.replace("projection", "presenter"), {
          headers: { cookie },
        }),
      )
    ).status,
  ).toBe(200);
  authority.revoke(cookie.split("=")[1]);
  expect(
    (await runtime.api(new Request(url, { headers: { cookie } }))).status,
  ).toBe(401);
});
it("F0601-REQUIRED whole-lesson required input failure blocks all projector slides as well as learner practice", async () => {
  setup.course.lessons[0].requirements = {
    lessons: [],
    assets: ["publish-input"],
  };
  const digest = (
    await f.pg.query<{ draft_digest: string }>(
      "SELECT draft_digest FROM learn_subject_drafts WHERE subject_id='sample-inquiry'",
    )
  ).rows[0].draft_digest;
  await importCourse(f.db, person("manager"), setup.course, digest);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  expect(
    (await presentation(f.db, person("teacher"), "projection", params)).slides
      .length,
  ).toBe(2);
  await f.pg.exec(
    "UPDATE learn_download_targets SET active=false WHERE asset_id='publish-input'",
  );
  expect(
    (await presentation(f.db, person("teacher"), "projection", params)).slides,
  ).toHaveLength(0);
  const dto = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(dto.lessons[0].availability).toBe("blocked");
  expect(dto.experience?.practices).toHaveLength(0);
});
