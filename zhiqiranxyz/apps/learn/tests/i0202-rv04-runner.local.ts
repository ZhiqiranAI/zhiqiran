import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import { afterAll, describe, expect, it } from "vitest";
import type { PublishCandidate } from "@zhiqiranxyz/core/courses/publishing";
import {
  readRV04Admission,
  type RV04LocalAdmission,
} from "../scripts/i0202-rv04-admission.mjs";
import { subject } from "../scripts/rv04-local/index.mjs";
import {
  approve,
  cleanupRV04Fixture,
  context,
  conversion,
  course,
  directory,
  downloads,
  f,
  hit,
  link,
  makeZip,
  objects,
  offering,
  open,
  packageRequest,
  people,
  prepare,
  publish,
  record,
  register,
  saveDraft,
  setupRV04Fixture,
  source,
  startSession,
  use,
  type Artifact,
} from "./rv04-fixture";
import { person } from "./platform-fixture";
import { sha } from "./publishing-fixture";

function localAdmission() {
  const admission = process.env.RV04_LOCAL_ADMISSION;
  if (!admission || !process.env.RV04_EVIDENCE_PATH)
    throw Error("RV04_LOCAL_RUNNER_REQUIRES_ADMISSION");
  const git = (args: string[]) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  const bytes = readFileSync(admission);
  expect(sha(bytes)).toBe(process.env.RV04_LOCAL_ADMISSION_SHA256);
  return readRV04Admission({
    admission,
    receipt: JSON.parse(bytes.toString("utf8")),
    sha: git(["rev-parse", "HEAD"]),
    dirty: !!git(["status", "--porcelain"]),
    env: process.env,
    validateOnly: false,
    localRun: true,
    verifyFrozen: () => {
      throw Error("RV04_FORMAL_FORBIDDEN");
    },
  });
}

function target(candidate: PublishCandidate) {
  expect(candidate.targets).toHaveLength(1);
  return candidate.targets[0];
}

async function storedSha(key: string) {
  const { stream } = await objects.getObjectStream(key);
  const buffers: Buffer[] = [];
  for await (const value of stream) buffers.push(Buffer.from(value));
  return sha(Buffer.concat(buffers));
}

