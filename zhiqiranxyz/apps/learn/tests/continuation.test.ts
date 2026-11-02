import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixture, reset, person } from "./platform-fixture";
import { seedStudy, studyContext, manifestFor } from "./study-fixture";
import graphInput from "../content/fixtures/study-media/prerequisites.json";
import { prerequisiteGraphSchema } from "../../../packages/core/src/courses/prerequisites";
import { continuationCommandSchema } from "../../../packages/core/src/courses/continuation";
import { createContinuation } from "../src/server/continuation.server";
import { createPrerequisites } from "../src/server/prerequisites.server";
import { createPrerequisiteResults } from "../src/server/prerequisite-results.server";
import { createStudy } from "../src/server/study.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { accountData } from "../src/server/operations.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
let f: Awaited<ReturnType<typeof fixture>>,
  api: ReturnType<typeof createContinuation>,
  objects: Awaited<ReturnType<typeof seedStudy>>["objects"];
const graph = () => prerequisiteGraphSchema.parse(structuredClone(graphInput));
beforeAll(async () => {
  f = await fixture();
  if (process.env.L20202_DEBUG)
    f.db = createDatabase({
      transaction: (work) =>
        f.pg.transaction((tx) =>
          work({
            query: async (q, args) => {
              try {
                return (await tx.query(q, args)) as never;
              } catch (e) {
                console.error((e as Error).message);
                throw e;
              }
            },
          }),
        ),
    });
}, 20000);
afterAll(async () => f.pg.close());
beforeEach(async () => {
  await reset(f.pg);
  objects = (await seedStudy(f)).objects;
  api = createContinuation(async () => f.db);
  await maps();
  await publish();
  await f.pg.exec(
    "INSERT INTO learn_prerequisite_mentors VALUES('study-u1','study.mentor','teacher','2099-01-01',false)",
  );
});
async function maps() {
  const study = createStudy(
    async () => f.db,
    async () => objects,
  );
  for (const kind of ["text", "video", "mixed"] as const) {
    const a = await study.admin(person("manager"), "study"),
      l = a.lessons.find((l) => l.lessonId === "study." + kind)!;
    await study.save(person("manager"), "study", {
      lessonId: l.lessonId,
      expectedRevision: l.revision,
      expectedLessonDigest: l.lessonDigest,
      requestId: randomUUID(),
      manifest: manifestFor(kind),
    });
  }
}
async function publish(g = graph()) {
  const a = await createPrerequisites(async () => f.db).admin(
    person("manager"),
    "study",
  );
  return createPrerequisites(async () => f.db).save(
    person("manager"),
    "study",
    {
      expectedRevision: a.offerings[0].revision,
      expectedSourceDigest: a.sourceDigest,
      requestId: randomUUID(),
      graph: g,
    },
  );
}
const read = (user = "u1", enrollment = "study-u1") =>
  api.read(person(user), "study", enrollment);
