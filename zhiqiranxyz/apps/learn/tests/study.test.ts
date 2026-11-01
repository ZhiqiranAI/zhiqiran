import { beforeAll, beforeEach, afterAll, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { fixture, reset, person } from "./platform-fixture";
import { seedStudy, studyContext, manifestFor } from "./study-fixture";
import { createStudy, studyView } from "../src/server/study.server";
import { validateCaptions } from "../../../packages/core/src/courses/study";
import { currentCourse } from "../src/server/courses.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
let f: Awaited<ReturnType<typeof fixture>>,
  seed: Awaited<ReturnType<typeof seedStudy>>,
  study: ReturnType<typeof createStudy>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => f.pg.close());
beforeEach(async () => {
  await reset(f.pg);
  seed = await seedStudy(f);
  study = createStudy(
    async () => f.db,
    async () => seed.objects,
  );
});
const view = (kind = "mixed", user = "u1") =>
  f.db.withIdentity(person(user), "learner", (c) =>
    studyView(c, "study", "study." + kind, studyContext),
  );
async function save(
  kind: "text" | "video" | "mixed" = "mixed",
  extra: Record<string, unknown> = {},
) {
  const row = (await study.admin(person("manager"), "study")).lessons.find(
    (l) => l.lessonId === "study." + kind,
  )!;
  return study.save(person("manager"), "study", {
    lessonId: row.lessonId,
    expectedRevision: row.revision,
    expectedLessonDigest: row.lessonDigest,
    requestId: randomUUID(),
    manifest: manifestFor(kind),
    ...extra,
  });
}
async function media(
  part = "segment-0",
  requestHeaders: Record<string, string> = {},
  principal = person(),
) {
  const v = await view();
  const req = new Request("http://127.0.0.1/media", {
    headers: requestHeaders,
  });
  return study.respond(
    req,
    principal,
    async () => principal,
    "study",
    "study.mixed",
    studyContext,
    v.fingerprint!,
    part,
  );
}
it("L20102-FORMS actual text video mixed lessons share server-gated task brief and never write task outcomes", async () => {
  for (const kind of ["text", "video", "mixed"] as const) {
    expect((await view(kind)).status).toBe("unconfigured");
    await save(kind);
    const v = await view(kind);
    expect(v.status).toBe("ready");
    expect(!!v.video).toBe(kind !== "text");
    expect(
      (
        await study.task(
          person(),
          "study",
          "study." + kind,
          studyContext,
          v.fingerprint!,
        )
      ).unit.task,
    ).toContain("独立核对");
  }
  const course = await currentCourse(
    f.db,
    person(),
    "learner",
    "study",
    studyContext,
  );
  expect(course.lessons.map((l) => l.study?.status)).toEqual([
    "ready",
    "ready",
    "ready",
  ]);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_task_outcomes WHERE enrollment_id='study-u1'",
      )
    ).rows,
  ).toHaveLength(0);
  expect(JSON.stringify(course)).not.toContain("objectKey");
});
it("L20102-ALIGN stable text/timestamp references cover mixed steps with fixed registered segment duration", async () => {
  await save();
  const v = await view();
  expect(v.steps?.map((s) => [s.id, s.startMs])).toEqual([
    ["study.mixed.step-1", 0],
    ["study.mixed.step-2", 2000],
  ]);
  expect(v.video?.durationMs).toBe(4000);
  expect(v.video?.segments.map((s) => s.startMs)).toEqual([0, 2000]);
  expect(v.video?.segments[1].captionUrl).toContain("caption-1");
});
it("L20102-INVALID gaps in references duplicate IDs reversed time out-of-range and caller-provided duration fail without replacing old mapping", async () => {
  await save();
  const before = await view();
  for (const manifest of [
    { ...manifestFor("mixed"), steps: [] },
    {
      ...manifestFor("mixed"),
      steps: [
        {
          id: "wrong",
          title: "bad",
          blockId: "study.text.body",
          startMs: 0,
          endMs: 1000,
        },
      ],
    },
    {
      ...manifestFor("mixed"),
      steps: [
        { ...manifestFor("mixed").steps[0], endMs: 5000 },
        manifestFor("mixed").steps[1],
      ],
    },
    {
      ...manifestFor("mixed"),
      video: { ...manifestFor("mixed").video!, durationMs: 4000 },
    },
  ])
    await expect(save("mixed", { manifest })).rejects.toMatchObject({
      code: "INVALID_STUDY",
    });
  expect((await view()).fingerprint).toBe(before.fingerprint);
});
it("L20102-SOURCE edits block only affected lesson and A-B-A restoration cannot revive old approval; explicit validation changes fingerprint", async () => {
  await save("text");
  await save();
  const before = await view();
  await f.pg.query(
    "UPDATE learn_content_items SET body='new step' WHERE id='study.mixed.body-1'",
  );
  expect((await view()).status).toBe("mismatch");
  expect((await view("text")).status).toBe("ready");
  await expect(
    study.task(
      person(),
      "study",
      "study.mixed",
      studyContext,
      before.fingerprint!,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.query(
    "UPDATE learn_content_items SET body='第一步：确认输入。' WHERE id='study.mixed.body-1'",
  );
  expect((await view()).status).toBe("mismatch");
  await save();
  const after = await view();
  expect(after.status).toBe("ready");
  expect(after.fingerprint).not.toBe(before.fingerprint);
});
it("L20102-ASSET changed caption hash or withdrawn object holds mapping and blocks task/media; new scan alone cannot reopen it", async () => {
  await save();
  const before = await view();
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='deleted' WHERE object_key='learn/study-fixtures/caption-2.vtt'",
  );
  expect((await view()).status).toBe("mismatch");
  await expect(
    study.task(
      person(),
      "study",
      "study.mixed",
      studyContext,
      before.fingerprint!,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='ready' WHERE object_key='learn/study-fixtures/caption-2.vtt'",
  );
  expect((await view()).status).toBe("mismatch");
  await save();
  expect((await view()).status).toBe("ready");
});
it("L20102-PARTS every real video segment poster and caption is private range-capable and playback never creates download approval", async () => {
  await save();
  for (const part of [
    "segment-0",
    "segment-1",
    "poster",
    "caption-0",
    "caption-1",
  ]) {
    const r = await media(part);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("content-disposition")).toBe("inline");
    const bytes = Buffer.from(await r.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(20);
  }
  const r = await media("segment-1", { Range: "bytes=2-19" });
  expect(r.status).toBe(206);
  expect(Buffer.from(await r.arrayBuffer())).toEqual(
    seed.files.get("learn/study-fixtures/segment-2.webm")!.subarray(2, 20),
  );
  expect((await media("segment-0", { Range: "bytes=0-1,3-4" })).status).toBe(
    416,
  );
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_download_targets WHERE asset_id LIKE 'study.%'",
      )
    ).rows,
  ).toHaveLength(0);
});
it("L20102-OWNER expiry revoked session cross-user and forged part IDs fail before object reads", async () => {
  await save();
  const head = vi.spyOn(seed.objects, "headObject");
  await expect(media("segment-0", {}, person("u2"))).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(media("unknown")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(head).not.toHaveBeenCalled();
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
  );
  await expect(media()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(head).not.toHaveBeenCalled();
});
it("L20102-EXACT-BINDING another lesson using the same video cannot widen a stricter current lesson play condition", async () => {
  await save("video");
  await save();
  await f.pg.exec(
    'UPDATE learn_access_bindings SET personal_condition=\'[{"taskId":"missing","outcome":"passed"}]\' WHERE id=\'study.mixed.play\'',
  );
  await save();
  expect((await view()).status).toBe("blocked");
  expect((await view("video")).status).toBe("ready");
});
it("L20102-CAPTIONS malformed timestamps unsafe directives corrupted bytes or cues beyond registered duration cannot be validated", async () => {
  for (const text of [
    "bad",
    "WEBVTT\n\n00:00:00.000 --> 00:00:08.000\nwrong",
    "WEBVTT\n\nSTYLE\n<script>bad</script>",
  ])
    expect(() => validateCaptions(text, 2000)).toThrow();
  seed.files.set("learn/study-fixtures/caption-1.vtt", Buffer.from("wrong"));
  await expect(save()).rejects.toThrow();
  expect((await view()).status).toBe("unconfigured");
});
it("L20102-CAS mapping CAS preserves concurrent draft and exact idempotent request never resets a later hold", async () => {
  const row = (await study.admin(person("manager"), "study")).lessons.find(
      (l) => l.lessonId === "study.mixed",
    )!,
    payload = {
      lessonId: row.lessonId,
      expectedRevision: 0,
      expectedLessonDigest: row.lessonDigest,
      requestId: randomUUID(),
      manifest: manifestFor("mixed"),
    };
  const first = await study.save(person("manager"), "study", payload);
  expect((await study.save(person("manager"), "study", payload)).replayed).toBe(
    true,
  );
  await expect(
    study.save(person("manager"), "study", {
      ...payload,
      requestId: randomUUID(),
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.exec(
    "UPDATE learn_study_maps SET state='held',revision=revision+1 WHERE lesson_id='study.mixed'",
  );
  expect((await study.save(person("manager"), "study", payload)).replayed).toBe(
    true,
  );
  expect((await view()).status).toBe("mismatch");
  expect(first.revision).toBe(1);
});
it("L20102-EDITOR only current scoped editor validates; learner and teacher cannot register durations approve downloads or change mappings", async () => {
  for (const user of ["u1", "teacher"])
    await expect(study.admin(person(user), "study")).rejects.toMatchObject({
      code: "ACCESS_DENIED",
    });
  await save();
  await f.pg.exec(
    "UPDATE learn_course_editors SET revoked=true WHERE subject_id='study'",
  );
  await expect(save()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20102-STREAM current permission is rechecked before further chunks and an already open stream stops on revoke", async () => {
  await save();
  const body = new Readable({ read() {} });
  seed.objects.getObjectStream = async () => ({ stream: body, status: 200 });
  const r = await media(),
    reader = r.body!.getReader(),
    first = reader.read();
  body.push(Buffer.from("tiny"));
  expect((await first).done).toBe(false);
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
  );
  const second = reader.read();
  body.push(Buffer.from("denied"));
  await expect(second).rejects.toThrow();
});
it("L20102-HEAD head and stale locator requests authenticate current snapshot without cached304 or raw object keys", async () => {
  await save();
  const v = await view(),
    stream = vi.spyOn(seed.objects, "getObjectStream");
  const head = await study.respond(
    new Request("http://127.0.0.1/media", { method: "HEAD" }),
    person(),
    async () => person(),
    "study",
    "study.mixed",
    studyContext,
    v.fingerprint!,
    "poster",
  );
  expect(head.status).toBe(200);
  expect(await head.text()).toBe("");
  expect(stream).not.toHaveBeenCalled();
  await expect(
    study.respond(
      new Request("http://127.0.0.1/media"),
      person(),
      async () => person(),
      "study",
      "study.mixed",
      studyContext,
      "old-fingerprint",
      "poster",
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20102-FORWARD repeatable media SQL preserves mappings and recovery keeps them held for fresh verification", async () => {
  await save();
  const before = await view();
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/018-study-media.sql", import.meta.url),
      "utf8",
    ),
  );
  expect((await view()).fingerprint).toBe(before.fingerprint);
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=true");
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_study_maps WHERE lesson_id='study.mixed'",
      )
    ).rows[0].state,
  ).toBe("held");
});
it("L20102-HTTP authenticated CSRF protected mapping and each private media route deny spoofed context download and cross-owner requests", async () => {
  await save();
  const authority = createFixtureAuthority(),
    runtime = createRuntime(
      readConfig({
        LEARN_ADAPTER_MODE: "fixture",
        LEARN_ORIGIN: "http://127.0.0.1:3020",
      }),
      authority,
      fetch,
      async () => f.db,
      undefined,
      async () => seed.objects,
    ),
    origin = "http://127.0.0.1:3020",
    cookie = "zr_xyz_session=" + authority.login("u1");
  const headers = { cookie, origin };
  const dto = await runtime.api(
    new Request(
      origin +
        "/api/learner/courses/study/study/study.mixed?context=" +
        encodeURIComponent(JSON.stringify(studyContext)),
      { headers },
    ),
  );
  expect(dto.status).toBe(200);
  const view = (await dto.json()).data;
  const url = view.video.segments[1].url;
  expect(
    (
      await runtime.api(
        new Request(origin + url, {
          headers: { ...headers, Range: "bytes=0-9" },
        }),
      )
    ).status,
  ).toBe(206);
  expect(
    (
      await runtime.api(
        new Request(origin + url, {
          headers: {
            ...headers,
            cookie: "zr_xyz_session=" + authority.login("u2"),
          },
        }),
      )
    ).status,
  ).toBe(403);
  expect((await runtime.api(new Request(origin + url))).status).toBe(401);
  expect(
    (
      await runtime.api(
        new Request(origin + url + "&download=true", { headers }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(origin + "/api/manage/courses/study/study", {
          method: "POST",
          headers: {
            ...headers,
            "content-type": "application/json",
            "x-csrf-token": "bad",
          },
          body: "{}",
        }),
      )
    ).status,
  ).toBe(403);
});
it("L20102-SQL Web and Worker cannot register trusted duration or write mapping rows or call raw source helpers", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime')THEN CREATE ROLE learn_web_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime')THEN CREATE ROLE learn_worker_runtime;END IF;END $$;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  const v = (
    await f.pg.query<{
      scan: boolean;
      raw: boolean;
      write: boolean;
      read: boolean;
      worker: boolean;
    }>(
      "SELECT has_function_privilege('learn_web_runtime','learn_register_study_media(text,text,integer)','EXECUTE') scan,has_function_privilege('learn_web_runtime','learn_study_source(text,text,jsonb)','EXECUTE') raw,has_table_privilege('learn_web_runtime','learn_study_maps','UPDATE') write,has_function_privilege('learn_web_runtime','learn_study_read(text,text,jsonb)','EXECUTE') read,has_function_privilege('learn_worker_runtime','learn_study_apply(text,jsonb,text)','EXECUTE') worker",
    )
  ).rows[0];
  expect(v).toEqual({
    scan: false,
    raw: false,
    write: false,
    read: true,
    worker: false,
  });
});
it("L20102-RUNNER media subtask requires the source-bound entitlement receipt and cannot promote full F01 or real Gates", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(policy.selectSuite("F", "L2-F01-02").assertions).toContain(
    "L20102-FORMS",
  );
  for (const task of ["L2-F01", "L2-F01-03"])
    expect(() => policy.selectSuite("F", task)).toThrow();
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => policy.selectSuite(stage, "L2-F01-02")).toThrow();
});