describe.sequential("RV04 independent local slice", () => {
  let admitted: RV04LocalAdmission | undefined;
  let initialized = false;

  afterAll(async () => {
    if (!initialized) return;
    const scratch = directory;
    await cleanupRV04Fixture();
    await expect(stat(scratch)).rejects.toMatchObject({ code: "ENOENT" });
    record("phase", {
      id: "CLEANUP_LOCAL",
      result: "PASS",
      scratchRemoved: true,
      formalCleanup: "NOT_RUN",
    });
  });

  it("L1I0202-PRE validates the exact synthetic scope and reads back empty local storage", async () => {
    const packet = localAdmission();
    expect(packet).toMatchObject({
      profile: "SYNTHETIC_OFFLINE",
      formalResult: "NOT_RUN",
      resources: { courseId: subject, offeringId: offering },
    });
    expect(packet.resources.cohorts.map((row) => row.classId)).toEqual(
      people.map((p) => p.classId),
    );
    expect(packet.inputs.map((input) => input.version)).toEqual(["A", "B"]);
    expect(new Set(packet.inputs.map((input) => input.fileSha256)).size).toBe(
      2,
    );
    expect(new Set(packet.inputs.map((input) => input.sourceSha256)).size).toBe(
      2,
    );
    const jobs = new Map(
      packet.resources.packageJobs.map((job) => [job.requestId, job.jobId]),
    );
    initialized = true;
    await setupRV04Fixture({
      jobId: (requestId) => jobs.get(requestId) ?? randomUUID(),
      lessonCodes: ["D02"],
    });

    for (const table of [
      "learn_course_publications",
      "learn_rv04_material",
      "learn_package_jobs",
    ]) {
      expect((await f.pg.query("SELECT * FROM " + table)).rows).toHaveLength(0);
    }
    const grant = (
      await f.pg.query(
        "SELECT user_id, capability FROM learn_publish_grants WHERE subject_id=$1 AND capability IN ('artifact_review','publish') ORDER BY capability",
        [subject],
      )
    ).rows;
    expect(grant).toEqual([
      { user_id: "reviewer", capability: "artifact_review" },
      { user_id: "publisher", capability: "publish" },
    ]);
    expect(
      (await f.pg.query("SELECT actor FROM learn_rv04_operator")).rows,
    ).toEqual([{ actor: "operator" }]);
    const inputKeys = packet.inputs.map(
      (input) => "learn/local-editions/" + input.fileSha256 + ".pdf",
    );
    const outputKeys = packet.resources.packageJobs.map((job) => job.key);
    for (const key of [...inputKeys, ...outputKeys])
      await expect(objects.headObject(key)).rejects.toMatchObject({
        code: "ENOENT",
      });
    record("phase", {
      id: "L1I0202-PRE",
      result: "PASS",
      candidateSha: packet.candidateSha,
      profile: packet.profile,
      cohorts: packet.resources.cohorts,
      inputs: packet.inputs.map(({ version, fileSha256, sourceSha256 }, i) => ({
        version,
        fileSha256,
        sourceSha256,
        approvedFixtureKey: packet.resources.pdfKeys[i],
        localKey: inputKeys[i],
      })),
      expectedAbsentPackageKeys: outputKeys,
      roles: grant,
      realPreflight: "NOT_RUN",
    });
    admitted = packet;
  }, 30000);

  it("L1I0202-RV04 serves only the current independently approved PDF and ZIP to each cohort", async () => {
    if (!admitted) throw Error("RV04_PRE_REQUIRED");
    const packet = admitted;
    const [a, b] = packet.inputs;
    const src = course.lessons[0].blocks.find(
      (block) => block.id === source("D02"),
    )!;
    const job = (version: "A" | "B", index: number) =>
      packet.resources.packageJobs.find(
        (row) =>
          row.version === version &&
          row.cohort === packet.resources.cohorts[index].slot,
      )!;
    const pdfKey = (hash: string) => "learn/local-editions/" + hash + ".pdf";
    const packages = () =>
      f.pg.query(
        "SELECT id,generation,output_key FROM learn_package_jobs ORDER BY id",
      );
    async function setSource(input: typeof a) {
      src.markdown = input.source;
      await saveDraft();
      const [draft] = (
        await f.pg.query<{ payload: typeof course }>(
          "SELECT payload FROM learn_subject_drafts WHERE subject_id=$1",
          [subject],
        )
      ).rows;
      expect(
        sha(
          draft.payload.lessons[0].blocks.find((block) => block.id === src.id)!
            .markdown,
        ),
      ).toBe(input.sourceSha256);
    }
    async function add(input: typeof a) {
      const entry = await register(
        "rv04-guide-" + input.version.toLowerCase(),
        [
          {
            id: "guide",
            bytes: input.pdf,
            format: "pdf",
            sources: [src.id],
            uses: [use("D02")],
            required: true,
          },
        ],
      );
      expect(await storedSha(pdfKey(input.fileSha256))).toBe(input.fileSha256);
      return entry;
    }
    async function assertAlumni() {
      const [row] = (
        await f.pg.query(
          "SELECT state,alumni_access_enabled FROM learn_classes WHERE id=$1",
          [people[2].classId],
        )
      ).rows;
      expect(row).toEqual({ state: "archived", alumni_access_enabled: true });
    }
    async function denyOld(index: number, old: Artifact, url: string) {
      for (const path of [link(old, context(index)), url]) {
        await hit(people[index].user, path, 403);
        await hit(people[index].user, path, 403, "HEAD");
        await hit(people[index].user, path, 403, "GET", "bytes=0-7");
      }
    }

    await setSource(a);
    const first = await add(a);
    const original = await approve(
      await prepare(first.map((entry) => entry.spec)),
      first,
    );
    const oldTarget = target(original);
    expect(oldTarget.fileSha256).toBe(a.fileSha256);
    await publish(original);
    for (const i of [0, 1, 2]) await startSession(context(i));
    await f.pg.query(
      "UPDATE learn_classes SET state='archived',alumni_access_enabled=true WHERE id=$1",
      [people[2].classId],
    );
    await assertAlumni();
    const oldLinks: { url: string; sha256: string }[] = [];
    for (const [i, person] of people.entries()) {
      expect(
        sha(await hit(person.user, link(oldTarget, context(i)), 200)),
      ).toBe(a.fileSha256);
      const reserved = job("A", i);
      const url = await makeZip(i, [oldTarget], context(i), reserved);
      oldLinks.push({ url, sha256: await storedSha(reserved.key) });
    }
    record("transition", {
      step: "A_APPROVED",
      candidateId: original.id,
      approvalTarget: oldTarget.id,
    });

    await setSource(b);
    await expect(
      prepare(first.map((entry) => entry.spec)),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    for (const [i, person] of people.entries()) {
      expect(
        sha(await hit(person.user, link(oldTarget, context(i)), 200)),
      ).toBe(a.fileSha256);
      expect(sha(await hit(person.user, oldLinks[i].url, 200))).toBe(
        oldLinks[i].sha256,
      );
    }
    record("transition", {
      step: "B_DRAFT_A_STILL_CURRENT",
      sourceSha256: b.sourceSha256,
    });
    await publish(await approve(await prepare([]), []));
    expect(
      (
        await f.pg.query(
          "SELECT body_digest FROM learn_content_items WHERE id=$1",
          [src.id],
        )
      ).rows,
    ).toEqual([{ body_digest: b.sourceSha256 }]);
    for (const i of [0, 1]) await open(context(i));
    await assertAlumni();
    for (const [i, person] of people.entries()) {
      await hit(person.user, link(oldTarget, context(i)), 403);
      await hit(person.user, oldLinks[i].url, 403);
    }
    record("transition", {
      step: "B_SOURCE_PUBLISHED_A_LINKS_RETIRED",
      sourceSha256: b.sourceSha256,
    });

    const next = await add(b);
    const pendingRequired = await approve(
      await prepare(next.map((entry) => entry.spec)),
      [],
    );
    await expect(publish(pendingRequired)).rejects.toMatchObject({
      code: "DATA_CONFLICT",
    });
    const pending = await approve(
      await prepare(next.map(({ spec }) => ({ ...spec, required: false }))),
      [],
    );
    await publish(pending);
    for (const i of [0, 1]) await open(context(i));
    await assertAlumni();
    const pendingTarget = target(pending);
    expect(pendingTarget.approved).toBe(false);
    for (const [i, member] of people.entries()) {
      await denyOld(i, oldTarget, oldLinks[i].url);
      expect(await storedSha(job("A", i).key)).toBe(oldLinks[i].sha256);
      await hit(member.user, link(pendingTarget, context(i)), 403);
      await hit(member.user, link(pendingTarget, context(i)), 403, "HEAD");
      await hit(
        member.user,
        link(pendingTarget, context(i)),
        403,
        "GET",
        "bytes=0-7",
      );
      const request = packageRequest(
        [pendingTarget],
        context(i),
        job("B", i).requestId,
      );
      await expect(
        downloads.enqueue(person(member.user), "learner", request),
      ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
      await expect(objects.headObject(job("B", i).key)).rejects.toMatchObject({
        code: "ENOENT",
      });
      record("package-denial", {
        cohort: packet.resources.cohorts[i].slot,
        reason: "ACCESS_DENIED",
      });
    }
    expect(await storedSha(pdfKey(a.fileSha256))).toBe(a.fileSha256);
    expect((await packages()).rows).toHaveLength(3);
    record("transition", {
      step: "B_PENDING_DENIED",
      candidateId: pending.id,
      approvalTarget: pendingTarget.id,
    });

    const current = await approve(
      await prepare(next.map((entry) => entry.spec)),
      next,
    );
    const approved = target(current);
    expect(approved.approved).toBe(true);
    expect(approved.fileSha256).toBe(b.fileSha256);
    expect(approved.bindingId).toBe(pendingTarget.bindingId);
    expect(approved.bindingId).not.toBe(oldTarget.bindingId);
    await publish(current);
    for (const i of [0, 1]) await open(context(i));
    await assertAlumni();
    for (const [i, member] of people.entries()) {
      const url = link(approved, context(i));
      expect(sha(await hit(member.user, url, 200))).toBe(b.fileSha256);
      await hit(member.user, url, 200, "HEAD");
      expect(await hit(member.user, url, 206, "GET", "bytes=0-7")).toEqual(
        b.pdf.subarray(0, 8),
      );
      await makeZip(i, [approved], context(i), job("B", i));
      await hit(member.user, link(oldTarget, context(i)), 403);
      await hit(member.user, oldLinks[i].url, 403);
    }
    expect((await packages()).rows).toEqual(
      packet.resources.packageJobs.map((job) => ({
        id: job.jobId,
        generation: job.generation,
        output_key: job.key,
      })),
    );
    await hit("u2", link(approved, context(0)), 403);
    await hit("anonymous", link(approved, context(0)), 401);
    await f.pg.query(
      "UPDATE learn_classes SET alumni_access_enabled=false WHERE id=$1",
      [people[2].classId],
    );
    await hit("alumni", link(approved, context(2)), 403);
    expect(
      (
        await f.pg.query("SELECT state FROM learn_classes WHERE id=$1", [
          people[2].classId,
        ])
      ).rows,
    ).toEqual([{ state: "archived" }]);
    expect(conversion).not.toHaveBeenCalled();
    record("transition", {
      step: "B_APPROVED",
      candidateId: current.id,
      approvalTarget: approved.id,
    });
    record("phase", {
      id: "L1I0202-RV04",
      result: "PASS",
      candidateSha: packet.candidateSha,
      cohorts: packet.resources.cohorts.map((row) => row.slot),
      alumniRemainedArchived: true,
      packages: 6,
      oldPdfStillStored: true,
      previewConversionCalls: 0,
      formalResult: "NOT_RUN",
    });
  }, 30000);
});