async function policy(
  required = ["study.submit", "study.rule", "study.mentor"],
  retests: string[] = [],
) {
  const a = await api.admin(person("manager"), "study"),
    o = a.offerings[0];
  return api.policy(person("manager"), "study", {
    offeringId: o.id,
    expectedRevision: o.revision,
    graphFingerprint: o.graphFingerprint,
    requestId: randomUUID(),
    requiredTaskIds: required,
    retestTaskIds: retests,
  });
}
async function fingerprint(lesson = "study.text") {
  return (
    await f.db.withIdentity(person(), "learner", (c) =>
      c.query<{ data: { fingerprint: string } }>(
        "SELECT public.learn_study_read($1,$2,$3::jsonb)data",
        ["study", lesson, JSON.stringify(studyContext)],
      ),
    )
  ).rows[0].data.fingerprint;
}
async function command(extra: Record<string, unknown> = {}) {
  return {
    requestId: randomUUID(),
    lessonId: "study.text",
    expectedRevision: 0,
    fingerprint: await fingerprint(),
    readingBlockId: "study.text.body",
    positionMs: null,
    draft: "本人草稿\n<untrusted>原样保留</untrusted>",
    preparation: "drafting",
    ...extra,
  };
}
async function record(
  kind: "submission" | "rule" | "mentor",
  task?: string,
  result?: string,
) {
  const v = await createPrerequisites(async () => f.db).view(
    person(),
    "study",
    studyContext,
  );
  return createPrerequisiteResults(async () => f.db).record(
    person(
      kind === "submission" ? "u1" : kind === "rule" ? "manager" : "teacher",
    ),
    {
      kind,
      enrollmentId: "study-u1",
      taskId:
        task ??
        "study." +
          { submission: "submit", rule: "rule", mentor: "mentor" }[kind],
      graphFingerprint: v.fingerprint,
      evidenceId: "evidence." + randomUUID(),
      evidenceDigest: "a".repeat(64),
      requestId: randomUUID(),
      result:
        result ??
        { submission: "submitted", rule: "passed", mentor: "mentor_confirmed" }[
          kind
        ],
    },
  );
}
it("L20202-STABLE account reading exact draft and preparation persist under stable enrollment and lesson without creating any result", async () => {
  await api.save(person(), "study", "study-u1", await command());
  const v = await read();
  expect(v.lessons[0]).toMatchObject({
    lessonId: "study.text",
    revision: 1,
    readingBlockId: "study.text.body",
    draft: "本人草稿\n<untrusted>原样保留</untrusted>",
    positionMs: null,
    preparation: "drafting",
  });
  expect(v.completion.status).toBe("unconfigured");
  expect(v.completion.courseTasksComplete).toBe(false);
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toEqual([]);
});
it("L20202-POSITION playback uses checked aggregate media milliseconds and text cannot manufacture video contact", async () => {
  await expect(
    api.save(person(), "study", "study-u1", await command({ positionMs: 100 })),
  ).rejects.toThrow();
  await record("submission");
  const fp = await fingerprint("study.video");
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({
      lessonId: "study.video",
      fingerprint: fp,
      readingBlockId: "study.video.video",
      positionMs: 3100,
    }),
  );
  expect((await read()).lessons[0].positionMs).toBe(3100);
  for (const positionMs of [-1, 4000, NaN, 1.2])
    await expect(
      api.save(
        person(),
        "study",
        "study-u1",
        await command({
          lessonId: "study.video",
          fingerprint: fp,
          readingBlockId: null,
          positionMs,
        }),
      ),
    ).rejects.toThrow();
});
it("L20202-OWNER current owner exact authorization subject and self-paced identity isolate delivery and other accounts", async () => {
  await api.save(person(), "study", "study-u1", await command());
  expect((await read("u2", "study-u2")).lessons).toEqual([]);
  await expect(read("u2")).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(api.read(person(), "s1", "study-u1")).rejects.toThrow();
  await expect(
    api.save(person("u2"), "study", "study-u1", await command()),
  ).rejects.toThrow();
  for (const surface of ["teacher", "reviewer", "management"] as const)
    await expect(
      f.db.withIdentity(person(), surface, (c) =>
        c.query("SELECT public.learn_continuation_read('study','study-u1')"),
      ),
    ).rejects.toThrow();
});
it("L20202-CORRECTION content correction and study revalidation do not reset reading draft preparation or saved progress revision", async () => {
  await api.save(person(), "study", "study-u1", await command());
  const before = (await read()).lessons;
  await f.pg.exec(
    "UPDATE learn_content_items SET body='更正后的文字' WHERE id='study.text.body'",
  );
  await maps();
  await publish();
  expect((await read()).lessons).toEqual(before);
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ expectedRevision: 1, draft: "继续原草稿" }),
  );
  expect((await read()).lessons[0].revision).toBe(2);
});
it("L20202-COMPLETION only all required trusted contracts including designated human show course tasks complete and contact does not", async () => {
  await policy();
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ preparation: "ready_to_submit" }),
  );
  expect((await read()).completion.courseTasksComplete).toBe(false);
  await record("submission");
  await record("rule");
  expect(
    (await read()).completion.required.find((t) => t.kind === "mentor")
      ?.satisfied,
  ).toBe(false);
  expect((await read()).completion.courseTasksComplete).toBe(false);
  await record("mentor");
  expect((await read()).completion.courseTasksComplete).toBe(true);
  expect((await read("u2", "study-u2")).completion.courseTasksComplete).toBe(
    false,
  );
});
it("L20202-RETEST course tasks complete keeps independent retest pending and does not imply mastery or certificate", async () => {
  const g = graph();
  g.tasks.push({
    ...g.tasks[1],
    id: "study.retest",
    title: "本人独立复测",
    entryLessonId: "study.text",
    requiredBlockIds: ["study.text.body"],
    requires: [],
  });
  const { createReviews } = await import("../src/server/reviews.server");
  const reviews = createReviews(
      async () => f.db,
      async () => objects,
    ),
    template = (await reviews.admin(person("manager"))).policies.find(
      (p) => p.policy.kind === "rule",
    )!;
  await reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: 0,
    policy: {
      ...template.policy,
      id: "study.retest.policy",
      taskId: "study.retest",
    },
  });
  await publish(g);
  await policy(
    ["study.submit", "study.rule", "study.mentor"],
    ["study.retest"],
  );
  for (const kind of ["submission", "rule", "mentor"] as const)
    await record(kind);
  let c = (await read()).completion;
  expect(c.courseTasksComplete).toBe(true);
  expect(c.retests).toMatchObject([{ id: "study.retest", satisfied: false }]);
  expect(c).not.toHaveProperty("mastered");
  expect(c).not.toHaveProperty("certificate");
  await record("rule", "study.retest");
  c = (await read()).completion;
  expect(c.retests[0].satisfied).toBe(true);
});
it("L20202-ADDED newly required task preserves prior completion records and unchanged contracts and leaves only supplement pending", async () => {
  await policy();
  for (const kind of ["submission", "rule", "mentor"] as const)
    await record(kind);
  const previous = (await read()).completion.history;
  const g = graph();
  g.tasks.push({ ...g.tasks[0], id: "study.extra", title: "新增必修核对" });
  await publish(g);
  expect((await read()).completion.status).toBe("held");
  await policy(g.tasks.map((t) => t.id));
  const c = (await read()).completion;
  expect(c.history).toEqual(previous);
  expect(c.required.filter((t) => !t.satisfied).map((t) => t.id)).toEqual([
    "study.extra",
  ]);
  expect(c.courseTasksComplete).toBe(false);
  await record("submission", "study.extra");
  expect((await read()).completion.courseTasksComplete).toBe(true);
});
it("L20202-SEMANTICS substantive criterion change holds current completion but keeps history instead of pretending equivalence", async () => {
  await policy();
  await record("submission");
  const g = graph();
  g.tasks[0].criterion = "新增不同证据要求";
  await publish(g);
  await policy();
  const c = (await read()).completion;
  expect(c.required.every((t) => !t.satisfied)).toBe(true);
  expect(c.history).toHaveLength(1);
});
it("L20202-HUMAN missing duplicated unknown and misclassified designated human conditions reject vacuous completion", async () => {
  for (const [required, retests] of [
    [[], []],
    [["study.submit", "study.rule"], []],
    [["study.submit", "study.rule"], ["study.mentor"]],
    [["study.submit", "study.rule", "study.mentor"], ["study.submit"]],
    [["bad"], []],
  ] as [string[], string[]][])
    await expect(policy(required, retests)).rejects.toThrow();
  await expect(policy()).resolves.toBeDefined();
  await expect(api.policy(person(), "study", {})).rejects.toThrow();
});
it("L20202-REVOKED withdrawn or rejected trusted results keep history without reviving an earlier positive or restored mentor grant", async () => {
  await policy();
  await record("submission");
  await record("rule");
  const m = await record("mentor");
  expect((await read()).completion.courseTasksComplete).toBe(true);
  await f.db.withIdentity(person("teacher"), "reviewer", (c) =>
    c.query("SELECT public.learn_prerequisite_withdraw($1)", [m.receiptId]),
  );
  expect((await read()).completion.courseTasksComplete).toBe(false);
  expect((await read()).completion.history).toHaveLength(3);
  await record("mentor");
  await f.pg.exec("UPDATE learn_prerequisite_mentors SET revoked=true");
  await f.pg.exec("UPDATE learn_prerequisite_mentors SET revoked=false");
  expect((await read()).completion.courseTasksComplete).toBe(false);
});
it("L20202-VALIDATION forged outcomes owners invalid locations unbounded drafts and missing values reject atomically", async () => {
  const base = await command();
  for (const extra of [
    { passed: true },
    { owner: "u2" },
    { preparation: "submitted" },
    { draft: "x".repeat(20001) },
    { readingBlockId: "handout" },
    { readingBlockId: "study.video.video" },
    { expectedRevision: -1 },
    { fingerprint: "b".repeat(64) },
  ])
    await expect(
      api.save(person(), "study", "study-u1", { ...base, ...extra }),
    ).rejects.toThrow();
  expect((await read()).lessons).toEqual([]);
  expect(
    continuationCommandSchema.safeParse({ ...base, certificate: true }).success,
  ).toBe(false);
});
it("L20202-CAS persistent request identity and revision prevent stale clients or repeated unknown requests overwriting later state", async () => {
  const a = await command();
  const first = await api.save(person(), "study", "study-u1", a);
  await api.save(person(), "study", "study-u1", {
    ...a,
    requestId: randomUUID(),
    expectedRevision: 1,
    draft: "newer",
  });
  expect((await api.save(person(), "study", "study-u1", a)).replayed).toBe(
    true,
  );
  expect((await read()).lessons[0].draft).toBe("newer");
  await expect(
    api.save(person(), "study", "study-u1", { ...a, requestId: randomUUID() }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    api.save(person(), "study", "study-u1", { ...a, draft: "changed" }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect(first.revision).toBe(1);
});
it("L20202-RIGHTS revoked course denies continued access but keeps personal records without replacement rights", async () => {
  await api.save(person(), "study", "study-u1", await command());
  const stale = await command({ expectedRevision: 1 });
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
  );
  await expect(read()).rejects.toThrow();
  await expect(
    api.save(person(), "study", "study-u1", stale),
  ).rejects.toThrow();
  expect((await accountData(f.db, person(), true)).continuation).toHaveLength(
    1,
  );
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_lesson_continuations WHERE enrollment_id='study-u1'",
      )
    ).rows,
  ).toHaveLength(1);
});
it("L20202-EXPORT own export retains exact draft and contact without exposing another user", async () => {
  await api.save(person(), "study", "study-u1", await command());
  expect(
    (await accountData(f.db, person(), true)).continuation?.[0].draft,
  ).toContain("<untrusted>");
  expect((await accountData(f.db, person("u2"), true)).continuation).toEqual(
    [],
  );
  expect((await accountData(f.db, person())).continuation).toBeUndefined();
});
it("L20202-ERASURE account purge clears draft and command payloads while security journal has no raw draft", async () => {
  await api.save(person(), "study", "study-u1", await command());
  expect(
    JSON.stringify(
      (
        await f.pg.query(
          "SELECT event FROM learn_security_journal WHERE event->>'table'='learn_lesson_continuations'",
        )
      ).rows,
    ),
  ).not.toContain("本人草稿");
  await f.pg.query("SELECT public.learn_purge_person('u1')");
  expect(
    (await f.pg.query("SELECT * FROM learn_lesson_continuations")).rows,
  ).toEqual([]);
  expect(
    (
      await f.pg.query<{ response: unknown }>(
        "SELECT response FROM learn_continuation_commands",
      )
    ).rows.every((x) => JSON.stringify(x.response) === "{}"),
  ).toBe(true);
});
it("L20202-FORWARD repeated SQL021 preserves continuation and policy without automatically publishing or resetting", async () => {
  await policy();
  await api.save(person(), "study", "study-u1", await command());
  const before = await read();
  await f.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/021-account-continuation.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(await read()).toEqual(before);
});
it("L20202-SQL actual Web role before identity can save and read checked facades while Worker has no progress writer or raw tables", async () => {
  for (const role of ["web", "worker"])
    await f.pg.exec("CREATE ROLE learn_" + role + "_runtime");
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  const web = createDatabase({
    transaction: (work) =>
      f.pg.transaction(async (tx) => {
        await tx.query("SET LOCAL ROLE learn_web_runtime");
        return work(tx as SqlConnection);
      }),
  });
  await createContinuation(async () => web).save(
    person(),
    "study",
    "study-u1",
    await command(),
  );
  expect(
    (
      await createContinuation(async () => web).read(
        person(),
        "study",
        "study-u1",
      )
    ).lessons,
  ).toHaveLength(1);
  for (const sql of [
    "UPDATE learn_lesson_continuations SET draft='forged'",
    "SELECT public.learn_continuation_owner('study','study-u1')",
    "SELECT public.learn_record_rule_result('{}')",
  ])
    await expect(
      web.withIdentity(person(), "learner", (c) => c.query(sql)),
    ).rejects.toThrow();
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query("SET LOCAL ROLE learn_worker_runtime");
      return c.query(
        "SELECT public.learn_continuation_save('study','study-u1','{}')",
      );
    }),
  ).rejects.toThrow();
});
it("L20202-HTTP current owner CSRF strict size and query reject with private no-store responses and no outcome writing API", async () => {
  const config = readConfig({
      LEARN_ADAPTER_MODE: "fixture",
      LEARN_ORIGIN: "http://127.0.0.1:3020",
    }),
    authority = createFixtureAuthority(),
    runtime = createRuntime(config, authority, fetch, async () => f.db),
    cookie = "zr_xyz_session=" + authority.login("u1"),
    url =
      "http://127.0.0.1:3020/api/learner/courses/study/continuation?enrollmentId=study-u1";
  const get = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(get.status).toBe(200);
  expect(get.headers.get("cache-control")).toContain("no-store");
  expect((await runtime.api(new Request(url))).status).toBe(401);
  expect(
    (await runtime.api(new Request(url + "&owner=u2", { headers: { cookie } })))
      .status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(url, {
          headers: { cookie: "zr_xyz_session=" + authority.login("u2") },
        }),
      )
    ).status,
  ).toBe(403);
  const post = (body: string, token = "bad") =>
    runtime.api(
      new Request(url, {
        method: "POST",
        headers: {
          cookie,
          origin: config.origin,
          "content-type": "application/json",
          "x-csrf-token": token,
        },
        body,
      }),
    );
  expect((await post("{}")).status).toBe(403);
  const session = await runtime.api(new Request(url, { headers: { cookie } })),
    csrf = (await session.json()).data.csrfToken;
  expect((await post(JSON.stringify(await command()), csrf)).status).toBe(200);
  expect((await post("x".repeat(65537), csrf)).status).toBe(400);
  expect(
    (await post(JSON.stringify({ ...(await command()), passed: true }), csrf))
      .status,
  ).toBe(400);
});
it("L20202-RESTART real disk engine close and reopen with a fresh session restores account reading playback draft and preparation", async () => {
  const previous = f,
    previousObjects = objects,
    previousApi = api,
    dir = await mkdtemp(path.join(tmpdir(), "learn-continuation-"));
  let store: Awaited<ReturnType<typeof fixture>> | undefined;
  try {
    store = await fixture(dir);
    f = store;
    await reset(f.pg);
    objects = (await seedStudy(f)).objects;
    api = createContinuation(async () => f.db);
    await maps();
    await publish();
    await api.save(person(), "study", "study-u1", await command());
    const before = (await read()).lessons;
    await store.pg.close();
    store = await fixture(dir, false);
    f = store;
    const fresh = { ...person(), sessionId: "fresh-device-session" };
    expect((await api.read(fresh, "study", "study-u1")).lessons).toEqual(
      before,
    );
  } finally {
    await store?.pg.close();
    f = previous;
    objects = previousObjects;
    api = previousApi;
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
it("L20202-CORRECT-RESULT correcting content does not reset unchanged course-task completion and preserves receipts after explicit revalidation", async () => {
  await policy();
  for (const kind of ["submission", "rule", "mentor"] as const)
    await record(kind);
  const before = (await read()).completion.history;
  await f.pg.exec(
    "UPDATE learn_content_items SET body='更正错字'WHERE id='study.text.body'",
  );
  expect((await read()).completion.status).toBe("held");
  await maps();
  await publish();
  expect((await read()).completion.courseTasksComplete).toBe(true);
  expect((await read()).completion.history).toEqual(before);
});
it("L20202-NEGATIVE newer negative contract prevents an old positive from falsely completing the current round", async () => {
  await policy();
  for (const kind of ["submission", "rule", "mentor"] as const)
    await record(kind);
  await record("mentor", undefined, "rejected");
  expect((await read()).completion.courseTasksComplete).toBe(false);
  expect((await read()).completion.history).toHaveLength(4);
});
it("L20202-PRIVACY-REPLAY real purged account recovery event erases restored continuation drafts and minimal commands", async () => {
  await api.save(person(), "study", "study-u1", await command());
  const identity = (
    await f.pg.query<{ hash: string }>(
      "SELECT public.learn_private_id('u1')hash",
    )
  ).rows[0].hash;
  await f.pg.query("SELECT public.learn_recovery_lock()");
  await f.pg.query("SELECT public.learn_recovery_replay($1::jsonb)", [
    JSON.stringify({
      events: [
        {
          seq: 1,
          event: {
            table: "learn_privacy_deletions",
            operation: "UPDATE",
            row: {
              identityHash: identity,
              targetHash: identity,
              kind: "account",
              purgeAt: "2000-01-01T00:00:00Z",
              state: "purged",
            },
          },
        },
      ],
    }),
  ]);
  expect(
    (await f.pg.query("SELECT * FROM learn_lesson_continuations")).rows,
  ).toEqual([]);
  await expect(read()).rejects.toThrow();
});

it("L20202-RUNNER registers only current source-bound subtask while full F02 next subtask and real stages remain closed", async () => {
  const m = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(m.selectSuite("F", "L2-F02-02").assertions).toContain(
    "L20202-RESTART",
  );
  for (const task of ["L2-F04-01"])
    expect(() => m.selectSuite("F", task)).toThrow();
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => m.selectSuite(stage, "L2-F02-02")).toThrow();
});
it("L20202-LOCKED held or locked lesson hides its private continuation without denying another reachable lesson or destroying the original", async () => {
  await api.save(person(), "study", "study-u1", await command());
  await record("submission");
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({
      lessonId: "study.video",
      fingerprint: await fingerprint("study.video"),
      readingBlockId: "study.video.video",
      positionMs: 1400,
      draft: "保留已锁定课节的原创草稿",
    }),
  );
  await f.pg.exec(
    "UPDATE learn_content_items SET body='更正正文'WHERE id='study.text.body'",
  );
  await maps();
  await publish();
  expect((await read()).lessons.map((l) => l.lessonId)).toEqual(["study.text"]);
  expect((await accountData(f.db, person(), true)).continuation).toHaveLength(
    2,
  );
  await record("submission");
  expect(
    (await read()).lessons.find((l) => l.lessonId === "study.video")?.draft,
  ).toBe("保留已锁定课节的原创草稿");
});
