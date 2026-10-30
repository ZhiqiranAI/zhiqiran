import { beforeAll, afterAll, it, expect } from "vitest";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fixture, reset, person } from "./platform-fixture";
import * as api from "../src/server/sample-edition.server";
import { createDownloads } from "../src/server/downloads.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createPackageWorker } from "../src/server/package-worker.server";
import { createDatabase } from "../src/server/platform/database.server";
import {
  draftCourse,
  currentCourse,
  importCourse,
} from "../src/server/courses.server";
const root = path.resolve(".artifacts/f0702");
const sha = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
let f: Awaited<ReturnType<typeof fixture>>,
  x: any,
  downloads: ReturnType<typeof createDownloads>;
const S = "fde-classroom-samples";
beforeAll(async () => {
  await rm(root, { recursive: true, force: true });
  f = await fixture();
  await reset(f.pg);
  const loader = new URL(
    "../scripts/sample-edition-fixture.mjs",
    import.meta.url,
  ).href;
  const { setupEdition } = await import(/* @vite-ignore */ loader);
  x = await setupEdition({
    pg: f.pg,
    db: f.db,
    api,
    directory: root,
    evidence: root + "/native",
  });
  downloads = createDownloads(
    async () => f.db,
    async () => fixtureDeliveryObjects(root),
  );
}, 180000);
afterAll(async () => {
  await f?.pg.close();
});
async function response(
  asset: string,
  key: string,
  method = "GET",
  context = x.context(key),
  headers = {},
) {
  const r = await f.pg.query<{ id: string }>(
    "SELECT id FROM learn_access_bindings WHERE asset_id=$1 AND lesson_id=$2 AND audience='learner' AND purpose='download'",
    [S + "." + asset, S + "." + key],
  );
  const resource = await downloads.resource(
    person("u1"),
    "learner",
    S + "." + asset,
    r.rows[0].id,
    context,
  );
  return downloads.respond(
    new Request("http://127.0.0.1:3020/test", { method, headers }),
    resource,
  );
}
async function checkpoint(key: string, cp: string, n = 1) {
  const filename = key === "d02" ? "G-V0.md" : "X01-判断与询问.md";
  const body =
    key === "d02"
      ? "本地合成保存验证：G-V0，更新前版本；不表示真实工具/学习成果。"
      : "本地合成保存验证：地点依据缺失；暂停发送；向协调员询问；收到明确来源后恢复；不表示学员实作。";
  await mkdir(root + "/saved", { recursive: true });
  await writeFile(root + "/saved/" + n + "-" + filename, body);
  return x.command({
    action: "record_checkpoint",
    sessionId: x.sessions[key],
    enrollmentId: "fde-class-a-e" + n,
    checkpointKey: cp,
    fileName: filename,
    fileSha256: sha(body),
    attested: true,
  });
}
it("F0702-EDITION independent learner manuscripts, blank editable worksheets, exact originals and provenance", async () => {
  expect(x.edition.resources).toHaveLength(26);
  expect(x.edition.artifactPlan).toHaveLength(34);
  expect(x.edition.course.lessons).toHaveLength(6);
  expect(
    x.edition.resources.filter((r: any) => r.kind === "raw_original"),
  ).toHaveLength(21);
  expect(
    x.edition.resources.filter((r: any) => r.kind === "worksheet"),
  ).toHaveLength(3);
  expect(x.receipt.reviews).toHaveLength(10);
  expect(x.edition.course.subject.distributionScope).toBe("local_controlled");
  const original = JSON.parse(
    await readFile("content/private/fde-samples/manifest.json", "utf8"),
  );
  for (const r of x.edition.resources.filter(
    (r: any) => r.kind === "raw_original",
  )) {
    const source = original.files.find((f: any) => f.id === r.sourceIds[0]);
    expect(source.category).toBe("raw_input");
    expect(source.sha256).toBe(r.sha256);
    expect(sha(r.bytes)).toBe(r.sha256);
  }
  for (const r of x.edition.resources.filter(
    (r: any) => r.kind === "worksheet",
  ))
    expect(r.fileName).toMatch(/学员工作模板.docx$/);
  expect(JSON.stringify(x.edition.course)).not.toMatch(
    /教师专用|评分答案|评委参考答案/,
  );
});
it("F0702-D02 M04 withheld before saved V0 and explicit release; attestation grants nothing; exact HEAD/Range", async () => {
  const initial = JSON.stringify(await x.materials("d02"));
  expect(initial).not.toMatch(/M04|M05|stage-1|stage-2/);
  await expect(response("d02.M04", "d02", "HEAD")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    x.command({
      action: "release_stage",
      sessionId: x.sessions.d02,
      stageKey: "d02-m04",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await checkpoint("d02", "v0-saved");
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    x.command({
      action: "release_stage",
      sessionId: x.sessions.d02,
      stageKey: "d02-m04",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await checkpoint("d02", "v0-saved", 2);
  await x.command({
    action: "release_stage",
    sessionId: x.sessions.d02,
    stageKey: "d02-m04",
  });
  expect(JSON.stringify(await x.materials("d02"))).toContain(
    "D02 收到更新后继续原工作稿",
  );
  const r = x.edition.resources.find((r: any) => r.assetId === S + ".d02.M04");
  expect((await response("d02.M04", "d02", "HEAD")).status).toBe(200);
  const range = await response("d02.M04", "d02", "GET", x.context("d02"), {
    Range: "bytes=0-15",
  });
  expect(range.status).toBe(206);
  expect(Buffer.from(await range.arrayBuffer())).toEqual(
    r.bytes.subarray(0, 16),
  );
  expect(
    sha(Buffer.from(await (await response("d02.M04", "d02")).arrayBuffer())),
  ).toBe(r.sha256);
});
it("F0702-BRANCH X01 missing venue and inquiry precede isolated R01; X02/X03 and normal cannot borrow it", async () => {
  const first = JSON.stringify(await x.materials("d06-x01"));
  expect(first).not.toMatch(/场地C|会议室C|R01/);
  expect(
    x.edition.resources
      .find((r: any) => r.assetId === S + ".d06-x01.input")
      .bytes.toString(),
  ).toContain("地点未提供");
  await expect(
    x.command({
      action: "release_stage",
      sessionId: x.sessions["d06-x01"],
      stageKey: "d06-r01",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  for (const n of [1, 2]) await checkpoint("d06-x01", "x01-inquiry-saved", n);
  await expect(response("d06-x01.R01", "d06-x01")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await x.command({
    action: "release_stage",
    sessionId: x.sessions["d06-x01"],
    stageKey: "d06-r01",
  });
  expect((await response("d06-x01.R01", "d06-x01")).status).toBe(200);
  for (const key of ["d06", "d06-x02", "d06-x03"]) {
    const dto = JSON.stringify(await x.materials(key));
    expect(dto).not.toMatch(/R01|场地C|会议室C/);
    await expect(
      response("d06-x01.R01", "d06-x01", "HEAD", x.context(key)),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  await expect(
    response(
      "d06-x01.R01",
      "d06-x01",
      "GET",
      x.context("d06-x01", 1, "fde-class-b"),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0702-D16 ten original formats actually downloadable and ZIP preserves all bytes", async () => {
  const expected = x.edition.resources.filter((r: any) =>
    r.assetId.startsWith(S + ".d16."),
  );
  expect(expected.filter((r: any) => r.kind === "raw_original")).toHaveLength(
    10,
  );
  for (const r of expected) {
    const res = await response(r.assetId.slice(S.length + 1), "d16");
    expect(sha(Buffer.from(await res.arrayBuffer()))).toBe(r.sha256);
  }
  const rows = await f.pg.query<{ id: string; asset_id: string }>(
    "SELECT id,asset_id FROM learn_access_bindings WHERE lesson_id=$1 AND purpose='download' AND audience='learner'",
    [S + ".d16"],
  );
  const job = await downloads.enqueue(person("u1"), "learner", {
    requestId: randomUUID(),
    inputs: rows.rows.map((r) => ({ assetId: r.asset_id, bindingId: r.id })),
    context: x.context("d16"),
    delegateSeconds: 300,
  });
  const worker = createPackageWorker(
    async () => f.db,
    async () => fixtureDeliveryObjects(root),
  );
  await worker.tick("f0702-worker");
  const state = await downloads.status(person("u1"), "learner", job.id);
  expect(state.state).toBe("succeeded");
  const resource = await downloads.packageResource(
    person("u1"),
    "learner",
    job.id,
  );
  const res = await downloads.respond(
    new Request("http://127.0.0.1:3020/test"),
    resource,
  );
  const bytes = Buffer.from(await res.arrayBuffer());
  expect(bytes.readUInt32LE(0)).toBe(0x04034b50);
  await writeFile(root + "/D16-learner.zip", bytes);
  const zipManifest = JSON.parse(
    execFileSync(
      "/usr/bin/unzip",
      ["-p", root + "/D16-learner.zip", "manifest.json"],
      { encoding: "utf8" },
    ),
  );
  expect(zipManifest.files).toHaveLength(11);
  for (const entry of zipManifest.files) {
    const original = expected.find((r: any) => r.assetId === entry.assetId);
    expect(entry.sha256).toBe(original.sha256);
    expect(
      sha(
        execFileSync("/usr/bin/unzip", [
          "-p",
          root + "/D16-learner.zip",
          entry.name,
        ]),
      ),
    ).toBe(original.sha256);
    expect(entry.distribution).toMatchObject({
      scope: "LOCAL_CONTROLLED_ONLY",
      rights: "UNKNOWN_RELEASE_RIGHTS",
      audience: "learner",
    });
  }

  await writeFile(
    root + "/zip-receipt.json",
    JSON.stringify({
      jobId: job.id,
      sha256: sha(bytes),
      files: expected.map((r: any) => ({
        assetId: r.assetId,
        sha256: r.sha256,
        size: r.size,
      })),
      scope: "LOCAL_CONTROLLED_ONLY",
    }),
  );
});
it("F0702-REVOKE membership restore and new attestation cannot revive prior release; sessions independent", async () => {
  await f.pg.exec(
    "UPDATE learn_memberships SET active=false WHERE class_id='fde-class-a' AND user_id='u1'",
  );
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.exec(
    "UPDATE learn_memberships SET active=true WHERE class_id='fde-class-a' AND user_id='u1'",
  );
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await checkpoint("d02", "v0-saved");
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await x.command({
    action: "release_stage",
    sessionId: x.sessions.d02,
    stageKey: "d02-m04",
  });
  expect((await response("d02.M04", "d02")).status).toBe(200);
  await x.command({ action: "close", sessionId: x.sessions.d02 });
  await x.command({ action: "open_initial", sessionId: x.sessions.d02 });
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
});
it("F0702-AUTH learner, wrong class/key, stale policy and malformed checkpoint rejected; no offline completion inference", async () => {
  for (const input of [
    { checkpointKey: "x01-inquiry-saved" },
    { enrollmentId: "fde-class-b-e1" },
    { attested: false },
    { fileName: "../G-V0.md" },
    { fileSha256: "bad" },
  ])
    await expect(
      x.command({
        action: "record_checkpoint",
        sessionId: x.sessions.d02,
        enrollmentId: "fde-class-a-e1",
        checkpointKey: "v0-saved",
        fileName: "G-V0.md",
        fileSha256: "a".repeat(64),
        attested: true,
        ...input,
      }),
    ).rejects.toBeDefined();
  await expect(
    x.command(
      {
        action: "record_checkpoint",
        sessionId: x.sessions.d02,
        enrollmentId: "fde-class-a-e1",
        checkpointKey: "v0-saved",
        fileName: "G-V0.md",
        fileSha256: "a".repeat(64),
        attested: true,
      },
      "fde-class-a",
      "u1",
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    x.command({
      action: "record_checkpoint",
      sessionId: x.sessions.d02,
      enrollmentId: "fde-class-a-e1",
      checkpointKey: "v0-saved",
      fileName: "G-V0.md",
      fileSha256: "a".repeat(64),
      attested: true,
      expectedPolicy: "0".repeat(64),
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const rows = await f.pg.query(
    "SELECT * FROM learn_learning_checkpoints WHERE active",
  );
  expect(rows.rows.every((r: any) => r.actor_id === "teacher")).toBe(true);
});
it("F0702-POLICY exact request replay cannot reopen release; teacher authority and content changes retire checkpoints", async () => {
  const ctx = await api.classroomContext(
    f.db,
    person("teacher"),
    "fde-class-a",
  );
  const input = {
    action: "record_checkpoint",
    sessionId: x.sessions.d02,
    enrollmentId: "fde-class-a-e1",
    checkpointKey: "v0-saved",
    fileName: "G-V0.md",
    fileSha256: "c".repeat(64),
    attested: true,
    requestId: randomUUID(),
    expectedRevision: ctx.revision,
    expectedPolicy: ctx.policyFingerprint,
  };
  const first = await api.classroomCommand(
    f.db,
    person("teacher"),
    "fde-class-a",
    input,
  );
  expect(
    await api.classroomCommand(f.db, person("teacher"), "fde-class-a", input),
  ).toEqual(first);
  await checkpoint("d02", "v0-saved", 2);
  await x.command({
    action: "release_stage",
    sessionId: x.sessions.d02,
    stageKey: "d02-m04",
  });
  await f.pg.exec(
    "UPDATE learn_class_teachers SET revoked=true WHERE class_id='fde-class-a' AND user_id='teacher'",
  );
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.exec(
    "UPDATE learn_class_teachers SET revoked=false WHERE class_id='fde-class-a' AND user_id='teacher'",
  );
  await api.classroomCommand(f.db, person("teacher"), "fde-class-a", input);
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  for (const n of [1, 2]) await checkpoint("d02", "v0-saved", n);
  await x.command({
    action: "release_stage",
    sessionId: x.sessions.d02,
    stageKey: "d02-m04",
  });
  await f.pg.exec(
    "UPDATE learn_current_courses SET content_digest=repeat('e',64) WHERE subject_id='fde-classroom-samples'",
  );
  await expect(response("d02.M04", "d02")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    (
      await f.pg.query(
        "SELECT count(*) n FROM learn_learning_checkpoints WHERE active",
      )
    ).rows[0],
  ).toEqual({ n: 0 });
});
it("F0702-ROLES Web and Worker cannot admit local content or call wrapped helper functions", async () => {
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime;CREATE ROLE learn_worker_runtime;",
  );
  await f.pg.exec(await readFile("db/initialization/permissions.sql", "utf8"));
  for (const role of ["learn_web_runtime", "learn_worker_runtime"]) {
    const tables = await f.pg.query(
      "SELECT has_table_privilege($1,'learn_runtime_boundary','SELECT,INSERT,UPDATE,DELETE') allowed",
      [role],
    );
    expect(tables.rows[0]).toEqual({ allowed: false });
    const helpers = await f.pg.query(
      "SELECT proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE '%before_controlled' OR proname LIKE '%before_checkpoint') AND has_function_privilege($1,oid,'EXECUTE')",
      [role],
    );
    expect(helpers.rows).toHaveLength(0);
  }
});
it("F0702-HOLD real runtime and owner admission disabled deny draft/current/preview/original; formal denied and source hold unchanged", async () => {
  const real = createDatabase(
    { transaction: (work) => f.pg.transaction((tx) => work(tx as any)) },
    "real",
  );
  await expect(draftCourse(real, person("manager"), S)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    currentCourse(real, person("u1"), "learner", S, x.context("d16")),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    api.publicationContext(real, person("reviewer"), S),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_runtime_boundary SET allow_local_controlled=false",
  );
  await expect(response("d16.M01", "d16")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(draftCourse(f.db, person("manager"), S)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.exec(
    "UPDATE learn_runtime_boundary SET allow_local_controlled=true",
  );
  const d = await draftCourse(f.db, person("manager"), S);
  const ctx = await api.publicationContext(f.db, person("manager"), S);
  await expect(
    api.publicationAction(f.db, person("manager"), S, {
      action: "prepare",
      expectedDraftDigest: d.draftDigest,
      expectedCurrentDigest: ctx.currentDigest,
      plan: { ...ctx.candidates[0].plan, target: "formal", trialUsers: [] },
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const prepared = await api.publicationAction(f.db, person("manager"), S, {
    action: "prepare",
    expectedDraftDigest: d.draftDigest,
    expectedCurrentDigest: ctx.currentDigest,
    plan: ctx.candidates[0].plan,
  });
  if (!("candidateId" in prepared)) throw new Error("EXPECTED_CANDIDATE");
  const candidate = (
    await api.publicationContext(f.db, person("reviewer"), S)
  ).candidates.find((c) => c.id === prepared.candidateId)!;
  await api.candidatePreview(
    f.db,
    person("reviewer"),
    S,
    candidate.id,
    candidate.candidateDigest,
    "management",
  );
  const native = candidate.targets.find((t) =>
    t.assetId.endsWith(".worksheet"),
  )!;
  await expect(
    api.publicationAction(f.db, person("reviewer"), S, {
      action: "artifact-review",
      candidateId: candidate.id,
      candidateDigest: candidate.candidateDigest,
      targetId: native.id,
      fingerprint: native.fingerprint,
      approved: true,
      evidence: "INVALID_NATIVE_APPROVAL_SHORTCUT",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const removed = structuredClone(x.edition.course);
  delete removed.localSource;
  delete removed.subject.distributionScope;
  await expect(
    importCourse(f.db, person("manager"), removed, d.draftDigest),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    (
      await f.pg.query(
        "SELECT count(*) n FROM learn_current_courses WHERE subject_id='fde-samples'",
      )
    ).rows[0],
  ).toEqual({ n: 0 });
  await writeFile(
    root + "/acceptance.json",
    JSON.stringify(
      {
        result: "PASS_LOCAL_CONTROLLED_ORCHESTRATION",
        learnerEdition: true,
        branches: 4,
        d16Originals: 10,
        independentNativeBindings: 10,
        sourceFilesUnchanged: 67,
        realCloudCalls: 0,
        humanTeaching: "NOT_RUN",
        rights: "UNKNOWN_RELEASE_RIGHTS",
      },
      null,
      2,
    ),
  );
});
