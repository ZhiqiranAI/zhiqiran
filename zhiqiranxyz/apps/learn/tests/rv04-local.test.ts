import { execFileSync } from "node:child_process";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { appendFileSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { ClassroomCommand } from "@zhiqiranxyz/core/courses/classroom";
import type {
  PublishCandidate,
  PublishPlan,
} from "@zhiqiranxyz/core/courses/publishing";
import {
  openLocalMaterials,
  subject,
  type Use,
} from "../scripts/rv04-local/index.mjs";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import {
  classroomCommand,
  classroomContext,
  sessionMaterials,
} from "../src/server/classroom.server";
import { createCourseDocuments } from "../src/server/course-documents.server";
import { importCourse } from "../src/server/courses.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createDownloads } from "../src/server/downloads.server";
import { createFileReviewService } from "../src/server/file-review.server";
import { createPackageWorker } from "../src/server/package-worker.server";
import {
  candidatePreview,
  publicationAction,
  publicationContext,
} from "../src/server/publishing.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixture, person, reset } from "./platform-fixture";
import { sha } from "./publishing-fixture";

const origin = "http://127.0.0.1:3020";
const offering = "rv04-offline";
const cases = ["D02", "D06", "D06-X01", "D06-X02", "D06-X03", "D16"];
const deadline = "2098-01-01T00:00:00Z";
const docxMime =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const issuer = generateKeyPairSync("ed25519");

function record(event: string, data: object) {
  const file = process.env.RV04_EVIDENCE_PATH;
  if (file) appendFileSync(file, JSON.stringify({ event, ...data }) + "\n");
}

function pdf(marker: string) {
  const page = `BT /F1 16 Tf 45 100 Td (${marker}) Tj ET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 350 170] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${page.length} >>\nstream\n${page}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = body.length;
  const xref = offsets
    .map((offset) => String(offset).padStart(10, "0") + " 00000 n \n")
    .join("");
  return Buffer.from(
    body +
      `xref\n0 6\n0000000000 65535 f \n${xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`,
  );
}

const docx = execFileSync("python3", [
  "-I",
  "-c",
  `
import io, sys, zipfile
b=io.BytesIO()
with zipfile.ZipFile(b, "w") as z:
    for name, text in {
        "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        "word/document.xml": '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>RV04 synthetic worksheet</w:t></w:r></w:p></w:body></w:document>',
    }.items():
        z.writestr(zipfile.ZipInfo(name), text)
sys.stdout.buffer.write(b.getvalue())
`,
]);

function nodeId(code: string) {
  return subject + "." + code.toLowerCase() + ".node";
}
function lessonId(code: string) {
  return subject + "." + code.toLowerCase();
}
function source(code: string, name = "intro") {
  return lessonId(code) + "." + name;
}
function use(
  code: string,
  stageKey: string | null = null,
  audience: Use["audience"] = "learner",
): Use {
  return {
    nodeId: nodeId(code),
    audience,
    offeringId: audience === "learner" ? offering : null,
    releaseMode:
      audience === "teacher"
        ? "course_role"
        : stageKey
          ? "manual_stage"
          : "inherit_lesson",
    stageKey,
    purpose: "download",
  };
}
type Input = {
  id: string;
  bytes: Buffer;
  format: "pdf" | "docx" | "txt";
  sources: string[];
  uses: Use[];
  required?: boolean;
};
type Artifact = PublishCandidate["targets"][number];
type Context = {
  kind: "cohort";
  classId: string;
  enrollmentId: string;
  teachingSessionId: string;
};
type ClassAction = ClassroomCommand extends infer Action
  ? Action extends ClassroomCommand
    ? Omit<Action, "requestId" | "expectedRevision" | "expectedPolicy">
    : never
  : never;

let f: Awaited<ReturnType<typeof fixture>>;
let directory: string;
let course: Course;
let draftDigest: string;
let materials: Awaited<ReturnType<typeof openLocalMaterials>>;
let downloads: ReturnType<typeof createDownloads>;
let worker: ReturnType<typeof createPackageWorker>;
let runtime: ReturnType<typeof createRuntime>;
let cookies: Map<string, string>;
const conversion = vi.fn();
const people = [
  { user: "u1", classId: "rv04-a", enrollmentId: "rv04-e1" },
  { user: "u2", classId: "rv04-b", enrollmentId: "rv04-e2" },
  { user: "alumni", classId: "rv04-c", enrollmentId: "rv04-e3" },
];

beforeEach(async ({ task }) => {
  vi.stubEnv("LEARN_ADAPTER_MODE", "fixture");
  vi.stubEnv("LEARN_LOCAL_FIXTURE", "1");
  directory = await mkdtemp(path.join(tmpdir(), "learn-rv04-local-"));
  f = await fixture(
    task.name.startsWith("RV04-01") ? path.join(directory, "db") : undefined,
  );
  await reset(f.pg);
  const template: Course = JSON.parse(
    await readFile("content/fixtures/sample-inquiry.json", "utf8"),
  );
  course = {
    ...template,
    editorialState: "review_ready",
    subject: {
      ...template.subject,
      id: subject,
      title: "RV04 合成许可课程",
      deliveryModes: ["cohort"],
      contentStatus: "authored",
    },
    lessons: cases.map((code) => {
      const originals = template.lessons[0].blocks;
      const blocks = originals.slice(0, 3).map((b) => ({
        ...b,
        id: source(code, b.id.split(".").at(-1)),
        markdown: "RV04 " + code + " " + b.audience,
      }));
      const stages =
        code === "D02"
          ? ["d02-c", "d02-m04", "d02-review"]
          : code === "D06-X01"
            ? ["d06-r01"]
            : code === "D16"
              ? ["d16-review"]
              : [];
      for (const stageKey of stages)
        blocks.push({
          ...originals[3],
          id: source(code, stageKey),
          stageKey,
          markdown: "RV04 " + stageKey,
        });
      return {
        ...template.lessons[0],
        id: lessonId(code),
        code,
        title: "RV04 " + code,
        blocks,
      };
    }),
    nodes: cases.map((code, i) => ({
      ...template.nodes[0],
      id: nodeId(code),
      code,
      title: "RV04 " + code,
      lessonId: lessonId(code),
      order: (i + 1) * 10,
    })),
    deliveryRules: [
      {
        lessonId: lessonId("D02"),
        stageKey: "d02-m04",
        checkpointKey: "v0-saved",
        label: "Saved G-V0",
      },
      {
        lessonId: lessonId("D06-X01"),
        stageKey: "d06-r01",
        checkpointKey: "inquiry-saved",
        label: "Saved X01 inquiry",
      },
    ],
  };
  await f.pg.exec(`
    INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false);
    INSERT INTO learn_accounts(user_id) VALUES('reviewer'),('publisher'),('operator'),('alumni');
  `);
  draftDigest = (await importCourse(f.db, person("manager"), course, null))
    .draftDigest;
  await f.pg.query(
    "INSERT INTO learn_offerings VALUES($1,$2,'offline_cohort')",
    [offering, subject],
  );
  for (const p of people) {
    await f.pg.query(
      "INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES($1,$2,$3,'2099-01-01')",
      [p.classId, subject, offering],
    );
    await f.pg.query(
      "INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES($1,$2,'2099-01-01')",
      [p.classId, p.user],
    );
    await f.pg.query(
      "INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES($1,$2,$3,$4,'offline_cohort',$5,'2099-01-01')",
      [p.enrollmentId, p.user, subject, offering, p.classId],
    );
    await f.pg.query(
      "INSERT INTO learn_class_teachers VALUES($1,'teacher','2099-01-01',false)",
      [p.classId],
    );
  }
  await f.pg.query(
    `
    INSERT INTO learn_publish_grants
    SELECT 'reviewer',$1,cap,'2099-01-01',false FROM unnest(ARRAY['content_review','safety_review','teaching_review','artifact_review']) cap
  `,
    [subject],
  );
  await f.pg.query(
    "INSERT INTO learn_publish_grants VALUES('publisher',$1,'publish','2099-01-01',false)",
    [subject],
  );
  await f.pg.query(
    "INSERT INTO learn_subject_grants VALUES('teacher',$1,'teacher','read',false,'2099-01-01')",
    [subject],
  );
  await f.pg.exec(
    "INSERT INTO learn_trial_test_accounts VALUES ('u1','2099-01-01',false),('u2','2099-01-01',false),('alumni','2099-01-01',false),('teacher','2099-01-01',false)",
  );
  materials = await openLocalMaterials(f.pg, directory, issuer.publicKey);
  await f.pg.exec("INSERT INTO learn_rv04_operator VALUES('operator')");
  const objects = fixtureDeliveryObjects(directory);
  downloads = createDownloads(
    async () => f.db,
    async () => objects,
  );
  worker = createPackageWorker(
    async () => f.db,
    async () => objects,
  );
  const auth = createFixtureAuthority();
  cookies = new Map(
    people.map((p) => [p.user, "zr_xyz_session=" + auth.login(p.user)]),
  );
  cookies.set("reviewer", "zr_xyz_session=" + auth.login("reviewer"));
  const disabled = async () => {
    throw Error("RV04_PREVIEW_OFFLINE");
  };
  runtime = createRuntime(
    readConfig({}),
    auth,
    fetch,
    async () => f.db,
    { registrar: disabled, source: disabled, convert: conversion },
    async () => objects,
  );
  conversion.mockClear();
});
afterEach(async () => {
  await f?.pg.close();
  if (directory) await rm(directory, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

function baseInputs(marker = "A"): Input[] {
  return [
    {
      id: "guide",
      bytes: pdf("RV04 guide " + marker),
      format: "pdf",
      sources: [source("D02")],
      uses: [use("D02")],
    },
    {
      id: "worksheet",
      bytes: docx,
      format: "docx",
      sources: [source("D02")],
      uses: [use("D02")],
    },
    {
      id: "M04",
      bytes: Buffer.from("RV04 later M04 " + marker),
      format: "txt",
      sources: [source("D02", "d02-m04")],
      uses: [use("D02", "d02-m04")],
    },
  ];
}
function packet(id: string, inputs: Input[]) {
  return {
    id,
    subject,
    issuer: "synthetic-rights-owner",
    scope: "LOCAL_SYNTHETIC_ONLY",
    expiresAt: deadline,
    deliveryMethods: ["original_file", "zip"],
    materials: inputs.map((i) => ({
      id: i.id,
      size: i.bytes.length,
      format: i.format,
      sha256: sha(i.bytes),
      uses: i.uses,
      mime:
        i.format === "pdf"
          ? "application/pdf"
          : i.format === "docx"
            ? docxMime
            : "text/plain",
      sources: i.sources.map((id) => ({
        id,
        sha256: sha(
          course.lessons.flatMap((l) => l.blocks).find((b) => b.id === id)!
            .markdown,
        ),
      })),
    })),
  };
}
async function submit(
  permit: ReturnType<typeof packet>,
  inputs: Input[],
  actor = "operator",
  valid = true,
) {
  const bytes = Buffer.from(JSON.stringify(permit));
  const signature = sign(
    null,
    bytes,
    valid ? issuer.privateKey : generateKeyPairSync("ed25519").privateKey,
  );
  const receipt = await materials.importMaterials(
    actor,
    bytes,
    signature,
    new Map(inputs.map((i) => [i.id, i.bytes])),
  );
  record("permit", {
    ...receipt,
    manifest: permit,
    signature: signature.toString("base64"),
    publicKey: issuer.publicKey.export({ type: "spki", format: "pem" }),
  });
  return receipt;
}
async function register(id: string, inputs = baseInputs()) {
  const permit = await submit(packet(id, inputs), inputs);
  return permit.materials.flatMap((item) => {
    const input = inputs.find((i) => i.id === item.id)!;
    return input.uses.map((entry) => ({
      bytes: input.bytes,
      spec: {
        assetId: item.assetId,
        nodeId: entry.nodeId,
        offeringId: entry.offeringId,
        audience: entry.audience,
        purpose: "download" as const,
        required: input.required ?? false,
        release:
          entry.releaseMode === "manual_stage"
            ? ("manual_stage" as const)
            : ("lesson" as const),
        ...(entry.stageKey ? { stageKey: entry.stageKey } : {}),
      },
    }));
  });
}
type Registered = Awaited<ReturnType<typeof register>>;
async function prepare(
  artifacts: PublishPlan["artifacts"],
  target: PublishPlan["target"] = "trial",
) {
  const ctx = await publicationContext(f.db, person("manager"), subject);
  const plan: PublishPlan = {
    target,
    releaseScope: "L1-offline-teaching",
    offeringIds: [offering],
    trialUsers:
      target === "formal"
        ? []
        : [
            ...people.map((p) => ({
              userId: p.user,
              surface: "learner" as const,
            })),
            { userId: "teacher", surface: "teacher" },
          ],
    trialUntil: deadline,
    artifacts,
  };
  const { candidateId } = (await publicationAction(
    f.db,
    person("manager"),
    subject,
    {
      action: "prepare",
      expectedDraftDigest: draftDigest,
      expectedCurrentDigest: ctx.currentDigest,
      plan,
    },
  )) as { candidateId: string };
  return getCandidate(candidateId);
}
async function getCandidate(id: string) {
  return (
    await publicationContext(f.db, person("reviewer"), subject)
  ).candidates.find((c) => c.id === id)!;
}
const selection = (c: PublishCandidate, a: Artifact) => ({
  candidateId: c.id,
  candidateDigest: c.candidateDigest,
  targetId: a.id,
  fingerprint: a.fingerprint,
});
async function approve(
  c: PublishCandidate,
  entries: Registered,
  kinds = ["content", "safety"],
) {
  await candidatePreview(
    f.db,
    person("reviewer"),
    subject,
    c.id,
    c.candidateDigest,
    "management",
  );
  for (const kind of kinds)
    await publicationAction(f.db, person("reviewer"), subject, {
      action: "review",
      kind,
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      approved: true,
      evidence: "LOCAL_SYNTHETIC_ONLY",
    });
  for (const t of c.targets) {
    const entry = entries.find((e) => e.spec.assetId === t.assetId);
    if (!entry) continue;
    const input = selection(c, t);
    const proof = await materials.offlineReview(
      "reviewer",
      input,
      entry.bytes,
      "Offline check of fixed synthetic bytes",
    );
    await publicationAction(f.db, person("reviewer"), subject, {
      action: "artifact-review",
      ...input,
      approved: true,
      evidence: proof.evidence,
    });
    record("approval", { ...input, ...proof });
  }
  return getCandidate(c.id);
}
async function publish(c: PublishCandidate, actor = "publisher") {
  return publicationAction(f.db, person(actor), subject, {
    action: "publish",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    publishNonce: c.publishNonce,
    expectedDraftDigest: c.draftDigest,
    expectedCurrentDigest: c.baseDigest,
    expectedReviewRevision: c.reviewRevision,
  });
}
function context(index: number, code = "D02"): Context {
  const p = people[index];
  return {
    kind: "cohort",
    classId: p.classId,
    enrollmentId: p.enrollmentId,
    teachingSessionId: p.classId + "." + code.toLowerCase(),
  };
}
async function command(ctx: Context, input: ClassAction) {
  const current = await classroomContext(f.db, person("teacher"), ctx.classId);
  return classroomCommand(f.db, person("teacher"), ctx.classId, {
    ...input,
    requestId: randomUUID(),
    expectedRevision: current.revision,
    expectedPolicy: current.policyFingerprint,
  });
}
async function startSession(ctx: Context, code = "D02") {
  await f.pg.query(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES($1,$2,$3,$4,$5,false)",
    [ctx.teachingSessionId, ctx.classId, subject, offering, lessonId(code)],
  );
  await command(ctx, {
    action: "open_initial",
    sessionId: ctx.teachingSessionId,
  });
}
async function open(ctx: Context) {
  await command(ctx, {
    action: "open_initial",
    sessionId: ctx.teachingSessionId,
  });
}
function link(target: Artifact, ctx: Context) {
  return (
    "/api/learner/assets/" +
    target.assetId +
    "/download?" +
    new URLSearchParams({
      bindingId: target.bindingId,
      context: JSON.stringify(ctx),
    })
  );
}
async function hit(
  user: string,
  url: string,
  status: number,
  method = "GET",
  range?: string,
) {
  const headers = new Headers();
  if (cookies.has(user)) headers.set("cookie", cookies.get(user)!);
  if (range) headers.set("range", range);
  const res = await runtime.api(new Request(origin + url, { headers, method }));
  const bytes = Buffer.from(await res.arrayBuffer());
  record("http", {
    user,
    url,
    method,
    range,
    expected: status,
    status: res.status,
    size: bytes.length,
    ...(res.ok ? { sha256: sha(bytes) } : {}),
  });
  expect(res.status).toBe(status);
  if (res.ok) expect(res.headers.get("cache-control")).toContain("no-store");
  return bytes;
}
function packageRequest(targets: Artifact[], ctx: Context) {
  return {
    requestId: randomUUID(),
    inputs: targets.map((t) => ({
      assetId: t.assetId,
      bindingId: t.bindingId,
    })),
    context: ctx,
    delegateSeconds: 600,
  };
}
async function makeZip(
  index: number,
  targets: Artifact[],
  ctx = context(index),
) {
  const user = people[index].user;
  const job = await downloads.enqueue(
    person(user),
    "learner",
    packageRequest(targets, ctx),
  );
  expect(await worker.tick("rv04-worker")).toEqual({ state: "succeeded" });
  const url = "/api/learner/packages/" + job.id + "/download";
  const bytes = await hit(user, url, 200);
  const inspected = JSON.parse(
    execFileSync(
      "python3",
      [
        "-I",
        "-c",
        `
import hashlib,io,json,sys,zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    assert z.testzip() is None
    files=json.loads(z.read("manifest.json"))["files"]
    assert sorted(z.namelist())==sorted(["manifest.json",*(e["name"] for e in files)])
    for e in files:
        content=z.read(e["name"])
        assert len(content)==e["size"] and hashlib.sha256(content).hexdigest()==e["sha256"]
    print(json.dumps(files))
`,
      ],
      { input: bytes, encoding: "utf8" },
    ),
  ) as { assetId: string; sha256: string }[];
  expect(inspected.map((r) => [r.assetId, r.sha256]).sort()).toEqual(
    targets.map((t) => [t.assetId, t.fileSha256]).sort(),
  );
  record("zip", {
    user,
    url,
    sha256: sha(bytes),
    crc: "PASS",
    inputs: inspected,
  });
  return url;
}

it("RV04-01 admits signed bytes and rejects invalid permits, actors, owners and partial imports", async () => {
  const inputs = baseInputs();
  const permit = packet("import", inputs);
  await expect(
    openLocalMaterials(
      f.pg,
      directory,
      generateKeyPairSync("ed25519").publicKey,
    ),
  ).rejects.toThrow("RV04_ISSUER_KEY");
  await expect(submit(permit, inputs, "operator", false)).rejects.toThrow(
    "RV04_INVALID_SIGNATURE",
  );
  await expect(submit(permit, inputs, "manager")).rejects.toThrow(
    "RV04_OPERATOR_REQUIRED",
  );
  await expect(submit({ ...permit, scope: "PUBLIC" }, inputs)).rejects.toThrow(
    "RV04_INVALID_PERMIT",
  );
  await expect(
    submit({ ...permit, deliveryMethods: ["original_file"] }, inputs),
  ).rejects.toThrow("RV04_INVALID_PERMIT");
  await expect(
    submit({ ...permit, expiresAt: "2001-01-01T00:00:00Z" }, inputs),
  ).rejects.toThrow("RV04_PERMIT_INACTIVE");
  await expect(
    submit(permit, [{ ...inputs[0], bytes: pdf("wrong") }, ...inputs.slice(1)]),
  ).rejects.toThrow("RV04_FILE_MISMATCH");
  const forgedMime = [
    { ...inputs[0], bytes: Buffer.from("not PDF") },
    ...inputs.slice(1),
  ];
  await expect(
    submit(packet("bad-mime", forgedMime), forgedMime),
  ).rejects.toThrow("RV04_FILE_MISMATCH");
  const forgedDocx = [
    inputs[0],
    { ...inputs[1], bytes: Buffer.from("PK\u0003\u0004 not a DOCX") },
    inputs[2],
  ];
  await expect(
    submit(packet("bad-docx", forgedDocx), forgedDocx),
  ).rejects.toThrow("RV04_FILE_MISMATCH");
  const sourceMismatch = structuredClone(permit);
  sourceMismatch.materials[0].sources[0].sha256 = sha("wrong source");
  await expect(submit(sourceMismatch, inputs)).rejects.toThrow(
    "RV04_SOURCE_MISMATCH",
  );
  const wrongUse = structuredClone(permit);
  wrongUse.materials[2].uses[0].stageKey = "unknown";
  await expect(submit(wrongUse, inputs)).rejects.toThrow("RV04_USE_MISMATCH");
  const worksheetKey = "learn/local-editions/" + sha(docx) + ".docx";
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course','s1',$2,$3,'ready')",
    [worksheetKey, sha(docx), docx.length],
  );
  await expect(submit(permit, inputs)).rejects.toThrow("RV04_OBJECT_OWNER");
  expect(await readdir(path.join(directory, "local-edition-objects"))).toEqual(
    [],
  );
  for (const table of [
    "learn_rv04_permit",
    "learn_rv04_material",
    "learn_publish_candidates",
  ])
    expect((await f.pg.query("SELECT * FROM " + table)).rows).toHaveLength(0);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_storage_objects WHERE owner_id=$1",
        [subject],
      )
    ).rows,
  ).toHaveLength(0);
  await f.pg.query(
    "UPDATE learn_storage_objects SET owner_id=$1 WHERE object_key=$2",
    [subject, worksheetKey],
  );
  const concurrent = await Promise.all([
    submit(permit, inputs),
    submit(permit, inputs),
  ]);
  expect(concurrent.map((x) => x.replay).sort()).toEqual([false, true]);
  expect(concurrent[0].materials).toEqual(concurrent[1].materials);
  await expect(
    submit({ ...permit, issuer: "different" }, inputs),
  ).rejects.toThrow("RV04_PERMIT_CONFLICT");
  const plan = concurrent[0].materials.map((m) => ({
    ...use("D02"),
    assetId: m.assetId,
    required: false,
    release: "lesson" as const,
  }));
  const widened = {
    ...plan[2],
    offeringId: offering,
    release: "lesson" as const,
  };
  const { releaseMode: _mode, stageKey: _stage, ...artifact } = widened;
  await expect(prepare([artifact])).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    (await f.pg.query("SELECT * FROM learn_publish_candidates")).rows,
  ).toHaveLength(0);
  await expect(materials.revoke("manager", permit.id)).rejects.toThrow(
    "RV04_OPERATOR_REQUIRED",
  );
  expect(await materials.revoke("operator", permit.id)).toBe(true);
  expect(await materials.revoke("operator", permit.id)).toBe(false);
  await expect(submit(permit, inputs)).rejects.toThrow("RV04_PERMIT_INACTIVE");
  const packetDir = path.join(directory, "packet");
  const pem = path.join(directory, "issuer.pem");
  const manifest = Buffer.from(JSON.stringify(packet("owner-command", inputs)));
  await mkdir(packetDir);
  await writeFile(
    pem,
    issuer.publicKey.export({ type: "spki", format: "pem" }),
  );
  await writeFile(path.join(packetDir, "permit.json"), manifest);
  await writeFile(
    path.join(packetDir, "permit.sig"),
    sign(null, manifest, issuer.privateKey),
  );
  for (const input of inputs)
    await writeFile(
      path.join(packetDir, input.id + "." + input.format),
      input.bytes,
    );
  await f.pg.close();
  const options = {
    encoding: "utf8" as const,
    env: {
      PATH: process.env.PATH,
      TMPDIR: tmpdir(),
      LEARN_ADAPTER_MODE: "fixture",
      LEARN_LOCAL_FIXTURE: "1",
    },
  };
  const commandLocal = (...args: string[]) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["scripts/rv04-local/command.mjs", directory, pem, ...args],
        options,
      ),
    );
  const cli = commandLocal("import", "operator", packetDir);
  expect(cli).toMatchObject({
    permitId: "owner-command",
    digest: sha(manifest),
    replay: false,
  });
  f = await fixture(path.join(directory, "db"), false);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_rv04_material WHERE permit_id='owner-command'",
      )
    ).rows,
  ).toHaveLength(3);
  materials = await openLocalMaterials(f.pg, directory, issuer.publicKey);
  const entries = await register("owner-command", inputs);
  const candidate = await prepare(entries.map((r) => r.spec));
  const target = candidate.targets.find(
    (t) => t.assetId === entries[0].spec.assetId,
  )!;
  const fixed = selection(candidate, target);
  const selectionFile = path.join(directory, "selection.json");
  await writeFile(selectionFile, JSON.stringify(fixed));
  await f.pg.close();
  const proof = commandLocal(
    "review",
    "reviewer",
    selectionFile,
    path.join(packetDir, "guide.pdf"),
    "Offline owner command",
  );
  expect(proof).toMatchObject({
    reviewer: "reviewer",
    permitDigest: cli.digest,
    fileSha256: sha(inputs[0].bytes),
  });
  f = await fixture(path.join(directory, "db"), false);
  await candidatePreview(
    f.db,
    person("reviewer"),
    subject,
    candidate.id,
    candidate.candidateDigest,
    "management",
  );
  await publicationAction(f.db, person("reviewer"), subject, {
    action: "artifact-review",
    ...fixed,
    approved: true,
    evidence: proof.evidence,
  });
  record("approval", { ...fixed, ...proof });
  await f.pg.close();
  expect(commandLocal("revoke", "operator", "owner-command")).toEqual({
    revoked: true,
  });
  f = await fixture(path.join(directory, "db"), false);
  expect(
    (
      await f.pg.query(
        "SELECT revoked FROM learn_rv04_permit WHERE id='owner-command'",
      )
    ).rows,
  ).toEqual([{ revoked: true }]);
  record("case", {
    group: "01",
    result: "PASS",
    inputs: 3,
    rollback: "PASS",
    concurrentReplay: "PASS",
    ownerCommand: { ...cli, review: "PASS", revoke: "PASS" },
  });
}, 30000);

it("RV04-02 requires an independent byte review and preserves file-review guards", async () => {
  const entries = await register("review");
  const c = await prepare(entries.map((r) => r.spec));
  const t = c.targets.find((a) => a.assetId === entries[0].spec.assetId)!;
  const input = selection(c, t);
  const artifact = (
    evidence: string,
    actor = "reviewer",
    fingerprint = t.fingerprint,
  ) =>
    publicationAction(f.db, person(actor), subject, {
      action: "artifact-review",
      ...input,
      fingerprint,
      approved: true,
      evidence,
    });
  await expect(
    materials.offlineReview("manager", input, entries[0].bytes, "Self"),
  ).rejects.toThrow("RV04_REVIEWER_REQUIRED");
  await expect(
    materials.offlineReview("reviewer", input, pdf("different"), "Wrong file"),
  ).rejects.toThrow("RV04_REVIEW_FILE_MISMATCH");
  await expect(
    materials.offlineReview(
      "reviewer",
      { ...input, fingerprint: sha("wrong") },
      entries[0].bytes,
      "Wrong use",
    ),
  ).rejects.toThrow("RV04_REVIEW_FILE_MISMATCH");
  const proof = await materials.offlineReview(
    "reviewer",
    input,
    entries[0].bytes,
    "Independent offline inspection",
  );
  await expect(artifact(proof.evidence)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await candidatePreview(
    f.db,
    person("reviewer"),
    subject,
    c.id,
    c.candidateDigest,
    "management",
  );
  await expect(artifact("TEXT_ONLY_CANNOT_ATTEST")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(artifact(proof.evidence, "manager")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    artifact(proof.evidence, "reviewer", sha("wrong")),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const other = c.targets.find((candidate) => candidate.id !== t.id)!;
  await expect(
    publicationAction(f.db, person("reviewer"), subject, {
      action: "artifact-review",
      ...selection(c, other),
      approved: true,
      evidence: proof.evidence,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await artifact(proof.evidence);
  const approved = await approve(c, entries);
  await expect(publish(approved, "reviewer")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await publish(approved);
  await expect(artifact(proof.evidence)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });

  // Use the unconfigured file-review service with the local database. No converter, Worker or object source is wired.
  const files = createFileReviewService(async () => f.db, "real");
  const binding = (
    await files.index(person("reviewer"), subject)
  ).bindings.find((b) => b.id === t.bindingId)!;
  const pending = (await files.action(person("reviewer"), subject, {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: binding.id,
    expectedFingerprint: binding.fingerprint,
    deliveryMethod: "original_file",
  })) as {
    reviewId: string;
    fingerprint: string;
    approvalNonce: string;
    state: string;
    pageCount: number;
    previewDigest: string;
  };
  expect(pending).toMatchObject({
    state: "prepared",
    pageCount: 0,
    previewDigest: "",
  });
  await expect(
    files.page(person("reviewer"), subject, pending.reviewId, 1),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    files.action(person("reviewer"), subject, {
      action: "approve",
      requestId: randomUUID(),
      reviewId: pending.reviewId,
      fingerprint: pending.fingerprint,
      approvalNonce: pending.approvalNonce,
      previewDigest: sha("missing"),
      attested: true,
      note: "no rendered pages",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });

  // Verify existing guards directly against ordinary source/controlled inputs in the same local SQL.
  const sqlGuard = async (
    target: Artifact,
    candidate: PublishCandidate,
    reason: string,
  ) => {
    let message: unknown;
    await expect(
      f.db.withIdentity(person("reviewer"), "management", async (sql) => {
        try {
          await sql.query(
            "SELECT learn_review_publish($1,$2,'artifact',$3,$4,true,$5)",
            [
              candidate.id,
              candidate.candidateDigest,
              target.id,
              target.fingerprint,
              "RV04_SYNTHETIC",
            ],
          );
        } catch (error) {
          message = (error as Error).message;
          throw error;
        }
      }),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    expect(message).toBe(reason);
  };
  const objects = fixtureDeliveryObjects(directory);
  const generator = createCourseDocuments(
    async () => f.db,
    async () => objects,
    async () => pdf("RV04 injected generator output"),
  );
  const generated = await generator.generate({
    subjectId: subject,
    nodeId: nodeId("D02"),
    kind: "guide_pdf",
    blockIds: [source("D02")],
  });
  const next = await prepare(entries.map((r) => r.spec));
  const candidateTarget = next.targets.find((r) => r.assetId === t.assetId)!;
  // Owner-only setup isolates each existing wrapper in the disposable database.
  await f.pg.query(
    "UPDATE learn_document_exports SET asset_id=$1 WHERE asset_id=$2",
    [t.assetId, generated.assetId],
  );
  await sqlGuard(candidateTarget, next, "CURRENT_FILE_REVIEW_REQUIRED");
  await f.pg.query(
    "UPDATE learn_document_exports SET asset_id=$1 WHERE asset_id=$2",
    [generated.assetId, t.assetId],
  );
  const manifestDigest = sha("synthetic source manifest");
  await f.pg.exec(
    "INSERT INTO learn_subjects VALUES('rv04-source','Synthetic source','v1')",
  );
  await f.pg.query(
    "INSERT INTO learn_course_source_imports(subject_id,manifest,manifest_digest,imported_by) VALUES('rv04-source','{}',$1,'manager')",
    [manifestDigest],
  );
  await f.pg.query(
    "INSERT INTO learn_controlled_courses VALUES($1,'rv04-source',$2,$3)",
    [subject, manifestDigest, sha("controlled fixture")],
  );
  await sqlGuard(candidateTarget, next, "CURRENT_FILE_REVIEW_REQUIRED");
  await f.pg.query("DELETE FROM learn_controlled_courses WHERE subject_id=$1", [
    subject,
  ]);
  // Simulate a legacy page already stored by an earlier reviewer. Its retirement needs no conversion.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXu0AAAAASUVORK5CYII=",
    "base64",
  );
  await f.db.transaction((sql) =>
    sql.query("SELECT learn_register_file_review($1,$2,$3::jsonb,$4)", [
      pending.reviewId,
      pending.fingerprint,
      JSON.stringify([{ png: png.toString("base64"), width: 1, height: 1 }]),
      "local-seeded-page",
    ]),
  );
  expect(
    await files.page(person("reviewer"), subject, pending.reviewId, 1),
  ).toEqual(png);
  const rendered = (
    await files.index(person("reviewer"), subject)
  ).reviews.find((r) => r.id === pending.reviewId)!;
  await expect(
    files.action(person("reviewer"), subject, {
      action: "approve",
      requestId: randomUUID(),
      reviewId: pending.reviewId,
      fingerprint: pending.fingerprint,
      approvalNonce: pending.approvalNonce,
      previewDigest: rendered.previewDigest,
      attested: true,
      note: "Legacy review must not replace offline approval",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await materials.revoke("operator", "review");
  await hit(
    "reviewer",
    "/api/manage/courses/" +
      subject +
      "/file-reviews/" +
      pending.reviewId +
      "/pages/1",
    403,
  );
  expect(conversion).not.toHaveBeenCalled();
  record("case", {
    group: "02",
    result: "PASS",
    fixturePreviewWorker: "NOT_CONFIGURED",
    previewConversionCalls: 0,
    fileReviewState: pending.state,
    pageCount: pending.pageCount,
    generatedGuard: "CURRENT_FILE_REVIEW_REQUIRED",
    controlledGuard: "CURRENT_FILE_REVIEW_REQUIRED",
    retiredLegacyPage: "HTTP_403",
  });
}, 30000);

it("RV04-03 traverses the formal SQL gate only with independent synthetic admission", async () => {
  const entries = await register(
    "formal",
    baseInputs().map((item) => ({ ...item, required: item.id === "guide" })),
  );
  let c = await approve(
    await prepare(
      entries.map((r) => r.spec),
      "formal",
    ),
    entries,
  );
  await expect(publish(c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.query(
    `INSERT INTO learn_publish_formal_admissions
    VALUES($1,$2,$3,$4,'SYNTHETIC_TEACHING','SYNTHETIC_FUNCTION','SYNTHETIC_CAPACITY','SYNTHETIC_PILOT','fixture-admitter','2099-01-01',false)`,
    [c.id, c.candidateDigest, c.publishNonce, c.plan.releaseScope],
  );
  await expect(publish(c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  c = await approve(c, [], ["teaching"]);
  for (const [column, value, restore] of [
    ["publish_nonce", "wrong-nonce", c.publishNonce],
    ["candidate_digest", sha("wrong"), c.candidateDigest],
    ["release_scope", "wrong-scope", c.plan.releaseScope],
    ["revoked", true, false],
  ] as const) {
    await f.pg.query(
      "UPDATE learn_publish_formal_admissions SET " +
        column +
        "=$1 WHERE candidate_id=$2",
      [value, c.id],
    );
    await expect(publish(c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    await f.pg.query(
      "UPDATE learn_publish_formal_admissions SET " +
        column +
        "=$1 WHERE candidate_id=$2",
      [restore, c.id],
    );
  }
  await f.pg.exec(
    "UPDATE learn_rv04_permit SET expires_at='2001-01-01' WHERE id='formal'",
  );
  await expect(publish(c)).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.query(
    "UPDATE learn_rv04_permit SET expires_at=$1 WHERE id='formal'",
    [deadline],
  );
  const result = await publish(c);
  expect(result).toMatchObject({ siteState: "formal", subjectId: subject });
  record("case", {
    group: "03",
    result: "PASS",
    mode: "LOCAL_SYNTHETIC_FORMAL_BRANCH",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    publishNonce: c.publishNonce,
    formalIntegration: "NOT_RUN",
  });
}, 30000);

it("RV04-04 retires old PDFs, links and ZIPs across source changes, replays and permit revocation", async () => {
  const first = await register("edition-a");
  const initial = await approve(await prepare(first.map((r) => r.spec)), first);
  await publish(initial);
  for (const i of [0, 1, 2]) await startSession(context(i));
  await f.pg.exec(
    "UPDATE learn_classes SET state='archived',alumni_access_enabled=true WHERE id='rv04-c'",
  );
  const guide = (c: PublishCandidate, entries: Registered) =>
    c.targets.find((t) => t.assetId === entries[0].spec.assetId)!;
  const worksheet = (c: PublishCandidate, entries: Registered) =>
    c.targets.find((t) => t.assetId === entries[1].spec.assetId)!;
  const a = guide(initial, first);
  const oldPackages = [];
  for (const [i, p] of people.entries()) {
    expect(sha(await hit(p.user, link(a, context(i)), 200))).toBe(a.fileSha256);
    oldPackages.push(await makeZip(i, [a, worksheet(initial, first)]));
  }
  const src = course.lessons[0].blocks[0];
  const originalText = src.markdown;
  async function replaceSource(text: string) {
    src.markdown = text;
    draftDigest = (
      await importCourse(f.db, person("manager"), course, draftDigest)
    ).draftDigest;
    await publish(await approve(await prepare([]), []));
    for (const i of [0, 1]) await open(context(i));
  }
  await replaceSource("RV04 updated source B");
  const next = await register("edition-b", baseInputs("B"));
  const pending = await approve(await prepare(next.map((r) => r.spec)), []);
  await publish(pending);
  for (const i of [0, 1]) await open(context(i));
  const b = guide(pending, next);
  for (const [i, p] of people.entries()) {
    for (const url of [link(a, context(i)), oldPackages[i]]) {
      await hit(p.user, url, 403);
      await hit(p.user, url, 403, "HEAD");
      await hit(p.user, url, 403, "GET", "bytes=0-7");
    }
    await hit(p.user, link(b, context(i)), 403);
    await expect(
      downloads.enqueue(
        person(p.user),
        "learner",
        packageRequest([b], context(i)),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  const approved = await approve(await prepare(next.map((r) => r.spec)), next);
  await publish(approved);
  for (const i of [0, 1]) await open(context(i));
  const bPackages = [];
  for (const [i, p] of people.entries()) {
    expect(sha(await hit(p.user, link(b, context(i)), 200))).toBe(b.fileSha256);
    bPackages.push(await makeZip(i, [b, worksheet(approved, next)]));
    await hit(p.user, oldPackages[i], 403);
  }
  await hit("u2", link(b, context(0)), 403);
  await hit("anonymous", link(b, context(0)), 401);
  await f.pg.exec(
    "UPDATE learn_classes SET alumni_access_enabled=false WHERE id='rv04-c'",
  );
  await hit("alumni", link(b, context(2)), 403);
  await f.pg.exec(
    "UPDATE learn_classes SET alumni_access_enabled=true WHERE id='rv04-c'",
  );
  await replaceSource(originalText);
  const staleReplay = await register("edition-a");
  expect(staleReplay[0].spec.assetId).toBe(a.assetId);
  await expect(prepare(staleReplay.map((r) => r.spec))).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });

  const restored = await register("edition-a-restored");
  const afterReturn = await approve(
    await prepare(restored.map((r) => r.spec)),
    restored,
  );
  await publish(afterReturn);
  for (const i of [0, 1]) await open(context(i));
  const restoredGuide = guide(afterReturn, restored);
  expect(restoredGuide.fileSha256).toBe(a.fileSha256);
  expect(restoredGuide.bindingId).not.toBe(a.bindingId);
  for (const [i, p] of people.entries()) {
    await hit(p.user, link(a, context(i)), 403);
    await hit(p.user, oldPackages[i], 403);
    await hit(p.user, link(b, context(i)), 403);
    await hit(p.user, bPackages[i], 403);
    await hit(p.user, link(restoredGuide, context(i)), 200);
  }
  const revokedPackage = await makeZip(0, [restoredGuide]);
  expect(await materials.revoke("operator", "edition-a-restored")).toBe(true);
  await hit("u1", link(restoredGuide, context(0)), 403);
  await hit("u1", revokedPackage, 403);
  await expect(prepare(restored.map((r) => r.spec))).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  const relicensed = await register("edition-a-relicensed");
  const newCandidate = await prepare(relicensed.map((r) => r.spec));
  expect(newCandidate.targets.every((t) => !t.approved)).toBe(true);
  const independent = await approve(newCandidate, relicensed);
  await publish(independent);
  for (const i of [0, 1]) await open(context(i));
  const newGuide = guide(independent, relicensed);
  const freshZip = await makeZip(0, [newGuide]);
  await hit("u1", link(newGuide, context(0)), 200);
  await hit("u1", link(restoredGuide, context(0)), 403);
  await hit("u1", revokedPackage, 403);
  // Move the synthetic expiry to the past to exercise read-time authorization without a timer.
  await f.pg.exec(
    "UPDATE learn_rv04_permit SET expires_at='2001-01-01' WHERE id='edition-a-relicensed'",
  );
  await hit("u1", link(newGuide, context(0)), 403);
  await hit("u1", freshZip, 403);
  expect(
    (await f.pg.query("SELECT state FROM learn_classes WHERE id='rv04-c'"))
      .rows[0],
  ).toEqual({ state: "archived" });
  record("case", {
    group: "04",
    result: "PASS",
    sourceReplay: "A→B→A",
    archivedCohort: true,
    relicense: "FRESH_APPROVAL",
    expiredDownloads: "DENIED",
    expiredZip: "DENIED",
  });
}, 30000);

it("RV04-05 verifies synthetic teaching stages, branch isolation and D16 ZIP 16+1", async () => {
  const txt = (
    id: string,
    code: string,
    stage: string | null = null,
    audience: Use["audience"] = "learner",
  ): Input => ({
    id,
    format: "txt",
    bytes: Buffer.from("RV04 " + id),
    uses: [use(code, stage, audience)],
    sources: [
      source(code, audience === "teacher" ? "teacher" : (stage ?? "intro")),
    ],
  });
  const chapters: Input[] = [
    ...baseInputs(),
    txt("M05", "D02", "d02-c"),
    txt("D02-review", "D02", "d02-review"),
    txt("R01", "D06-X01", "d06-r01"),
    txt("teacher-handout", "D02", null, "teacher"),
    ...["D06", "D06-X01", "D06-X02", "D06-X03"].map((code) =>
      txt(code + "-initial", code),
    ),
  ];
  const d16: Input[] = Array.from({ length: 17 }, (_, index) => {
    const id = "D16-M" + String(index + 1).padStart(2, "0");
    if ([0, 4].includes(index))
      return { ...txt(id, "D16"), format: "pdf", bytes: pdf(id) };
    if ([1, 9].includes(index))
      return { ...txt(id, "D16"), format: "docx", bytes: docx };
    return txt(id, "D16", index === 16 ? "d16-review" : null);
  });
  const registered = await register("teaching", [...chapters, ...d16]);
  const c = await approve(
    await prepare(registered.map((r) => r.spec)),
    registered,
  );
  await publish(c);
  const target = (index: number) =>
    c.targets.find((t) => t.assetId === registered[index].spec.assetId)!;
  const ctx = context(0);
  await startSession(ctx);
  const initial = async (context: Context) =>
    JSON.stringify(
      await sessionMaterials(f.db, person("u1"), {
        classId: context.classId,
        enrollmentId: context.enrollmentId,
        sessionId: context.teachingSessionId,
      }),
    );
  for (const i of [2, 3, 4]) {
    expect(await initial(ctx)).not.toContain(target(i).assetId);
    await hit("u1", link(target(i), ctx), 403);
  }
  expect(await initial(ctx)).not.toContain("RV04 D02 teacher");
  expect(await initial(ctx)).not.toContain("RV04 D02 internal_answer");
  await hit("u1", link(target(6), ctx), 403);
  for (const block of [source("D02", "teacher"), source("D02", "answer")]) {
    await expect(
      f.db.withIdentity(person("u1"), "learner", (sql) =>
        sql.query(
          "SELECT learn_resolve_access('content',$1,'read',$2::jsonb)",
          [block, JSON.stringify(ctx)],
        ),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  const release = (context: Context, stageKey: string) =>
    command(context, {
      action: "release_stage",
      sessionId: context.teachingSessionId,
      stageKey,
    });
  const checkpoint = (context: Context, checkpointKey: string) =>
    command(context, {
      action: "record_checkpoint",
      sessionId: context.teachingSessionId,
      enrollmentId: context.enrollmentId,
      checkpointKey,
      fileName: checkpointKey + ".txt",
      fileSha256: sha(checkpointKey),
      attested: true,
    });
  await release(ctx, "d02-c");
  await hit("u1", link(target(3), ctx), 200);
  await expect(release(ctx, "d02-m04")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await checkpoint(ctx, "v0-saved");
  await hit("u1", link(target(2), ctx), 403);
  await release(ctx, "d02-m04");
  await hit("u1", link(target(2), ctx), 200);
  await release(ctx, "d02-review");
  await hit("u1", link(target(4), ctx), 200);
  await command(ctx, { action: "close", sessionId: ctx.teachingSessionId });

  for (const [offset, code] of [
    "D06",
    "D06-X01",
    "D06-X02",
    "D06-X03",
  ].entries()) {
    const branch = context(0, code);
    await startSession(branch, code);
    await hit("u1", link(target(7 + offset), branch), 200);
    await hit("u1", link(target(5), branch), 403);
    expect(await initial(branch)).not.toContain(target(5).assetId);
    if (code === "D06-X01") {
      await expect(release(branch, "d06-r01")).rejects.toMatchObject({
        code: "ACCESS_DENIED",
      });
      await checkpoint(branch, "inquiry-saved");
      await hit("u1", link(target(5), branch), 403);
      await release(branch, "d06-r01");
      await hit("u1", link(target(5), branch), 200);
      await hit("u2", link(target(5), branch), 403);
    }
    await command(branch, {
      action: "close",
      sessionId: branch.teachingSessionId,
    });
  }

  const ctx16 = context(0, "D16");
  await startSession(ctx16, "D16");
  const d16Targets = d16.map((_, index) => target(chapters.length + index));
  for (const [i, original] of d16.slice(0, 10).entries())
    expect(sha(await hit("u1", link(d16Targets[i], ctx16), 200))).toBe(
      sha(original.bytes),
    );
  await hit("u1", link(d16Targets[16], ctx16), 403);
  expect(await initial(ctx16)).not.toContain(d16Targets[16].assetId);
  await release(ctx16, "d16-review");
  await expect(
    downloads.enqueue(
      person("u1"),
      "learner",
      packageRequest(d16Targets, ctx16),
    ),
  ).rejects.toMatchObject({ code: "INVALID_PACKAGE" });
  await makeZip(0, d16Targets.slice(0, 16), ctx16);
  await makeZip(0, d16Targets.slice(16), ctx16);
  await hit("anonymous", link(d16Targets[0], ctx16), 401);
  await hit("u2", link(d16Targets[0], ctx16), 403);
  record("case", {
    group: "05",
    result: "PASS",
    source: "SYNTHETIC",
    branches: ["D06", "D06-X01", "D06-X02", "D06-X03"],
    d16Originals: d16
      .slice(0, 10)
      .map((i) => ({ id: i.id, format: i.format, sha256: sha(i.bytes) })),
    d16ZipSizes: [16, 1],
  });
}, 30000);
