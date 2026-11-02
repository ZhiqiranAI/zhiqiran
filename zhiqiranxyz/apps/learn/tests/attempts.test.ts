import { beforeAll, beforeEach, afterAll, afterEach, it, expect } from "vitest";
import { randomUUID, createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture, reset, person } from "./platform-fixture";
import { seedStudy, manifestFor, studyContext } from "./study-fixture";
import graphInput from "../content/fixtures/study-media/prerequisites.json";
import { prerequisiteGraphSchema } from "../../../packages/core/src/courses/prerequisites";
import { createStudy } from "../src/server/study.server";
import { createPrerequisites } from "../src/server/prerequisites.server";
import { createAttempts } from "../src/server/attempts.server";
import {
  fixtureDeliveryObjects,
  type DeliveryObjects,
} from "../src/server/delivery-objects.server";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { accountData } from "../src/server/operations.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
let f: Awaited<ReturnType<typeof fixture>>,
  api: ReturnType<typeof createAttempts>,
  objects: DeliveryObjects,
  dir: string,
  databaseDir: string;
const assistance = { ...EMPTY_ASSISTANCE, toolsUsed: "无", elapsedMinutes: 12 };
beforeAll(async () => {
  databaseDir = await mkdtemp(path.join(tmpdir(), "learn-attempt-db-"));
  f = await fixture(databaseDir);
}, 20000);
afterAll(async () => {
  await f.pg.close();
  await rm(databaseDir, { recursive: true, force: true });
});
beforeEach(async () => {
  await reset(f.pg);
  const seed = await seedStudy(f);
  const study = createStudy(
    async () => f.db,
    async () => seed.objects,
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
  const prereq = createPrerequisites(async () => f.db),
    a = await prereq.admin(person("manager"), "study");
  const graph = prerequisiteGraphSchema.parse(structuredClone(graphInput));
  // All three entry types reachable without fabricating a rule pass.
  graph.tasks.forEach((t) => {
    t.requires = [];
    t.entryLessonId = "study.text";
    t.requiredBlockIds = ["study.text.body"];
  });
  graph.lessonGates = [];
  await prereq.save(person("manager"), "study", {
    expectedRevision: a.offerings[0].revision,
    expectedSourceDigest: a.sourceDigest,
    requestId: randomUUID(),
    graph,
  });
  dir = await mkdtemp(path.join(tmpdir(), "learn-attempt-"));
  objects = fixtureDeliveryObjects(dir);
  api = createAttempts(
    async () => f.db,
    async () => objects,
  );
});
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});
async function creation(task = "study.submit") {
  const v = await createPrerequisites(async () => f.db).view(
    person(),
    "study",
    studyContext,
  );
  return {
    action: "create",
    requestId: randomUUID(),
    goalId: "g1",
    enrollmentId: "study-u1",
    subjectId: "study",
    taskId: task,
    graphFingerprint: v.fingerprint!,
  };
}
async function start(task = "study.submit") {
  return (await api.command(person(), null, await creation(task))).attemptId;
}
async function save(id: string, extra: Record<string, unknown> = {}) {
  const a = await api.read(person(), id);
  return api.command(person(), id, {
    action: "save",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    text: "本人原始文本\n<script>不能执行</script>",
    links: [
      { url: "https://example.invalid/result", description: "只记录，不请求" },
    ],
    assistance,
    ...extra,
  });
}
async function submit(id: string, extra: Record<string, unknown> = {}) {
  const a = await api.read(person(), id);
  return api.command(person(), id, {
    action: "submit",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    ...extra,
  });
}
const metadata = (bytes: Buffer, name = "example.py") => ({
  name,
  size: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
});
async function reserve(
  id: string,
  bytes = Buffer.from('print("inert source")'),
  name = "example.py",
) {
  const a = await api.read(person(), id);
  return (
    await api.command(person(), id, {
      action: "reserve",
      requestId: randomUUID(),
      expectedRevision: a.revision,
      file: metadata(bytes, name),
    })
  ).fileId!;
}
const stream = (bytes: Buffer) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new Uint8Array(bytes));
      c.close();
    },
  });
