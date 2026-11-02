import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixture, reset, person } from "./platform-fixture";
import { seedStudy, studyContext, manifestFor } from "./study-fixture";
import graphInput from "../content/fixtures/study-media/prerequisites.json";
import { prerequisiteGraphSchema } from "../../../packages/core/src/courses/prerequisites";
import { continuationSessionCommandSchema } from "../../../packages/core/src/courses/continuation";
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
  if (process.env.L20203_DEBUG)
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
const sessionCommand = (action: "pause" | "resume", revision: number) => ({
  action,
  requestId: randomUUID(),
  expectedSessionRevision: revision,
});
it("L20203-INITIAL legacy continuation starts active at generation zero without fabricated enrollment or deadline", async () => {
  const v = await read();
  expect(v.session).toMatchObject({ state: "active", revision: 0 });
  expect(
    (await f.pg.query("SELECT * FROM learn_continuation_sessions")).rows,
  ).toEqual([]);
  expect((await read("u2", "study-u2")).session?.revision).toBe(0);
});
it("L20203-PAUSE checkpoint and pause are one acknowledged transaction with exact reading draft and preparation", async () => {
  const p = await command({ action: "pause", expectedSessionRevision: 0 });
  const ack = await api.save(person(), "study", "study-u1", p);
  expect(ack.session).toMatchObject({ state: "paused", revision: 1 });
  expect((await read()).lessons[0].draft).toBe(p.draft);
  expect((await read()).lessons[0].revision).toBe(1);
  expect((await read()).session?.state).toBe("paused");
});
it("L20203-PAUSED paused course keeps original data and pending tasks and rejects writes without generating failure or overdue", async () => {
  await policy();
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ action: "pause", expectedSessionRevision: 0 }),
  );
  await expect(
    api.save(
      person(),
      "study",
      "study-u1",
      await command({ expectedSessionRevision: 1, expectedRevision: 1 }),
    ),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const v = await read();
  expect(v.completion.courseTasksComplete).toBe(false);
  expect(v.completion.history).toEqual([]);
  expect(v.lessons[0].preparation).toBe("drafting");
  expect(v.session).not.toHaveProperty("overdue");
});
it("L20203-RESUME explicit current generation resumes without resetting original record or inventing passing outcomes", async () => {
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ action: "pause", expectedSessionRevision: 0 }),
  );
  const before = (await read()).lessons;
  await api.save(person(), "study", "study-u1", sessionCommand("resume", 1));
  expect((await read()).session).toMatchObject({
    state: "active",
    revision: 2,
  });
  expect((await read()).lessons).toEqual(before);
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({
      expectedSessionRevision: 2,
      expectedRevision: 1,
      draft: "恢复后的明确保存",
    }),
  );
  expect((await read()).lessons[0].revision).toBe(2);
});
it("L20203-OLD-DEVICE old page cannot overwrite after pause resume even with the latest lesson revision and legacy generation omission", async () => {
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ action: "pause" }),
  );
  await api.save(person(), "study", "study-u1", sessionCommand("resume", 1));
  for (const extra of [
    { expectedSessionRevision: 0 },
    { expectedSessionRevision: 1 },
    {},
  ])
    await expect(
      api.save(
        person(),
        "study",
        "study-u1",
        await command({
          expectedRevision: 1,
          draft: "旧设备不能覆盖",
          ...extra,
        }),
      ),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await read()).lessons[0].draft).not.toBe("旧设备不能覆盖");
});
it("L20203-MULTI-SAVE independent clients interleave a shared base revision with one winner and explicit losing draft retained at caller", async () => {
  const a = await command({ draft: "设备A原始输入" }),
    b = await command({ draft: "设备B保留输入" }),
    client = createContinuation(async () => f.db);
  const results = await Promise.allSettled([
    api.save(person(), "study", "study-u1", a),
    client.save(
      { ...person(), sessionId: "other-device" },
      "study",
      "study-u1",
      b,
    ),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  const stored = (await read()).lessons[0];
  expect(["设备A原始输入", "设备B保留输入"]).toContain(stored.draft);
  expect(stored.revision).toBe(1);
  expect(b.draft).toBe("设备B保留输入");
});
it("L20203-MULTI-PAUSE two independent pages cannot both checkpoint pause under the same generation", async () => {
  const result = await Promise.allSettled([
    api.save(
      person(),
      "study",
      "study-u1",
      await command({ action: "pause", draft: "A" }),
    ),
    createContinuation(async () => f.db).save(
      person(),
      "study",
      "study-u1",
      await command({ action: "pause", draft: "B" }),
    ),
  ]);
  expect(result.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect((await read()).session?.revision).toBe(1);
  expect((await read()).lessons[0].revision).toBe(1);
});
it("L20203-REPLAY receipt replay after later saves pause and resume acknowledges original without enacting it again", async () => {
  const p = await command();
  const first = await api.save(person(), "study", "study-u1", p);
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ expectedRevision: 1, draft: "新记录" }),
  );
  await api.save(person(), "study", "study-u1", sessionCommand("pause", 0));
  await api.save(person(), "study", "study-u1", sessionCommand("resume", 1));
  const again = await api.save(person(), "study", "study-u1", p);
  expect(again.replayed).toBe(true);
  expect(again.revision).toBe(first.revision);
  expect((await read()).session?.revision).toBe(2);
  expect((await read()).lessons[0].draft).toBe("新记录");
});
it("L20203-PAUSE-REPLAY old pause acknowledgement cannot pause a resumed course or overwrite a newer draft", async () => {
  const pause = await command({ action: "pause" });
  await api.save(person(), "study", "study-u1", pause);
  await api.save(person(), "study", "study-u1", sessionCommand("resume", 1));
  await api.save(person(), "study", "study-u1", pause);
  expect((await read()).session).toMatchObject({
    state: "active",
    revision: 2,
  });
  expect((await read()).lessons[0].revision).toBe(1);
});
it("L20203-QUERY read-only original request lookup returns applied or not-found without resending or exposing raw drafts", async () => {
  const p = await command();
  expect(
    (await api.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("not_found");
  await api.save(person(), "study", "study-u1", p);
  const ack = await api.request(person(), "study", "study-u1", p.requestId);
  expect(ack.status).toBe("applied");
  expect(JSON.stringify(ack)).not.toContain(p.draft);
  expect(
    (await f.pg.query("SELECT * FROM learn_lesson_continuations")).rows,
  ).toHaveLength(1);
});
it("L20203-UNKNOWN-CONTENT known committed request remains queryable after content correction while new writes still need current validation", async () => {
  const p = await command();
  await api.save(person(), "study", "study-u1", p);
  await f.pg.exec(
    "UPDATE learn_content_items SET body='corrected'WHERE id='study.text.body'",
  );
  expect(
    (await api.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("applied");
  expect((await api.save(person(), "study", "study-u1", p)).replayed).toBe(
    true,
  );
  await expect(
    api.save(person(), "study", "study-u1", {
      ...p,
      requestId: randomUUID(),
      expectedRevision: 1,
    }),
  ).rejects.toThrow();
});
it("L20203-IDENTITY request UUID remains reserved across changed payload action and another owner authorization", async () => {
  const p = await command();
  await api.save(person(), "study", "study-u1", p);
  for (const x of [
    { ...p, draft: "changed" },
    { ...sessionCommand("pause", 0), requestId: p.requestId },
  ])
    await expect(
      api.save(person(), "study", "study-u1", x),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    api.request(person("u2"), "study", "study-u1", p.requestId),
  ).rejects.toThrow();
  expect(
    (await api.request(person("u2"), "study", "study-u2", p.requestId)).status,
  ).toBe("not_found");
});
it("L20203-ROLLBACK failed checkpoint never leaves a paused session or partial receipt and original request can be fixed only with new identity", async () => {
  const p = await command({ action: "pause", expectedRevision: 9 });
  await expect(api.save(person(), "study", "study-u1", p)).rejects.toThrow();
  expect((await read()).session?.revision).toBe(0);
  expect((await read()).lessons).toEqual([]);
  expect(
    (await api.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("not_found");
  await api.save(person(), "study", "study-u1", {
    ...p,
    requestId: randomUUID(),
    expectedRevision: 0,
  });
  expect((await read()).session?.state).toBe("paused");
});
it("L20203-VALIDATION only explicit valid transitions with bounded generation and strict fields are accepted", async () => {
  for (const p of [
    { ...sessionCommand("resume", 0) },
    { ...sessionCommand("pause", -1) },
    { ...sessionCommand("pause", 0), owner: "u2" },
    { ...sessionCommand("pause", 0), passed: true },
    { ...sessionCommand("pause", 0), action: "reset" },
    { ...sessionCommand("pause", 0), expectedSessionRevision: 0.1 },
  ])
    await expect(api.save(person(), "study", "study-u1", p)).rejects.toThrow();
  expect(
    continuationSessionCommandSchema.safeParse(await command()).success,
  ).toBe(true);
});
it("L20203-RIGHTS current revoked expired and other delivery authorization cannot resume or read original acknowledgements", async () => {
  const p = await command({ action: "pause" });
  await api.save(person(), "study", "study-u1", p);
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
  );
  await expect(
    api.save(person(), "study", "study-u1", sessionCommand("resume", 1)),
  ).rejects.toThrow();
  await expect(
    api.request(person(), "study", "study-u1", p.requestId),
  ).rejects.toThrow();
  expect(
    (await accountData(f.db, person(), true)).continuationSessions,
  ).toMatchObject([{ state: "paused", revision: 1 }]);
});
it("L20203-RESULT pause resume never retracts current typed results or synthesizes failure retest or course completion", async () => {
  await policy();
  await record("submission");
  const before = (await read()).completion;
  await api.save(person(), "study", "study-u1", sessionCommand("pause", 0));
  await api.save(person(), "study", "study-u1", sessionCommand("resume", 1));
  expect((await read()).completion).toEqual(before);
  expect(
    (
      await f.pg.query<{ enrollment_id: string }>(
        "SELECT * FROM learn_task_outcomes",
      )
    ).rows.every((x) => x.enrollment_id !== "study-u1"),
  ).toBe(true);
});
it("L20203-EXPORT account export includes own pause lifecycle after course loss but never another owner", async () => {
  await api.save(person(), "study", "study-u1", sessionCommand("pause", 0));
  expect(
    (await accountData(f.db, person(), true)).continuationSessions?.[0]
      .revision,
  ).toBe(1);
  expect(
    (await accountData(f.db, person("u2"), true)).continuationSessions,
  ).toEqual([]);
  expect(
    (await accountData(f.db, person())).continuationSessions,
  ).toBeUndefined();
});
it("L20203-ERASE account erasure removes lifecycle and clears acknowledged response hashes without retaining private drafts in security journal", async () => {
  const p = await command({ action: "pause" });
  await api.save(person(), "study", "study-u1", p);
  expect(
    JSON.stringify(
      (
        await f.pg.query(
          "SELECT event FROM learn_security_journal WHERE event->>'table'='learn_continuation_requests'",
        )
      ).rows,
    ),
  ).not.toContain(p.draft);
  await f.pg.query("SELECT public.learn_purge_person('u1')");
  expect(
    (await f.pg.query("SELECT * FROM learn_continuation_sessions")).rows,
  ).toEqual([]);
  expect(
    (
      await f.pg.query<{ response: unknown }>(
        "SELECT response FROM learn_continuation_requests",
      )
    ).rows.every((x) => JSON.stringify(x.response) === "{}"),
  ).toBe(true);
});
it("L20203-FORWARD repeated SQL022 preserves lifecycle and acknowledgements while legacy save is never regranted by permission script", async () => {
  const p = await command({ action: "pause" });
  await api.save(person(), "study", "study-u1", p);
  const before = await read();
  await f.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/022-continuation-recovery.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(await read()).toEqual(before);
  expect(
    (await api.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("applied");
});
it("L20203-SQL actual least-privilege Web connection can pause and query but old raw writer helpers and Worker transitions are denied", async () => {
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
  const client = createContinuation(async () => web),
    p = await command({ action: "pause" });
  await client.save(person(), "study", "study-u1", p);
  expect(
    (await client.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("applied");
  for (const q of [
    "SELECT public.learn_continuation_save('study','study-u1','{}')",
    "UPDATE learn_continuation_sessions SET state='active'",
  ])
    await expect(
      web.withIdentity(person(), "learner", (c) => c.query(q)),
    ).rejects.toThrow();
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query("SET LOCAL ROLE learn_worker_runtime");
      return c.query(
        "SELECT public.learn_continuation_command('study','study-u1','{}')",
      );
    }),
  ).rejects.toThrow();
});
it("L20203-HTTP original lookup is authenticated no-store read-only with exact owner enrollment query and current CSRF for transition", async () => {
  const config = readConfig({
      LEARN_ADAPTER_MODE: "fixture",
      LEARN_ORIGIN: "http://127.0.0.1:3020",
    }),
    authority = createFixtureAuthority(),
    runtime = createRuntime(config, authority, fetch, async () => f.db),
    cookie = "zr_xyz_session=" + authority.login("u1"),
    p = await command(),
    base = config.origin + "/api/learner/courses/study/continuation",
    url = base + "/requests/" + p.requestId + "?enrollmentId=study-u1";
  await api.save(person(), "study", "study-u1", p);
  const get = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(get.status).toBe(200);
  expect((await get.json()).data.status).toBe("applied");
  expect(get.headers.get("cache-control")).toContain("no-store");
  expect((await runtime.api(new Request(url))).status).toBe(401);
  expect(
    (
      await runtime.api(
        new Request(url, { method: "POST", headers: { cookie } }),
      )
    ).status,
  ).toBe(405);
  expect(
    (await runtime.api(new Request(url + "&owner=u2", { headers: { cookie } })))
      .status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(base + "?enrollmentId=study-u1", {
          method: "POST",
          headers: {
            cookie,
            origin: config.origin,
            "content-type": "application/json",
            "x-csrf-token": "bad",
          },
          body: JSON.stringify(sessionCommand("pause", 0)),
        }),
      )
    ).status,
  ).toBe(403);
});
it("L20203-RESTART actual disk close reopen retains paused state original draft and exact request lookup before fresh login resumes", async () => {
  const previous = f,
    previousApi = api,
    previousObjects = objects,
    dir = await mkdtemp(path.join(tmpdir(), "learn-pause-"));
  let store: Awaited<ReturnType<typeof fixture>> | undefined;
  try {
    store = await fixture(dir);
    f = store;
    await reset(f.pg);
    objects = (await seedStudy(f)).objects;
    api = createContinuation(async () => f.db);
    await maps();
    await publish();
    const p = await command({ action: "pause" });
    await api.save(person(), "study", "study-u1", p);
    const before = await read();
    await store.pg.close();
    store = await fixture(dir, false);
    f = store;
    expect(await read()).toEqual(before);
    expect(
      (
        await api.request(
          { ...person(), sessionId: "fresh" },
          "study",
          "study-u1",
          p.requestId,
        )
      ).status,
    ).toBe("applied");
    await api.save(
      { ...person(), sessionId: "fresh" },
      "study",
      "study-u1",
      sessionCommand("resume", 1),
    );
    expect((await read()).lessons).toEqual(before.lessons);
  } finally {
    await store?.pg.close();
    f = previous;
    api = previousApi;
    objects = previousObjects;
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
it("L20203-TRANSACTION injected transaction failure rolls back checkpoint lifecycle and receipt and exact retry recovers once", async () => {
  const p = await command({ action: "pause" });
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query(
        "SELECT public.learn_continuation_command('study','study-u1',$1::jsonb)",
        [JSON.stringify({ ...p, expectedSessionRevision: 0 })],
      );
      throw Error("injected commit failure");
    }),
  ).rejects.toThrow();
  expect((await read()).lessons).toEqual([]);
  expect((await read()).session?.revision).toBe(0);
  expect(
    (await api.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("not_found");
  await api.save(person(), "study", "study-u1", p);
  expect((await read()).session?.revision).toBe(1);
});
it("L20203-PRIVACY-REPLAY purged account event clears restored paused lifecycle and acknowledges no private content", async () => {
  await api.save(
    person(),
    "study",
    "study-u1",
    await command({ action: "pause" }),
  );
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
    (await f.pg.query("SELECT * FROM learn_continuation_sessions")).rows,
  ).toEqual([]);
  expect(
    (await f.pg.query("SELECT * FROM learn_lesson_continuations")).rows,
  ).toEqual([]);
  await expect(read()).rejects.toThrow();
});
it("L20203-LEGACY pre-session accepted save receipt is never re-executed by a reused identity after the upgrade", async () => {
  const p = await command();
  await f.db.withIdentity(person(), "learner", (c) =>
    c.query(
      "SELECT public.learn_continuation_save('study','study-u1',$1::jsonb)",
      [JSON.stringify(p)],
    ),
  );
  await expect(
    api.save(person(), "study", "study-u1", p),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await read()).lessons[0].revision).toBe(1);
  expect(
    (await api.request(person(), "study", "study-u1", p.requestId)).status,
  ).toBe("applied");
});
it("L20203-RUNNER current subtask and complete F02 collect all exact assertions and later F03 and real stages stay closed", async () => {
  const m = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(m.selectSuite("F", "L2-F02-03").assertions).toContain(
    "L20203-RESTART",
  );
  const all = m.selectSuite("F", "L2-F02");
  for (const id of ["L20201-MINIMAL", "L20202-RETEST", "L20203-PAUSE"])
    expect(all.assertions).toContain(id);
  expect(() => m.selectSuite("F", "L2-F04-01")).toThrow();
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => m.selectSuite(stage, "L2-F02")).toThrow();
});
