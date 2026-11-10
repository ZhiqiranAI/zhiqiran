import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixture } from "./platform-fixture";
import { setupPublishing, sha } from "./publishing-fixture";
import type { PublishCandidate } from "@zhiqiranxyz/core/courses/publishing";

const origin = "http://127.0.0.1:3020";
const subject = "sample-inquiry";
const courseRoute = "/api/manage/courses";
const publication = courseRoute + "/" + subject + "/publication";
const packages = "/api/learner/packages";
const classA = "publish-class";
const classB = "publish-class-b";
const original = new URL("../content/fixtures/publishing/input.txt", import.meta.url);
const expiry = "2098-01-01T00:00:00Z";
const identities = ["manager", "reviewer", "publisher", "teacher", "u1", "u2"] as const;
type Identity = (typeof identities)[number];
type Command = Record<string, unknown>;

let store: Awaited<ReturnType<typeof fixture>>;
let setup: Awaited<ReturnType<typeof setupPublishing>>;
let directory: string;
let bytes: Buffer;
let runtime: ReturnType<typeof createRuntime>;
const credentials = new Map<Identity, { cookie: string; csrf: string }>();

beforeAll(async () => {
  store = await fixture();
  setup = await setupPublishing(store);
  setup.plan.trialUsers.push({ userId: "u2", surface: "learner" });
  await store.pg.exec(`
    INSERT INTO learn_trial_test_accounts VALUES('u2','2099-01-01',false);
    INSERT INTO learn_people_admins VALUES('manager','sample-inquiry','2099-01-01',false);
    INSERT INTO learn_classes(id,subject_id,offering_id,access_until)
      VALUES('publish-class-b','sample-inquiry','publish-offline','2099-01-01');
    INSERT INTO learn_memberships(class_id,user_id,access_until)
      VALUES('publish-class-b','u2','2099-01-01');
    UPDATE learn_enrollments SET class_id='publish-class-b' WHERE id='publish-e2';
    DELETE FROM learn_memberships WHERE class_id='publish-class' AND user_id='u2';
    INSERT INTO learn_class_teachers VALUES
      ('publish-class','teacher','2099-01-01',false), ('publish-class-b','teacher','2099-01-01',false);
  `);
  directory = await mkdtemp(path.join(tmpdir(), "learn-i02-01-"));
  bytes = await readFile(original);
  const objectName = sha(bytes) + ".txt";
  const objectsDir = path.join(directory, "local-edition-objects");
  await mkdir(objectsDir);
  await writeFile(path.join(objectsDir, objectName), bytes);
  const objectKey = "learn/local-editions/" + objectName;
  await store.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready')",
    [objectKey, subject, sha(bytes), bytes.length],
  );
  await store.pg.query(
    "UPDATE learn_assets SET object_key=$1 WHERE id='publish-input'", [objectKey],
  );
  const authority = createFixtureAuthority();
  const objects = fixtureDeliveryObjects(directory);
  runtime = createRuntime(readConfig({}), authority, fetch, async () => store.db, undefined, async () => objects);
  for (const identity of identities) {
    const cookie = "zr_xyz_session=" + authority.login(identity);
    const response = await runtime.api(new Request(origin + "/api/auth/session", { headers: { cookie } }));
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data.user.userId).toBe(identity);
    credentials.set(identity, { cookie, csrf: data.csrfToken });
  }
}, 30000);

