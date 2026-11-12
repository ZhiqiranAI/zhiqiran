import { execFileSync } from "node:child_process";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { appendFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, vi } from "vitest";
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
} from "../src/server/classroom.server";
import { importCourse } from "../src/server/courses.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createDownloads } from "../src/server/downloads.server";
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
export const offering = "rv04-offline";
const cases = ["D02", "D06", "D06-X01", "D06-X02", "D06-X03", "D16"];
export const deadline = "2098-01-01T00:00:00Z";
const docxMime =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const issuer = generateKeyPairSync("ed25519");

export function record(event: string, data: object) {
  const file = process.env.RV04_EVIDENCE_PATH;
  if (file) appendFileSync(file, JSON.stringify({ event, ...data }) + "\n");
}

export function pdf(marker: string) {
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

export const docx = execFileSync("python3", [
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

export function nodeId(code: string) {
  return subject + "." + code.toLowerCase() + ".node";
}
function lessonId(code: string) {
  return subject + "." + code.toLowerCase();
}
export function source(code: string, name = "intro") {
  return lessonId(code) + "." + name;
}
export function use(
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
export type Input = {
  id: string;
  bytes: Buffer;
  format: "pdf" | "docx" | "txt";
  sources: string[];
  uses: Use[];
  required?: boolean;
};
export type Artifact = PublishCandidate["targets"][number];
export type Context = {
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

export let objects: ReturnType<typeof fixtureDeliveryObjects>;
export let f: Awaited<ReturnType<typeof fixture>>;
export let directory: string;
export let course: Course;
export let draftDigest: string;
export let materials: Awaited<ReturnType<typeof openLocalMaterials>>;
export let downloads: ReturnType<typeof createDownloads>;
let worker: ReturnType<typeof createPackageWorker>;
let runtime: ReturnType<typeof createRuntime>;
let cookies: Map<string, string>;
export const conversion = vi.fn();
export const people = [
  { user: "u1", classId: "rv04-a", enrollmentId: "rv04-e1" },
  { user: "u2", classId: "rv04-b", enrollmentId: "rv04-e2" },
  { user: "alumni", classId: "rv04-c", enrollmentId: "rv04-e3" },
];

export async function setupRV04Fixture(
  options: {
    persisted?: boolean;
    jobId?: (requestId: string) => string;
    lessonCodes?: string[];
  } = {},
) {
  vi.stubEnv("LEARN_ADAPTER_MODE", "fixture");
  vi.stubEnv("LEARN_LOCAL_FIXTURE", "1");
  directory = await mkdtemp(path.join(tmpdir(), "learn-rv04-local-"));
  f = await fixture(options.persisted ? path.join(directory, "db") : undefined);
  await reset(f.pg);
  const template: Course = JSON.parse(
    await readFile("content/fixtures/sample-inquiry.json", "utf8"),
  );
  const lessonCodes = options.lessonCodes ?? cases;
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
    lessons: lessonCodes.map((code) => {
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
    nodes: lessonCodes.map((code, i) => ({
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
    ].filter((rule) =>
      lessonCodes.some((code) => lessonId(code) === rule.lessonId),
    ),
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
  objects = fixtureDeliveryObjects(directory);
  downloads = createDownloads(
    async () => f.db,
    async () => objects,
    options.jobId,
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
}
export async function cleanupRV04Fixture() {
  try {
    await f?.pg.close();
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
}

export function baseInputs(marker = "A"): Input[] {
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
export function packet(id: string, inputs: Input[]) {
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
export async function submit(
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
export async function register(id: string, inputs = baseInputs()) {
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
export type Registered = Awaited<ReturnType<typeof register>>;
export async function prepare(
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
export async function getCandidate(id: string) {
  return (
    await publicationContext(f.db, person("reviewer"), subject)
  ).candidates.find((c) => c.id === id)!;
}
export const selection = (c: PublishCandidate, a: Artifact) => ({
  candidateId: c.id,
  candidateDigest: c.candidateDigest,
  targetId: a.id,
  fingerprint: a.fingerprint,
});
export async function approve(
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
export async function publish(c: PublishCandidate, actor = "publisher") {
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
export function context(index: number, code = "D02"): Context {
  const p = people[index];
  return {
    kind: "cohort",
    classId: p.classId,
    enrollmentId: p.enrollmentId,
    teachingSessionId: p.classId + "." + code.toLowerCase(),
  };
}
export async function command(ctx: Context, input: ClassAction) {
  const current = await classroomContext(f.db, person("teacher"), ctx.classId);
  return classroomCommand(f.db, person("teacher"), ctx.classId, {
    ...input,
    requestId: randomUUID(),
    expectedRevision: current.revision,
    expectedPolicy: current.policyFingerprint,
  });
}
export async function startSession(ctx: Context, code = "D02") {
  await f.pg.query(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES($1,$2,$3,$4,$5,false)",
    [ctx.teachingSessionId, ctx.classId, subject, offering, lessonId(code)],
  );
  await command(ctx, {
    action: "open_initial",
    sessionId: ctx.teachingSessionId,
  });
}
export async function open(ctx: Context) {
  await command(ctx, {
    action: "open_initial",
    sessionId: ctx.teachingSessionId,
  });
}
export function link(target: Artifact, ctx: Context) {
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
export async function hit(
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
export function packageRequest(
  targets: Artifact[],
  ctx: Context,
  requestId: string = randomUUID(),
) {
  return {
    requestId,
    inputs: targets.map((t) => ({
      assetId: t.assetId,
      bindingId: t.bindingId,
    })),
    context: ctx,
    delegateSeconds: 600,
  };
}
export async function makeZip(
  index: number,
  targets: Artifact[],
  ctx = context(index),
  reserved?: {
    requestId: string;
    jobId: string;
    generation: number;
    key: string;
  },
) {
  const user = people[index].user;
  const job = await downloads.enqueue(
    person(user),
    "learner",
    packageRequest(targets, ctx, reserved?.requestId),
  );
  expect(await worker.tick("rv04-worker")).toEqual({ state: "succeeded" });
  if (reserved) {
    expect(job.id).toBe(reserved.jobId);
    const [row] = (
      await f.pg.query(
        "SELECT generation,output_key,state FROM learn_package_jobs WHERE id=$1",
        [job.id],
      )
    ).rows;
    expect(row).toMatchObject({
      generation: reserved.generation,
      output_key: reserved.key,
      state: "succeeded",
    });
  }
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
    ...(reserved ? { reserved } : {}),
  });
  return url;
}

export async function saveDraft() {
  draftDigest = (
    await importCourse(f.db, person("manager"), course, draftDigest)
  ).draftDigest;
}

export async function reopenFixture() {
  f = await fixture(path.join(directory, "db"), false);
}

export async function reopenMaterials() {
  materials = await openLocalMaterials(f.pg, directory, issuer.publicKey);
}
