import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { fixture, reset, person } from "./platform-fixture";
import {
  parseCourse,
  importCourse,
  draftCourse,
  currentCourse,
  managementIndex,
  digestCourse,
} from "../src/server/courses.server";
import { createRuntime } from "../src/server/runtime.server";
import { readConfig, createFixtureAuthority } from "../src/server/auth.server";
import type { Course } from "@zhiqiranxyz/core/courses";
let f: Awaited<ReturnType<typeof fixture>>;
const source = async (id = "sample-inquiry"): Promise<Course> =>
  JSON.parse(
    await readFile(
      new URL(`../content/fixtures/${id}.json`, import.meta.url),
      "utf8",
    ),
  );
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(
    "INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false)",
  );
});
it("F0301-CONFIG imports two complete synthetic configurations with three media formats and stable explicit IDs", async () => {
  for (const id of ["sample-inquiry", "sample-planning"]) {
    const course = await source(id);
    expect(course.lessons.map((l) => l.format)).toEqual([
      "text",
      "video",
      "mixed",
    ]);
    expect(Object.keys(course.lessons[0].unit)).toHaveLength(9);
    const result = await importCourse(f.db, person("manager"), course, null);
    const draft = await draftCourse(f.db, person("manager"), id);
    expect(draft.draftDigest).toBe(result.draftDigest);
    expect(draft.course).toEqual(course);
    expect(draft.siteState).toBe("draft");
  }
  expect(
    (await managementIndex(f.db, person("manager"))).subjects,
  ).toHaveLength(2);
  expect(
    (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(0);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_content_items WHERE subject_id LIKE 'sample-%'",
      )
    ).rows,
  ).toHaveLength(0);
});
it("F0301-ID preserves IDs across renaming and ordering, rejects duplicates, cycles and missing references", async () => {
  const course = await source();
  await importCourse(f.db, person("manager"), course, null);
  const before = await draftCourse(f.db, person("manager"), course.subject.id);
  course.nodes.reverse();
  course.nodes[0].title = "新标题";
  course.nodes[0].order = 999;
  await importCourse(f.db, person("manager"), course, before.draftDigest);
  const after = await draftCourse(f.db, person("manager"), course.subject.id);
  expect(after.course.nodes.map((n) => n.id).sort()).toEqual(
    before.course.nodes.map((n) => n.id).sort(),
  );
  expect(after.course.lessons[0].blocks.map((b) => b.id)).toEqual(
    before.course.lessons[0].blocks.map((b) => b.id),
  );
  for (const mutate of [
    (c: Course) => {
      c.nodes[1].id = c.nodes[0].id;
    },
    (c: Course) => {
      c.nodes[0].parentId = c.nodes[1].id;
      c.nodes[1].parentId = c.nodes[0].id;
    },
    (c: Course) => {
      c.nodes[0].lessonId = "sample-inquiry.missing";
    },
    (c: Course) => {
      c.lessons[0].blocks[0].id = "other-subject.block";
    },
    (c: Course) => {
      c.lessons[1].blocks[1].assetId = undefined;
    },
  ]) {
    const invalid = await source();
    mutate(invalid);
    expect(() => parseCourse(invalid)).toThrow("INVALID_COURSE");
  }
});
it("F0301-CLEAN normalizes manuscripts, rejects executable markup, teacher originals and unreviewed extra fields", async () => {
  const course = await source();
  course.lessons[0].blocks[0].markdown = "\u0000# 标题\r\n\r\n正文";
  expect(parseCourse(course).lessons[0].blocks[0].markdown).toBe(
    "# 标题\n\n正文",
  );
  for (const markup of [
    "<script>alert(1)</script>",
    '<img src=x onerror="alert(1)">',
    '<a href="javascript:alert(1)">x</a>',
    "<>fragment</>",
    "```js\nunclosed",
  ]) {
    course.lessons[0].blocks[0].markdown = markup;
    await expect(
      importCourse(f.db, person("manager"), course, null),
    ).rejects.toMatchObject({ code: "UNSAFE_MANUSCRIPT" });
  }
  const original = await source();
  original.lessons[0].blocks[0].source.kind = "teacher_manuscript";
  expect(() => parseCourse(original)).toThrow("INVALID_COURSE");
  const extra = { ...(await source()), isPublished: true };
  expect(() => parseCourse(extra)).toThrow("INVALID_COURSE");
});
it("F0301-DRAFT uses SQL compare-and-swap, rolls back failures and never relabels a stable teacher block as learner content", async () => {
  const course = await source();
  const initial = await importCourse(f.db, person("manager"), course, null);
  const modified = structuredClone(course);
  modified.subject.title = "修改工作稿";
  const updated = await importCourse(
    f.db,
    person("manager"),
    modified,
    initial.draftDigest,
  );
  await expect(
    importCourse(f.db, person("manager"), course, initial.draftDigest),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect(
    (await draftCourse(f.db, person("manager"), course.subject.id)).draftDigest,
  ).toBe(updated.draftDigest);
  const teacher = modified.lessons[0].blocks.find(
    (b) => b.audience === "teacher",
  )!;
  teacher.audience = "learner";
  teacher.source.kind = "learner_authored";
  await expect(
    importCourse(f.db, person("manager"), modified, updated.draftDigest),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_audit_events WHERE action='course.draft.import'",
      )
    ).rows,
  ).toHaveLength(2);
});
it("F0301-ID reserves removed restricted IDs and prevents reuse as another kind", async () => {
  const course = await source();
  const first = await importCourse(f.db, person("manager"), course, null);
  const teacher = course.lessons[0].blocks.find(
    (b) => b.audience === "teacher",
  )!;
  course.lessons[0].blocks = course.lessons[0].blocks.filter(
    (b) => b.id !== teacher.id,
  );
  const second = await importCourse(
    f.db,
    person("manager"),
    course,
    first.draftDigest,
  );
  teacher.audience = "learner";
  teacher.source.kind = "learner_authored";
  course.lessons[0].blocks.push(teacher);
  await expect(
    importCourse(f.db, person("manager"), course, second.draftDigest),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  course.lessons[0].blocks.pop();
  course.nodes[0].id = teacher.id;
  await expect(
    importCourse(f.db, person("manager"), course, second.draftDigest),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
it("F0301-AUTH checks editor/create scope independently from teacher, management preview and central auth role claims", async () => {
  const course = await source();
  await expect(
    importCourse(f.db, person("teacher"), course, null),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    importCourse(f.db, person("u1"), course, null),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await importCourse(f.db, person("manager"), course, null);
  await f.pg.exec(
    "INSERT INTO learn_subject_grants VALUES('u1','sample-inquiry','management','preview',false,'2099-01-01')",
  );
  expect(
    (await draftCourse(f.db, person("u1"), course.subject.id)).surface,
  ).toBe("management");
  await expect(
    importCourse(f.db, person("u1"), course, null),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_course_editors SET revoked=true WHERE user_id='manager'",
  );
  await expect(
    draftCourse(f.db, person("manager"), course.subject.id),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
async function currentFixture() {
  const course = await source();
  await importCourse(f.db, person("manager"), course, null);
  // Privileged test preparation only; no product publication path is claimed.
  await f.pg.query(
    "INSERT INTO learn_current_courses VALUES($1,$2::jsonb,$3)",
    [course.subject.id, JSON.stringify(course), digestCourse(course)],
  );
  await f.pg.exec(`
   INSERT INTO learn_offerings VALUES('course-offline','sample-inquiry','offline_cohort');
   INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES('course-class','sample-inquiry','course-offline','2099-01-01');
   INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('course-class','u1','2099-01-01'),('course-class','teacher','2099-01-01');
   INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES('course-e','u1','sample-inquiry','course-offline','offline_cohort','course-class','2099-01-01'),('teacher-e','teacher','sample-inquiry','course-offline','offline_cohort','course-class','2099-01-01');
   INSERT INTO learn_subject_grants VALUES('teacher','sample-inquiry','teacher','read',false,'2099-01-01');
  `);
  for (let i = 0; i < course.lessons.length; i++) {
    const lesson = course.lessons[i],
      node = course.nodes[i];
    await f.pg.query("INSERT INTO learn_lessons VALUES($1,$2)", [
      lesson.id,
      course.subject.id,
    ]);
    await f.pg.query("INSERT INTO learn_nodes VALUES($1,$2,NULL,false)", [
      node.id,
      course.subject.id,
    ]);
    await f.pg.query(
      "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES($1,'course-class','sample-inquiry','course-offline',$2,true)",
      [lesson.id + ".session", lesson.id],
    );
    for (const block of lesson.blocks) {
      await f.pg.query(
        "INSERT INTO learn_content_items(id,subject_id,classification,body,body_digest,site_state) VALUES($1,'sample-inquiry',$2,$3,'digest','published')",
        [
          block.id,
          block.audience === "learner" ? "learner" : "teacher",
          block.markdown,
        ],
      );
      if (block.audience === "learner")
        await f.pg.query(
          "INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES($1,'sample-inquiry',$2,$3,$4,'learner_delivery','course-offline','offline_cohort','learner','read',$5,'c1','r1','published')",
          [
            block.id + ".read",
            block.id,
            node.id,
            lesson.id,
            block.release === "manual_stage"
              ? "manual_stage"
              : "inherit_lesson",
          ],
        );
      await f.pg.query(
        "INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES($1,'sample-inquiry',$2,$3,$4,'course_role','teacher','read','course_role','c1','r1','published')",
        [block.id + ".teach", block.id, node.id, lesson.id],
      );
    }
  }
  return course;
}
const context = {
  kind: "cohort",
  enrollmentId: "course-e",
  classId: "course-class",
  teachingSessionId: "sample-inquiry.lesson-1.session",
} as const;
it("F0301-DTO serializes only authorized current blocks and excludes original paths, teacher/internal/staged answers even for a dual-role account", async () => {
  await currentFixture();
  const dto = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(dto.lessons[0].blocks).toHaveLength(1);
  expect(dto.lessons[0].blocks[0].markdown).toContain("独立编写的学员正文");
  const text = JSON.stringify(dto);
  for (const secret of [
    "TEACHER_ONLY_SENTINEL",
    "INTERNAL_ANSWER_SENTINEL",
    "STAGED_ANSWER_SENTINEL",
    "source",
    "assetId",
    "teachingCheck",
    "teacher_manuscript",
    "private/",
  ])
    expect(text).not.toContain(secret);
  const teacher = await currentCourse(
    f.db,
    person("teacher"),
    "teacher",
    "sample-inquiry",
  );
  expect(JSON.stringify(teacher)).toContain("TEACHER_ONLY_SENTINEL");
  const dual = await currentCourse(
    f.db,
    person("teacher"),
    "learner",
    "sample-inquiry",
    { ...context, enrollmentId: "teacher-e" },
  );
  expect(JSON.stringify(dual)).not.toContain("TEACHER_ONLY_SENTINEL");
  await expect(
    currentCourse(f.db, person("manager"), "teacher", "sample-inquiry"),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    currentCourse(f.db, person("u2"), "learner", "sample-inquiry", context),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0301-CURRENT ignores draft edits, authorizes manual-stage content, removes hidden and revoked content on the next read", async () => {
  const course = await currentFixture();
  const draft = await draftCourse(f.db, person("manager"), course.subject.id);
  course.lessons[0].blocks[0].markdown = "DRAFT_ONLY_SENTINEL";
  await importCourse(f.db, person("manager"), course, draft.draftDigest);
  expect(
    JSON.stringify(
      await currentCourse(
        f.db,
        person(),
        "learner",
        course.subject.id,
        context,
      ),
    ),
  ).not.toContain("DRAFT_ONLY_SENTINEL");
  const binding =
    course.lessons[0].blocks.find(
      (b) => b.release === "manual_stage" && b.audience === "learner",
    )!.id + ".read";
  await f.pg.query("INSERT INTO learn_releases VALUES($1,$2,'r1',true)", [
    context.teachingSessionId,
    binding,
  ]);
  expect(
    JSON.stringify(
      await currentCourse(
        f.db,
        person(),
        "learner",
        course.subject.id,
        context,
      ),
    ),
  ).toContain("STAGED_ANSWER_SENTINEL");
  await f.pg.exec(
    "UPDATE learn_nodes SET hidden=true WHERE id='sample-inquiry.chapter-1'",
  );
  expect(
    (await currentCourse(f.db, person(), "learner", course.subject.id, context))
      .lessons[0].blocks,
  ).toHaveLength(0);
  await f.pg.exec(
    "UPDATE learn_memberships SET active=false WHERE class_id='course-class' AND user_id='u1'",
  );
  await expect(
    currentCourse(f.db, person(), "learner", course.subject.id, context),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0301-API enforces auth, CSRF, route-fixed surfaces, 409 conflicts and non-cacheable responses", async () => {
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({}),
    authority,
    fetch,
    async () => f.db,
  );
  const token = authority.login("manager"),
    cookie = "zr_xyz_session=" + token;
  const call = (path: string, init?: RequestInit) =>
    runtime.api(new Request("http://127.0.0.1:3020" + path, init));
  expect((await call("/api/manage/courses")).status).toBe(401);
  expect((await call("/auth/login?returnTo=%2Fmanage%2Fcourses")).status).toBe(
    303,
  );
  expect((await call("/auth/login?returnTo=%2Fmanage%2Fdelete")).status).toBe(
    400,
  );
  expect(
    (
      await runtime.workspace(
        new Request("http://127.0.0.1:3020/api/workspace", {
          headers: { cookie },
        }),
      )
    ).entries,
  ).toContainEqual({
    title: "课程工作稿",
    state: "可导入工作稿",
    href: "/manage/courses",
  });
  const session = await (
    await call("/api/manage/courses", { headers: { cookie } })
  ).json();
  const course = await source();
  expect(
    (
      await call("/api/manage/courses", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ course, expectedDigest: null }),
      })
    ).status,
  ).toBe(403);
  const init = {
    method: "POST",
    headers: {
      cookie,
      origin: "http://127.0.0.1:3020",
      "X-CSRF-Token": session.data.csrfToken,
    },
    body: JSON.stringify({ course, expectedDigest: null }),
  };
  expect((await call("/api/manage/courses", init)).status).toBe(200);
  expect((await call("/api/manage/courses", init)).status).toBe(409);
  const read = await call("/api/manage/courses/sample-inquiry", {
    headers: { cookie },
  });
  expect(read.headers.get("cache-control")).toBe("private, no-store");
  expect((await read.json()).data.siteState).toBe("draft");
  expect(
    (
      await call("/api/learner/courses/sample-inquiry?role=management", {
        headers: { cookie },
      })
    ).status,
  ).toBe(403);
  await f.pg.exec(
    "UPDATE learn_accounts SET active=false WHERE user_id='manager'",
  );
  expect(
    (await call("/api/manage/courses/sample-inquiry", { headers: { cookie } }))
      .status,
  ).toBe(403);
});

it("F0301-SQL grants only named operations to Web and prevents direct table access", async () => {
  await importCourse(f.db, person("manager"), await source(), null);
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime;CREATE ROLE learn_worker_runtime;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  try {
    await f.pg.exec("SET ROLE learn_web_runtime");
    await expect(
      f.pg.query("SELECT * FROM public.learn_subject_drafts"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      f.pg.query("SELECT public.learn_course_management_index()"),
    ).rejects.toMatchObject({ code: "42501" });
    expect(
      (await managementIndex(f.db, person("manager"))).subjects[0].id,
    ).toBe("sample-inquiry");
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});