afterAll(async () => {
  try {
    await store?.pg.close();
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
});

function call(identity: Identity | null, route: string, command?: Command, headers?: HeadersInit, method?: string) {
  const requestHeaders = new Headers(headers);
  if (identity) {
    const auth = credentials.get(identity)!;
    requestHeaders.set("cookie", auth.cookie);
    if (command) {
      requestHeaders.set("origin", origin);
      requestHeaders.set("x-csrf-token", auth.csrf);
      requestHeaders.set("content-type", "application/json");
    }
  }
  return runtime.api(new Request(origin + route, {
    headers: requestHeaders,
    method: method ?? (command ? "POST" : "GET"),
    body: command ? JSON.stringify(command) : undefined,
  }));
}

async function data<T>(identity: Identity, route: string, command?: Command, status = 200): Promise<T> {
  const response = await call(identity, route, command);
  const body = await response.json();
  expect(response.status, [route, command?.action, body.error?.code ?? body.data?.code].filter(Boolean).join(" ")).toBe(status);
  return body.data;
}

function publishCommand(candidate: PublishCandidate) {
  return {
    action: "publish",
    candidateId: candidate.id,
    candidateDigest: candidate.candidateDigest,
    publishNonce: candidate.publishNonce,
    expectedDraftDigest: candidate.draftDigest,
    expectedCurrentDigest: candidate.baseDigest,
    expectedReviewRevision: candidate.reviewRevision,
  };
}

async function editAndReview(text: string) {
  const draft = await data<{course: typeof setup.course; draftDigest: string}>("manager", courseRoute + "/" + subject);
  draft.course.lessons[0].blocks[0].markdown = text;
  const edited = await data<{draftDigest: string}>("manager", courseRoute, {
    course: draft.course, expectedDigest: draft.draftDigest,
  });
  const current = await data<{currentDigest: string | null}>("manager", publication);
  const prepared = await data<{candidateId: string; candidateDigest: string}>("manager", publication, {
    action: "prepare", expectedDraftDigest: edited.draftDigest,
    expectedCurrentDigest: current.currentDigest, plan: setup.plan,
  });
  const reviewer = async () => {
    const state = await data<{candidates: PublishCandidate[]}>("reviewer", publication);
    return state.candidates.find((item) => item.id === prepared.candidateId)!;
  };
  const candidate = await reviewer();
  expect(candidate).toBeDefined();
  expect((await call("publisher", publication, publishCommand(candidate))).status).toBe(409);
  const ref = { candidateId: candidate.id, candidateDigest: candidate.candidateDigest };
  const preview = publication + "?" + new URLSearchParams(ref);
  expect((await call("manager", publication, { ...ref, action: "review", kind: "content", approved: true, evidence: "synthetic" })).status).toBe(403);
  await data("reviewer", preview);
  for (const kind of ["content", "safety"]) {
    await data("reviewer", publication, { ...ref, action: "review", kind, approved: true, evidence: "I02_01_SYNTHETIC" });
  }
  for (const target of candidate.targets.filter((item) => !item.reuse)) {
    await data("reviewer", publication, {
      ...ref, action: "artifact-review", targetId: target.id, fingerprint: target.fingerprint,
      approved: true, evidence: "I02_01_INSPECTED:" + sha(bytes),
    });
  }
  return reviewer();
}

function classroom(cls: string) {
  return "/api/teacher/classes/" + cls + "/classroom";
}

async function classroomWrite<T>(cls: string, command: Command): Promise<T> {
  const current = await data<{revision: number; policyFingerprint: string}>("teacher", classroom(cls));
  return data<T>("teacher", classroom(cls), {
    requestId: randomUUID(), expectedRevision: current.revision, expectedPolicy: current.policyFingerprint, ...command,
  });
}

function cohort(classId: string, enrollmentId: string, teachingSessionId: string) {
  const context = { kind: "cohort", classId, enrollmentId, teachingSessionId };
  return {
    context,
    lesson: `/api/learner/classes/${classId}/sessions/${teachingSessionId}?` + new URLSearchParams({ enrollmentId }),
  };
}

it("L1I0201-LOCAL completes separate cohort release, direct access, exact original and ZIP, then revokes only the closed cohort", async () => {
  const marker = "I02_01_PUBLISHED_LEARNER";
  const candidate = await editAndReview(marker);
  await data("publisher", publication, publishCommand(candidate));
  expect(JSON.stringify(await data("teacher", "/api/teacher/courses/" + subject))).toContain("TEACHER_ONLY_SENTINEL");

  const lessonId = setup.course.lessons[0].id;
  const create = (cls: string) => classroomWrite<{sessionId: string}>(cls, {
    action: "create_session", lessonId, title: "I02-01 " + cls, scheduledAt: "2090-01-01T00:00:00Z",
  });
  const a = cohort(classA, "publish-e1", (await create(classA)).sessionId);
  const b = cohort(classB, "publish-e2", (await create(classB)).sessionId);
  expect((await call("u1", a.lesson)).status).toBe(403);
  const classState = await data<{revision: number; policyFingerprint: string}>("teacher", classroom(classA));
  expect((await call("u1", classroom(classA), {
    action: "open_initial", sessionId: a.context.teachingSessionId,
    requestId: randomUUID(), expectedRevision: classState.revision,
    expectedPolicy: classState.policyFingerprint,
  })).status).toBe(403);
  expect((await call("u1", a.lesson)).status).toBe(403);
  await classroomWrite(classA, { action: "open_initial", sessionId: a.context.teachingSessionId });
  expect((await call("u2", b.lesson)).status).toBe(403);
  await classroomWrite(classB, { action: "open_initial", sessionId: b.context.teachingSessionId });
  for (const [learner, own, other] of [["u1", a, b], ["u2", b, a]] as const) {
    const payload = JSON.stringify(await data(learner, own.lesson));
    expect(payload).toContain(marker);
    expect(payload).not.toMatch(/TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|objectKey/);
    expect((await call(learner, other.lesson)).status).toBe(403);
    expect((await call(learner, "/api/teacher/courses/" + subject)).status).toBe(403);
    expect((await call(learner, classroom(own.context.classId))).status).toBe(403);
  }

  const bindingId = candidate.targets.find((item) => item.assetId === "publish-input")!.bindingId;
  const download = (access: typeof a) => "/api/learner/assets/publish-input/download?" +
    new URLSearchParams({ bindingId, context: JSON.stringify(access.context) });
  const head = await call("u1", download(a), undefined, undefined, "HEAD");
  expect(head.status).toBe(200);
  expect(head.headers.get("content-length")).toBe(String(bytes.length));
  expect(head.headers.has("location")).toBe(false);
  expect(await head.text()).toBe("");
  const range = await call("u1", download(a), undefined, { range: "bytes=0-4" });
  expect(range.status).toBe(206);
  expect(range.headers.get("content-range")).toBe(`bytes 0-4/${bytes.length}`);
  expect(Buffer.from(await range.arrayBuffer())).toEqual(bytes.subarray(0, 5));
  const full = await call("u2", download(b));
  expect(full.status).toBe(200);
  expect(sha(Buffer.from(await full.arrayBuffer()))).toBe(sha(bytes));
  expect((await call("u2", download(a))).status).toBe(403);
  expect((await call(null, download(a))).status).toBe(401);

  const job = await data<{id: string}>("u1", packages, {
    requestId: randomUUID(), inputs: [{ assetId: "publish-input", bindingId }],
    context: a.context, delegateSeconds: 300,
  }, 202);
  const jobRoute = packages + "/" + job.id;
  await expect.poll(async () => (await data<{state: string}>("u1", jobRoute)).state, { timeout: 5000 }).toBe("succeeded");
  const zip = await call("u1", jobRoute + "/download");
  expect(zip.status).toBe(200);
  expect(zip.headers.has("location")).toBe(false);
  const archive = path.join(directory, "observed.zip");
  await writeFile(archive, Buffer.from(await zip.arrayBuffer()));
  const inspectZip = `
import hashlib, json, sys, zipfile

with zipfile.ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None
    (entry,) = json.loads(archive.read("manifest.json"))["files"]
    assert sorted(archive.namelist()) == sorted(["manifest.json", entry["name"]])
    original = archive.read(entry["name"])
    assert entry["sha256"] == sys.argv[2] == hashlib.sha256(original).hexdigest()
    assert entry["size"] == len(original)
print("PASS")
`;
  expect(execFileSync("python3", ["-c", inspectZip, archive, sha(bytes)], {
    encoding: "utf8",
  }).trim()).toBe("PASS");
  expect((await call("u2", jobRoute + "/download")).status).toBe(403);

  const next = await editAndReview("I02_01_ROLLED_BACK_LEARNER");
  const snapshot = async () => (await store.pg.query(`
    SELECT
      (SELECT to_jsonb(p) FROM learn_course_publications p WHERE p.subject_id=$1) AS current,
      (SELECT jsonb_agg(to_jsonb(b) ORDER BY b.id) FROM learn_access_bindings b WHERE b.subject_id=$1) AS bindings,
      (SELECT count(*) FROM learn_publication_outbox WHERE subject_id=$1) AS outbox,
      (SELECT count(*) FROM learn_audit_events WHERE action='course.publish.trial') AS audit
  `, [subject])).rows;
  const before = await snapshot();
  await store.pg.exec(`
    CREATE FUNCTION learn_i0201_late_failure() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'I0201_LATE_FAILURE'; END $$;
    CREATE TRIGGER i0201_late_failure BEFORE INSERT ON learn_publication_outbox
      FOR EACH ROW EXECUTE FUNCTION learn_i0201_late_failure();
  `);
  try {
    expect((await call("publisher", publication, publishCommand(next))).status).toBe(503);
  } finally {
    await store.pg.exec("DROP TRIGGER i0201_late_failure ON learn_publication_outbox; DROP FUNCTION learn_i0201_late_failure()");
  }
  expect(await snapshot()).toEqual(before);
  const candidates = await data<{candidates: PublishCandidate[]}>("reviewer", publication);
  expect(candidates.candidates.find((item) => item.id === next.id)?.state).toBe("prepared");
  const retained = JSON.stringify(await data("u2", b.lesson));
  expect(retained).toContain(marker);
  expect(retained).not.toContain("I02_01_ROLLED_BACK_LEARNER");
  expect((await call("u2", download(b), undefined, undefined, "HEAD")).status).toBe(200);

  const people = await data<{subjects: {id: string; revision: number}[]}>("manager", "/api/manage/classes");
  await data("manager", "/api/manage/classes", {
    subjectId: subject, expectedRevision: people.subjects.find((item) => item.id === subject)!.revision,
    action: "class_policy", classId: classA, state: "archived", alumniAccess: false, accessUntil: expiry,
  });
  expect((await call("u1", a.lesson)).status).toBe(403);
  expect((await call("u1", download(a), undefined, undefined, "HEAD")).status).toBe(403);
  expect((await call("u1", jobRoute + "/download")).status).toBe(403);
  expect((await call("u2", b.lesson)).status).toBe(200);
  expect((await call("u2", download(b), undefined, undefined, "HEAD")).status).toBe(200);
}, 45000);