it("L20301-SNAPSHOT creation freezes owned goal, task, rubric, assistance and material digests without trusting client snapshots", async () => {
  const id = await start(),
    a = await api.read(person(), id);
  expect(a.state).toBe("draft");
  expect(a.snapshot?.goal.objective).toBe("private goal");
  expect(a.snapshot?.materialDigests[0].id).toBe("study.text.body");
  expect(a.snapshot?.allowedAssistance).toBeTruthy();
  await f.pg.exec(
    "UPDATE learn_goals SET objective='new goal',revision=revision+1 WHERE id='g1'",
  );
  expect((await api.read(person(), id)).snapshot?.goal.objective).toBe(
    "private goal",
  );
  await expect(
    api.command(person(), null, {
      ...(await creation()),
      snapshot: { goal: "forged" },
    }),
  ).rejects.toThrow("INVALID_ATTEMPT");
});
it("L20301-OWNERSHIP create/read/save/file/index reject other owners and enrollment contexts including expired creation", async () => {
  const id = await start();
  await expect(api.read(person("u2"), id)).rejects.toThrow();
  expect((await api.index(person("u2"))).attempts).toEqual([]);
  for (const extra of [
    { goalId: "g2" },
    { enrollmentId: "study-u2" },
    { enrollmentId: "ec1" },
  ])
    await expect(
      api.command(person(), null, { ...(await creation()), ...extra }),
    ).rejects.toThrow();
  const expiredCommand = await creation();
  await f.pg.exec(
    "UPDATE learn_enrollments SET valid_from='1999-01-01',valid_until='2000-01-01'WHERE id='study-u1'",
  );
  await expect(api.command(person(), null, expiredCommand)).rejects.toThrow();
  expect((await api.read(person(), id)).canWrite).toBe(false);
});
it("L20301-DRAFT exact original text, annotated links, source and actual assistance survive a new service instance and export", async () => {
  const id = await start();
  await save(id, {
    assistance: {
      ...assistance,
      aiUsed: true,
      helpNotes: "AI仅给结构",
      sourceKind: "tool_output",
    },
  });
  const reopened = createAttempts(
      async () => f.db,
      async () => objects,
    ),
    a = await reopened.read(person(), id);
  expect(a.text).toContain("<script>不能执行</script>");
  expect(a.assistance.helpNotes).toBe("AI仅给结构");
  expect(a.links[0].description).toBe("只记录，不请求");
  const out = await accountData(f.db, person(), true);
  expect(out.attempts?.[0].text).toBe(a.text);
  expect(JSON.stringify(out)).not.toContain("objectKey");
});
it("L20301-CAS stale saves cannot overwrite original drafts and identical request replay has one effect", async () => {
  const cmd = await creation(),
    one = await api.command(person(), null, cmd),
    again = await api.command(person(), null, cmd);
  expect(again.attemptId).toBe(one.attemptId);
  expect(again.replayed).toBe(true);
  await expect(
    api.command(person(), null, { ...cmd, goalId: "g2" }),
  ).rejects.toThrow();
  const p = {
    action: "save",
    requestId: randomUUID(),
    expectedRevision: 1,
    text: "first",
    links: [],
    assistance,
  };
  await api.command(person(), one.attemptId, p);
  expect((await api.command(person(), one.attemptId, p)).replayed).toBe(true);
  await expect(
    api.command(person(), one.attemptId, {
      ...p,
      requestId: randomUUID(),
      text: "stale",
    }),
  ).rejects.toThrow();
  expect((await api.read(person(), one.attemptId)).text).toBe("first");
});
it("L20301-SUBMIT submission is immutable, explicit, idempotent and produces only the submission-kind receipt", async () => {
  const id = await start();
  await save(id);
  const a = await api.read(person(), id),
    p = {
      action: "submit",
      requestId: randomUUID(),
      expectedRevision: a.revision,
      confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    };
  await api.command(person(), id, p);
  await api.command(person(), id, p);
  const done = await api.read(person(), id);
  expect(done.state).toBe("submitted");
  expect(done.evidenceDigest).toMatch(/^[a-f0-9]{64}$/);
  expect(done.decision).toBe("submitted");
  expect(done.canWrite).toBe(false);
  await expect(save(id)).rejects.toThrow();
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_prerequisite_receipts WHERE evidence_id=$1",
        [id],
      )
    ).rows,
  ).toHaveLength(1);
});
it("L20301-DECISION real deterministic rule results remain distinct from pending mentor confirmation", async () => {
  for (const kind of ["rule", "mentor"]) {
    const id = await start("study." + kind);
    await save(id);
    await submit(id);
    expect((await api.read(person(), id)).decision).toBe(
      kind === "rule" ? "failed" : "pending_mentor",
    );
  }
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toHaveLength(1);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_task_outcomes WHERE enrollment_id='study-u1'",
      )
    ).rows,
  ).toEqual([]);
});
it("L20301-INCOMPLETE empty or link-only submission and missing actual assistance cannot be acknowledged as submitted", async () => {
  const id = await start();
  await expect(submit(id)).rejects.toThrow();
  await save(id, { text: "" });
  await expect(submit(id)).rejects.toThrow();
  await save(id, { assistance: EMPTY_ASSISTANCE });
  await expect(submit(id)).rejects.toThrow();
  await save(id, {
    assistance: { ...assistance, aiUsed: true, helpNotes: "" },
  });
  await expect(submit(id)).rejects.toThrow();
  expect((await api.read(person(), id)).state).toBe("draft");
});
it("L20301-FILE private verified original source upload and forced original retrieval never execute source", async () => {
  const id = await start(),
    bytes = Buffer.from(
      'import {writeFileSync} from "node:fs";writeFileSync(' +
        JSON.stringify(path.join(dir, "executed-sentinel")) +
        ',"executed")',
    ),
    fid = await reserve(id, bytes, "example.js");
  await api.upload(person(), id, fid, stream(bytes));
  const a = await api.read(person(), id);
  expect(a.files[0].state).toBe("ready");
  expect((await api.download(person(), id, fid)).bytes).toEqual(bytes);
  await expect(readFile(path.join(dir, "executed-sentinel"))).rejects.toThrow();
  expect(JSON.stringify(a)).not.toContain("objectKey");
  await expect(api.download(person("u2"), id, fid)).rejects.toThrow();
  await save(id, { text: "" });
  await submit(id);
  expect((await api.read(person(), id)).state).toBe("submitted");
});
it("L20301-UPLOAD pending, failed, uploading or removed file slots cannot fake a saved submission", async () => {
  const id = await start(),
    bytes = Buffer.from("hello"),
    fid = await reserve(id, bytes);
  await save(id);
  await expect(submit(id)).rejects.toThrow();
  await expect(
    api.upload(person(), id, fid, stream(Buffer.from("wrong"))),
  ).rejects.toThrow();
  expect((await api.read(person(), id)).files[0].state).toBe("failed");
  await expect(submit(id)).rejects.toThrow();
  const a = await api.read(person(), id);
  await api.command(person(), id, {
    action: "remove",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    fileId: fid,
  });
  await expect(api.download(person(), id, fid)).rejects.toThrow();
  await submit(id);
});
it("L20301-LEASE interrupted uploads require explicit reset and an old finish cannot attach to a new lease", async () => {
  const id = await start(),
    fid = await reserve(id);
  const call = (action: string, lease: string | null = null) =>
    f.db.withIdentity(
      person(),
      "learner",
      async (c) =>
        (
          await c.query<{ data: { lease: string; objectKey: string } }>(
            "SELECT public.learn_attempt_file($1,$2,$3,$4)data",
            [id, fid, action, lease],
          )
        ).rows[0].data,
    );
  const one = await call("begin");
  await expect(call("begin")).rejects.toThrow();
  let a = await api.read(person(), id);
  await api.command(person(), id, {
    action: "reset",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    fileId: fid,
  });
  const two = await call("begin");
  expect(two.objectKey).not.toBe(one.objectKey);
  await expect(call("finish", one.lease)).rejects.toThrow();
  expect((await api.read(person(), id)).files[0].state).toBe("uploading");
});
it("L20301-STORAGE failed private object writes never become ready and known bytes are reverified before submit", async () => {
  const id = await start(),
    bytes = Buffer.from("original"),
    fid = await reserve(id, bytes),
    bad = createAttempts(
      async () => f.db,
      async () => ({
        ...objects,
        putObject: async () => {
          throw Error("injected storage failure");
        },
      }),
    );
  await expect(bad.upload(person(), id, fid, stream(bytes))).rejects.toThrow();
  expect((await api.read(person(), id)).files[0].state).toBe("failed");
  const a = await api.read(person(), id);
  await api.command(person(), id, {
    action: "reset",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    fileId: fid,
  });
  await api.upload(person(), id, fid, stream(bytes));
  await save(id);
  const corrupt = createAttempts(
    async () => f.db,
    async () => ({
      ...objects,
      getObjectStream: async () => ({
        stream: (await import("node:stream")).Readable.from(
          Buffer.from("tampered"),
        ),
      }),
    }),
  );
  await expect(
    corrupt.command(person(), id, {
      action: "submit",
      requestId: randomUUID(),
      expectedRevision: (await api.read(person(), id)).revision,
      confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    }),
  ).rejects.toThrow();
  expect((await api.read(person(), id)).state).toBe("draft");
});
it("L20301-BUDGET actual 20 MiB file is accepted while aggregate 100 MiB counts reserved bytes plus metadata", async () => {
  const id = await start(),
    bytes = Buffer.alloc(20 * 1024 * 1024, 97),
    fid = await reserve(id, bytes, "large.txt");
  await api.upload(person(), id, fid, stream(bytes));
  expect((await api.read(person(), id)).files[0].size).toBe(bytes.length);
  for (let n = 0; n < 3; n++) await reserve(id, bytes, "large" + n + ".txt");
  await expect(reserve(id, bytes, "fifth.txt")).rejects.toThrow();
  await expect(
    api.command(person(), id, {
      action: "reserve",
      requestId: randomUUID(),
      expectedRevision: (await api.read(person(), id)).revision,
      file: {
        name: "too-large.txt",
        size: bytes.length + 1,
        sha256: "a".repeat(64),
      },
    }),
  ).rejects.toThrow();
}, 20000);
it("L20301-CONTENT held or revoked task inputs mask snapshots and block submit without destroying own saved original", async () => {
  const id = await start();
  await save(id);
  await f.pg.exec(
    "UPDATE learn_content_items SET body='changed',body_digest='v2'WHERE id='study.text.body'",
  );
  const a = await api.read(person(), id);
  expect(a.snapshotRestricted).toBe(true);
  expect(a.snapshot).toBeNull();
  expect(a.text).toContain("本人原始文本");
  await expect(submit(id)).rejects.toThrow();
  await save(id, { text: "still own editable draft" });
  expect((await api.read(person(), id)).text).toBe("still own editable draft");
});
it("L20301-PRIVACY closed account stops immediately and purge/recovery clears originals and schedules private object deletion", async () => {
  const id = await start(),
    bytes = Buffer.from("private"),
    fid = await reserve(id, bytes);
  await api.upload(person(), id, fid, stream(bytes));
  await save(id);
  const hash = (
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
              identityHash: hash,
              targetHash: hash,
              kind: "account",
              purgeAt: "2000-01-01T00:00:00Z",
              state: "purged",
            },
          },
        },
      ],
    }),
  ]);
  await expect(api.read(person(), id)).rejects.toThrow();
  const raw = (
    await f.pg.query<{ text_body: string; snapshot: object }>(
      "SELECT text_body,snapshot FROM learn_attempts WHERE id=$1",
      [id],
    )
  ).rows[0];
  expect(raw.text_body).toBe("");
  expect(raw.snapshot).toEqual({});
  expect(
    JSON.stringify(
      (await f.pg.query("SELECT * FROM learn_attempt_commands")).rows,
    ),
  ).not.toContain("private");
  expect(
    (await f.pg.query("SELECT * FROM learn_personal_purge_objects")).rows
      .length,
  ).toBeGreaterThan(0);
});
it("L20301-SQL least privilege Web permits bounded attempts while Worker, table writes and raw result producers remain denied", async () => {
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime;",
  );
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
    }),
    client = createAttempts(
      async () => web,
      async () => objects,
    );
  const id = (await client.command(person(), null, await creation())).attemptId;
  expect((await client.read(person(), id)).state).toBe("draft");
  for (const sql of [
    "UPDATE learn_attempts SET text_body='forged'",
    "SELECT public.learn_record_submission_result('{}')",
    "SELECT public.learn_record_rule_result('{}')",
  ])
    await expect(
      web.withIdentity(person(), "learner", (c) => c.query(sql)),
    ).rejects.toThrow();
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query("SET LOCAL ROLE learn_worker_runtime");
      return c.query("SELECT public.learn_attempt_read($1)", [id]);
    }),
  ).rejects.toThrow();
  await f.pg.exec(
    "DROP OWNED BY learn_web_runtime; DROP OWNED BY learn_worker_runtime; DROP ROLE learn_web_runtime; DROP ROLE learn_worker_runtime;",
  );
});
it("L20301-HTTP CSRF, strict DTO, actual body limits, private attachments and cross-owner routes fail closed", async () => {
  const config = readConfig({
      LEARN_ADAPTER_MODE: "fixture",
      LEARN_ORIGIN: "http://127.0.0.1:3020",
    }),
    authority = createFixtureAuthority(),
    runtime = createRuntime(
      config,
      authority,
      fetch,
      async () => f.db,
      undefined,
      async () => objects,
    ),
    cookie = "zr_xyz_session=" + authority.login("u1"),
    root = "http://127.0.0.1:3020/api/personal/attempts";
  const index = await runtime.api(new Request(root, { headers: { cookie } })),
    csrf = (await index.json()).data.csrfToken;
  expect(index.status).toBe(200);
  expect(index.headers.get("cache-control")).toContain("no-store");
  expect((await runtime.api(new Request(root))).status).toBe(401);
  const id = await start(),
    url = root + "/" + id,
    p = {
      action: "save",
      requestId: randomUUID(),
      expectedRevision: 1,
      text: "HTTP original",
      links: [],
      assistance,
    };
  const post = (body: string, token = csrf) =>
    runtime.api(
      new Request(url, {
        method: "POST",
        headers: {
          cookie,
          origin: "http://127.0.0.1:3020",
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        body,
      }),
    );
  expect((await post(JSON.stringify(p), "bad")).status).toBe(403);
  expect((await post(JSON.stringify({ ...p, ownerId: "u2" }))).status).toBe(
    400,
  );
  expect((await post("x".repeat(512001))).status).toBe(400);
  expect((await post(JSON.stringify(p))).status).toBe(200);
  expect(
    (
      await runtime.api(
        new Request(url, {
          headers: { cookie: "zr_xyz_session=" + authority.login("u2") },
        }),
      )
    ).status,
  ).toBe(403);
  const bytes = Buffer.from("private HTTP file"),
    fid = await reserve(id, bytes, "original.txt"),
    fileUrl = url + "/files/" + fid;
  const put = (body: Buffer) =>
    runtime.api(
      new Request(fileUrl, {
        method: "PUT",
        headers: {
          cookie,
          origin: "http://127.0.0.1:3020",
          "Content-Type": "application/octet-stream",
          "X-CSRF-Token": csrf,
        },
        body: new Uint8Array(body),
      }),
    );
  expect((await put(bytes)).status).toBe(200);
  const download = await runtime.api(
    new Request(fileUrl, { headers: { cookie } }),
  );
  expect(download.status).toBe(200);
  expect(download.headers.get("content-disposition")).toContain("attachment");
  expect(download.headers.get("content-security-policy")).toContain("sandbox");
  expect(download.headers.get("x-content-type-options")).toBe("nosniff");
  expect(await download.text()).toBe(bytes.toString());
  expect(
    (
      await runtime.api(
        new Request(fileUrl, { headers: { cookie, range: "bytes=0-1" } }),
      )
    ).status,
  ).toBe(416);
  expect(
    (
      await runtime.api(
        new Request(fileUrl, { method: "HEAD", headers: { cookie } }),
      )
    ).headers.get("content-length"),
  ).toBe(String(bytes.length));
});

it("L20301-RESTART real disk database close and reopen retains original snapshot draft and verified file bytes", async () => {
  const id = await start(),
    bytes = Buffer.from("persisted file"),
    fid = await reserve(id, bytes, "persisted.txt");
  await api.upload(person(), id, fid, stream(bytes));
  await save(id);
  const before = await api.read(person(), id);
  await f.pg.close();
  f = await fixture(databaseDir, false);
  const after = await api.read(person(), id);
  expect(after).toEqual(before);
  expect((await api.download(person(), id, fid)).bytes).toEqual(bytes);
});
it("L20301-ROLLBACK no partial immutable submission or outcome survives a failed transaction and malformed SQL facades are denied", async () => {
  const id = await start();
  await save(id);
  const a = await api.read(person(), id),
    p = {
      action: "submit",
      requestId: randomUUID(),
      expectedRevision: a.revision,
      confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    };
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query("SELECT public.learn_attempt_command($1,$2::jsonb)", [
        id,
        JSON.stringify(p),
      ]);
      throw Error("injected rollback");
    }),
  ).rejects.toThrow();
  expect((await api.read(person(), id)).state).toBe("draft");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_prerequisite_receipts WHERE evidence_id=$1",
        [id],
      )
    ).rows,
  ).toEqual([]);
  await submit(id);
});
it("L20301-FORWARD explicit migration preserves previous enrollment goal and continuation rows with new private tables default denied", async () => {
  expect(
    (
      await f.pg.query(
        "SELECT count(*)::int n FROM learn_enrollments WHERE id='study-u1'",
      )
    ).rows[0],
  ).toEqual({ n: 1 });
  const tables = (
    await f.pg.query<{ relname: string; relrowsecurity: boolean }>(
      "SELECT relname,relrowsecurity FROM pg_class WHERE relname IN('learn_attempts','learn_attempt_files','learn_attempt_commands')",
    )
  ).rows;
  expect(tables).toHaveLength(3);
  expect(tables.every((t) => t.relrowsecurity)).toBe(true);
  expect(
    (
      await f.pg.query<{ allowed: boolean }>(
        "SELECT has_function_privilege('public','public.learn_attempt_command(text,jsonb)','EXECUTE')allowed",
      )
    ).rows[0].allowed,
  ).toBe(false);
});
it("L20301-COLLECTOR verified attachments remain referenced and account closure immediately denies all owned reads", async () => {
  const id = await start(),
    fid = await reserve(id, Buffer.from("private retained"), "retained.txt");
  await api.upload(person(), id, fid, stream(Buffer.from("private retained")));
  const key = (
    await f.pg.query<{ object_key: string }>(
      "SELECT object_key FROM learn_attempt_files WHERE id=$1",
      [fid],
    )
  ).rows[0].object_key;
  await f.pg.exec(
    "UPDATE learn_storage_registration SET created_at='2000-01-01'",
  );
  expect(
    (
      await f.pg.query<{ data: unknown }>(
        "SELECT public.learn_prepare_object_collection($1,$2)data",
        [key, randomUUID()],
      )
    ).rows[0].data,
  ).toBeNull();
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  await expect(api.read(person(), id)).rejects.toThrow();
  await expect(api.download(person(), id, fid)).rejects.toThrow();
});
it("L20301-RUNNER only this F03 subtask is executable with exact full F02 predecessor and no full package or future task promotion", async () => {
  const { createRequire } = await import("node:module"),
    require = createRequire(import.meta.url),
    m = await import(
      /* @vite-ignore */ new URL("../scripts/stage-policy.mjs", import.meta.url)
        .href
    );
  expect(m.selectSuite("F", "L2-F03-01").assertions).toContain("L20301-BUDGET");
  for (const task of ["L2-F03-03", "L2-F03"])
    expect(() => m.selectSuite("F", task)).toThrow();
  expect(require.resolve("@electric-sql/pglite")).toBeTruthy();
  const runner = await readFile(
    new URL("../scripts/verify.mjs", import.meta.url),
    "utf8",
  );
  expect(runner).toContain("MISSING_SOURCE_BOUND_FULL_F02_PREDECESSOR");
});
it("L20301-UNKNOWN upload finish committed before a lost acknowledgement stays query-only and never deletes or resends known bytes", async () => {
  const id = await start(),
    bytes = Buffer.from("original survives unknown finish"),
    fid = await reserve(id, bytes, "unknown.txt");
  let puts = 0;
  const db = createDatabase({
    transaction: async (work) => {
      let finishing = false;
      const result = await f.pg.transaction((tx) =>
        work({
          query: async (q, args) => {
            if (q.includes("learn_attempt_file") && args?.[2] === "finish")
              finishing = true;
            return (await tx.query(q, args)) as never;
          },
        }),
      );
      if (finishing) throw Error("lost after commit");
      return result;
    },
  });
  const uncertain = createAttempts(
    async () => db,
    async () => ({
      ...objects,
      putObject: async (...args) => {
        puts++;
        return objects.putObject(...args);
      },
    }),
  );
  await expect(
    uncertain.upload(person(), id, fid, stream(bytes)),
  ).rejects.toThrow();
  expect(puts).toBe(1);
  expect((await api.read(person(), id)).files[0].state).toBe("ready");
  expect((await api.download(person(), id, fid)).bytes).toEqual(bytes);
  await expect(api.upload(person(), id, fid, stream(bytes))).rejects.toThrow();
  expect(puts).toBe(1);
});
const personalCreation = () => ({
  action: "create_personal",
  requestId: randomUUID(),
  goalId: "g1",
  instructions: "自行核对虚构数据",
  requirements: "本人原始核对表",
  rubric: "说明输入和限制",
  allowedAssistance: "可用编辑器，须说明AI帮助",
});
it("L20301-PERSONAL independent goal creates a real personal attempt without enrollment task template or fabricated course outcome", async () => {
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE user_id='u1'",
  );
  const id = (await api.command(person(), null, personalCreation())).attemptId;
  await save(id);
  const b = Buffer.from("independent original"),
    fid = await reserve(id, b, "personal.txt");
  await api.upload(person(), id, fid, stream(b));
  await submit(id);
  const a = await api.read(person(), id);
  expect(a.enrollmentId).toBeNull();
  expect(a.subjectId).toBeNull();
  expect(a.taskId).toBeNull();
  expect(a.snapshot?.allowedAssistance).toBe("可用编辑器，须说明AI帮助");
  expect(a.decision).toBe("submitted");
  expect(a.snapshotRestricted).toBe(false);
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toEqual([]);
  expect((await accountData(f.db, person(), true)).attempts?.[0].text).toBe(
    a.text,
  );
});
it("L20301-PERSONAL-SNAPSHOT manual personal conditions stay fixed across goal edits and request replay while foreign goals and injected enrollment are denied", async () => {
  const p = personalCreation(),
    one = await api.command(person(), null, p);
  await f.pg.exec(
    "UPDATE learn_goals SET objective='edited objective',revision=revision+1 WHERE id='g1'",
  );
  expect((await api.command(person(), null, p)).attemptId).toBe(one.attemptId);
  const a = await api.read(person(), one.attemptId);
  expect(a.snapshot?.goal.objective).toBe("private goal");
  expect(a.snapshot?.rubric).toBe("说明输入和限制");
  await expect(
    api.command(person(), null, { ...personalCreation(), goalId: "g2" }),
  ).rejects.toThrow();
  await expect(
    api.command(person(), null, {
      ...personalCreation(),
      enrollmentId: "study-u1",
    }),
  ).rejects.toThrow();
  await expect(
    api.command(person(), null, { ...p, rubric: "changed" }),
  ).rejects.toThrow();
});
it("L20301-PERSONAL-PRIVACY original personal drafts obey goal soft deletion restoration and final erasure without a course", async () => {
  const id = (await api.command(person(), null, personalCreation())).attemptId;
  await save(id);
  await f.pg.exec("UPDATE learn_goals SET deleted=true WHERE id='g1'");
  await expect(api.read(person(), id)).rejects.toThrow();
  await f.pg.exec("UPDATE learn_goals SET deleted=false WHERE id='g1'");
  expect((await api.read(person(), id)).text).toContain("本人原始文本");
  await f.pg.exec(
    "UPDATE learn_goals SET objective='',deleted=true WHERE id='g1'",
  );
  expect(
    (
      await f.pg.query<{ text_body: string }>(
        "SELECT text_body FROM learn_attempts WHERE id=$1",
        [id],
      )
    ).rows[0].text_body,
  ).toBe("");
});
it("L20301-UPGRADE applying SQL023 to a populated SQL022 database retains existing goals enrollments and courses and enables personal attempts", async () => {
  const old = await fixture(undefined, false);
  try {
    const directory = new URL("../db/initialization/", import.meta.url);
    const { readdir } = await import("node:fs/promises");
    for (const name of (await readdir(directory))
      .filter((n) => /^\d{3}-.*\.sql$/.test(n) && Number(n.slice(0, 3)) <= 22)
      .sort())
      await old.pg.exec(await readFile(new URL(name, directory), "utf8"));
    await reset(old.pg);
    await seedStudy(old);
    const before = (
      await old.pg.query(
        "SELECT to_jsonb(e)data FROM learn_enrollments e ORDER BY id",
      )
    ).rows;
    const goals = (
      await old.pg.query(
        "SELECT to_jsonb(g)data FROM learn_goals g ORDER BY id",
      )
    ).rows;
    await old.pg.exec(
      await readFile(
        new URL(
          "../db/initialization/023-personal-attempts.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    expect(
      (
        await old.pg.query(
          "SELECT to_jsonb(e)data FROM learn_enrollments e ORDER BY id",
        )
      ).rows,
    ).toEqual(before);
    expect(
      (
        await old.pg.query(
          "SELECT to_jsonb(g)data FROM learn_goals g ORDER BY id",
        )
      ).rows,
    ).toEqual(goals);
    const client = createAttempts(
        async () => old.db,
        async () => objects,
      ),
      id = (await client.command(person(), null, personalCreation())).attemptId;
    expect((await client.read(person(), id)).enrollmentId).toBeNull();
  } finally {
    await old.pg.close();
  }
}, 20000);
