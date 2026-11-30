import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import prompts from "../../tool/quality/prompt-workshop-v1.json";
import qa from "../../tool/acceptance/document-qa-cases.v1.json";
import registry from "../deploy/units.json";

const load = (file: string) =>
  import(
    /* @vite-ignore */ new URL("../scripts/" + file, import.meta.url).href
  );
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});
const iso = (s: number) =>
  new Date(Date.UTC(2020, 0, 1) + s * 1000).toISOString();
const binding = {
  candidateSha: "a".repeat(40),
  imageDigest: "sha256:" + "b".repeat(64),
  configDigest: "c".repeat(64),
  environmentDigest: "d".repeat(64),
  releaseScope: "test-scope",
};

// These in-memory examples exercise the parser only. No stage receipt is issued.
async function example(task: string, observations: Record<string, unknown>) {
  const { verifyGroup, authorization } = await load(
    "online-stage-evidence.mjs",
  );
  const { selectSuite } = await load("stage-policy.mjs");
  const stage = task.endsWith("-RELEASE") ? "RELEASE" : task[3];
  const base = { ...binding, task, stage };
  const groups = selectSuite(stage, task).assertions.map((id: string) =>
    id.slice(10).toLowerCase(),
  );
  const dir = mkdtempSync(path.join(tmpdir(), "learn-stage-"));
  dirs.push(dir);
  function seal(file: string, value: unknown) {
    const bytes = JSON.stringify(value);
    writeFileSync(path.join(dir, file), bytes);
    return { file, sha256: createHash("sha256").update(bytes).digest("hex") };
  }
  const source = seal("redacted.json", { requestId: "local-parser-example" });
  const runbook = seal("runbook.json", { steps: "reviewed release path" });
  const production = stage === "RELEASE";
  const plan = {
    ...base,
    result: "APPROVED",
    isolation: production ? "production" : "non-production",
    approvedBy: "test",
    targetId: "parser-example",
    groups,
    startsAt: iso(0),
    endsAt: iso(3600),
    runbook,
    course: {
      profile: "prompt-basics-markdown-pdf",
      learner: "student",
      unpaid: "other",
      mentor: "teacher",
      pdf: { sha256: "1".repeat(64), bytes: 123 },
    },
    changeId: "change",
    sqlPlanDigest: "2".repeat(64),
    contentDigest: "3".repeat(64),
    artifactDigest: "4".repeat(64),
    runningDigests: Object.fromEntries(Object.keys(registry.units).map(
      (unit) => [unit, unit === "learn-web" ? binding.imageDigest : "sha256:" + "4".repeat(64)],
    )),
  };
  const report = {
    ...base,
    mode: "real",
    targetId: plan.targetId,
    startedAt: iso(0),
    endedAt: iso(2400),
    source,
  };
  const stageEvidence = Object.fromEntries(
    Object.entries(observations).map(([group, data]) => [
      group,
      seal(group + ".json", { ...report, group, observations: data }),
    ]),
  );
  const receipt = {
    ...base,
    stageAuthorization: seal("authorization.json", plan),
    stageEvidence,
    receipts: {},
  };
  return {
    plan,
    dir,
    receipt,
    report,
    seal,
    setGroup: (group: string, observations: unknown) => {
      stageEvidence[group] = seal(group + ".json", { ...report, group, observations });
    },
    preflight: () => authorization(receipt, dir),
    check: (group: string) => verifyGroup(receipt, dir, group),
  };
}

function course() {
  const intro = "prompt-basics.what-is-a-prompt";
  const restricted = "prompt-basics.rewrite-a-prompt";
  const lesson = (id: string) => ({ id, format: "text", blocks: [{ markdown: "Synthetic text" }] });
  const hidden = {
    lessonId: restricted, status: 404, data: { state: "not_found" },
  };
  return {
    subject: "prompt-basics",
    guest: {
      account: null, requestId: "public", lessonId: intro, status: 200,
      data: { state: "ready", authenticated: false, lesson: lesson(intro) },
    },
    privateGuest: { ...hidden, requestId: "guest-denied", account: null },
    unpaid: { ...hidden, requestId: "unpaid-denied", account: "other" },
    entitled: {
      account: "student", requestId: "entitled", lessonId: restricted, status: 200,
      data: {
        state: "ready", authenticated: true, entitled: true, lesson: lesson(restricted),
        continuationEnrollmentId: "enrollment",
        downloads: { items: [{ assetId: "prompt-basics.original", bindingId: "binding" }] },
      },
    },
    continuation: {
      lessonId: restricted, enrollmentId: "enrollment", independentSecondSession: true,
      beforeRevision: 0, afterRevision: 1,
    },
    submission: { attemptId: "first", owner: "student" },
    feedback: {
      attemptId: "first",
      currentResult: "mentor_confirmed",
      mentor: "teacher",
    },
    retest: {
      attemptId: "second",
      sourceAttemptId: "first",
      owner: "student",
      state: "recorded",
    },
    exported: {
      owner: "student",
      attemptId: "first",
      bytes: 212,
      filename: "personal-evidence.zip",
      otherAccountStatus: 403,
    },
    originalStatuses: {
      get: 200,
      head: 200,
      range: 206,
      anonymous: 401,
      unpaid: 403,
      replaced: 403,
      revoked: 403,
    },
    original: {
      assetId: "prompt-basics.original", bindingId: "binding", mime: "application/pdf",
      sha256: "1".repeat(64), bytes: 123, headBytes: 123, rangeMatchesGet: true,
    },
  };
}
function smoke(source: { file: string; sha256: string }) {
  return Object.fromEntries([
    ["https-sso-logout", {}], ["course-roles", {}], ["private-original", {}],
    ["personal-export", {}], ["workers-converter", {}], ["prompt-workshop", { runId: "p" }],
    ["document-qa", { runId: "q" }], ["retired-paths", {}], ["adp-closed", {}],
    ["payments-closed", { alipay: "closed", wechat: "closed", simulatedApi: "disabled" }],
  ].map(([id, extra]) => [id, { result: "PASS", source, ...(extra as object) }]));
}
function releaseSteps(
  plan: Awaited<ReturnType<typeof example>>["plan"],
  source: { file: string; sha256: string },
) {
  return [
    { id: "backup-drain", backupId: "backup", oldWorkerLeases: 0 },
    { id: "forward-sql", sqlPlanDigest: plan.sqlPlanDigest, schemaDigest: "a".repeat(64) },
    { id: "restricted-start", imageDigest: binding.imageDigest, artifactDigest: plan.artifactDigest,
      runningDigests: plan.runningDigests },
    { id: "smoke", checks: smoke(source) },
    { id: "open-workshop" }, { id: "open-document-qa" },
    { id: "content-and-handoff", contentDigest: plan.contentDigest, releaseDigest: "8".repeat(64),
      onCall: "sre", rollbackOwner: "release", monitoringRef: "dashboard" },
  ].map((step, i) => ({ ...step, at: iso(i + 1), result: "PASS", operator: "operator", source }));
}
const rehearsal = {
  migrationId: "migration",
  rollbackId: "rollback",
  migratedAt: iso(2),
  rolledBackAt: iso(8),
  freeLessonState: "ready",
  privateLessonStatus: 404,
  checkoutEnabled: false,
  oldWorkerLeases: 0,
  statuses: { adp: 403, retiredPath: 404, revokedOriginal: 403 },
  completedToolRuns: { prompt: "p", qa: "q" },
};

it("binds I02, P and RELEASE to real suites, outside the controlled F report", async () => {
  const { selectSuite, requiredReceipts, isRealStageTestFile } = await load("stage-policy.mjs");
  const parts = ["01", "02", "03"].flatMap(
    (n) => selectSuite("I", "L2-I02-" + n).assertions,
  );
  expect(parts).toHaveLength(3);
  expect(selectSuite("I", "L2-I02").assertions).toEqual(parts);
  for (const task of ["L2-P01", "L2-P02"])
    expect(selectSuite("P", task).assertions).toHaveLength(2);
  expect(requiredReceipts("P", "L2-P02")).toEqual(["L2-G-I", "L2-P01"]);
  expect(selectSuite("I", "L2-I01").assertions).toHaveLength(7);
  const release = selectSuite("RELEASE", "L2-RELEASE");
  expect(release.assertions).toEqual(["L2-TARGET-RELEASE"]);
  expect(release.files.every(isRealStageTestFile)).toBe(true);
  expect(isRealStageTestFile("tests/course-release.test.ts")).toBe(false);
  expect(requiredReceipts("RELEASE", "L2-RELEASE")).toEqual(["L2-G-F", "L2-G-I", "L2-G-P"]);
});

it("rejects stale, absent, replaced, out-of-window or fixture evidence", async () => {
  const x = await example("L2-P02", { course: course(), rehearsal });
  x.setGroup("rehearsal", {
    ...rehearsal, runbookDigest: x.plan.runbook.sha256, smokeAfterRollback: smoke(x.report.source),
    steps: releaseSteps(x.plan, x.report.source),
  });
  x.check("course");
  x.check("rehearsal");
  for (const override of [
    { candidateSha: "stale" },
    { imageDigest: "wrong" },
    { mode: "fixture" },
    { endedAt: iso(4000) },
    { observations: {} },
  ]) {
    x.receipt.stageEvidence.course = x.seal("course.json", {
      ...x.report,
      group: "course",
      observations: course(),
      ...override,
    });
    expect(() => x.check("course")).toThrow();
  }
  x.receipt.stageEvidence.course.sha256 = "0".repeat(64);
  expect(() => x.check("course")).toThrow(/digest/);
  delete x.receipt.stageEvidence.rehearsal;
  expect(() => x.check("course")).toThrow(/observations/);
  x.receipt.stageAuthorization = x.seal("plan.json", {
    ...x.plan,
    result: "DRAFT",
  });
  expect(x.preflight).toThrow();
});

it("uses the same private Markdown lesson for the unpaid and entitled accounts and proves PDF revocation", async () => {
  const x = await example("L2-I02-01", { course: course() });
  x.check("course");
  for (const corrupt of [
    (data: ReturnType<typeof course>) => { data.unpaid.lessonId = "prompt-basics.model-demo"; },
    (data: ReturnType<typeof course>) => { data.unpaid.account = data.entitled.account; },
    (data: ReturnType<typeof course>) => { data.entitled.data.lesson.format = "video"; },
    (data: ReturnType<typeof course>) => { data.continuation.independentSecondSession = false; },
    (data: ReturnType<typeof course>) => { data.originalStatuses.revoked = 200; },
    (data: ReturnType<typeof course>) => { data.original.sha256 = "0".repeat(64); },
  ]) {
    const invalid = course();
    corrupt(invalid);
    x.setGroup("course", invalid);
    expect(() => x.check("course")).toThrow();
  }
});

it("requires an approved production target, the rehearsed runbook, and smoke before promotion", async () => {
  const { readRealAdmission } = await load("real-admission.mjs");
  const x = await example("L2-RELEASE", { release: {} });
  const gates = Object.fromEntries(["L2-G-F", "L2-G-I", "L2-G-P"].map((id) => {
    const gate = {
      ...binding, id, result: "PASS", sha: binding.candidateSha,
      environmentDigest: "5".repeat(64), configDigest: "6".repeat(64),
      runbookDigest: x.plan.runbook.sha256,
      artifactDigest: x.plan.artifactDigest,
      runningDigests: x.plan.runningDigests,
    };
    const ref = x.seal(id + ".json", gate);
    return [id, { ...gate, evidence: ref.file, evidenceDigest: ref.sha256 }];
  }));
  Object.assign(x.receipt.receipts, gates);
  const admit = () => readRealAdmission(
    "RELEASE", "L2-RELEASE",
    path.join(x.dir, x.seal("admission.json", { ...x.receipt, version: 1 }).file),
    false, { sha: binding.candidateSha, dirty: false },
  );
  expect(admit().receipt.task).toBe("L2-RELEASE");
  const steps = releaseSteps(x.plan, x.report.source);
  const release = { changeId: x.plan.changeId, runbookDigest: x.plan.runbook.sha256, steps };
  x.setGroup("release", release);
  x.check("release");
  x.setGroup("release", { ...release, steps: [...steps.slice(0, 3), steps[4], steps[3], ...steps.slice(5)] });
  expect(() => x.check("release")).toThrow();
  x.setGroup("release", { ...release, steps: steps.map((step) =>
    step.id === "smoke" ? { ...step, checks: { ...step.checks, "adp-closed": { result: "NOT_RUN" } } } : step,
  ) });
  expect(() => x.check("release")).toThrow();
  x.receipt.stageAuthorization = x.seal("authorization.json", {
    ...x.plan, runbook: x.seal("other-runbook.json", { steps: "unrehearsed" }),
  });
  expect(x.preflight).toThrow(/unrehearsed/);
  x.receipt.stageAuthorization = x.seal("authorization.json", { ...x.plan, isolation: "non-production" });
  expect(x.preflight).toThrow();
  delete (x.receipt.receipts as Record<string, unknown>)["L2-G-I"];
  expect(admit).toThrow("MISSING_ADMISSION_RECEIPT:L2-G-I");
});

it("validates frozen quality cases, citations, unique runs and actual billing recovery records", async () => {
  const workshop = prompts.cases.flatMap((c) =>
    [1, 2, 3].map((round) => ({
      caseId: c.id,
      round,
      runId: c.id + round,
      output: c.prompt,
      constraintsRetained: true,
      factsRetained: true,
      usable: true,
    })),
  );
  const answers = qa.cases.flatMap((c) =>
    [1, 2, 3].map((round) => ({
      caseId: c.id,
      round,
      runId: c.id + round,
      dispatches: Number(c.expected !== "denied"),
      denied: c.expected === "denied",
      result:
        c.expected === "denied"
          ? null
          : {
              schema: "document-qa-result-v1",
              status: c.expected,
              citations: (c.quotes ?? []).map((q) => {
                const start = c.texts[q.source - 1].indexOf(q.quote);
                return { source: q.source, start, end: start + q.quote.length };
              }),
            },
    })),
  );
  const comparisons = prompts.comparisons.map((c) => {
    const side = {
      model: "sample",
      parameters: {},
      input: c.testInput,
      output: "example",
    };
    return {
      caseId: c.id,
      a: { ...side, runId: c.id + "a" },
      b: { ...side, runId: c.id + "b" },
    };
  });
  const quality = { model: "sample", workshop, answers, comparisons };
  const recovery = {
    beforeWorker: "w1",
    afterWorker: "w2",
    providerTransaction: "tx",
    providerAmount: 2,
    providerUnits: 9,
    providerCurrency: "CNY",
    ledger: [{ transaction: "tx", units: 9, amount: 2, currency: "CNY" }],
    unknownAutomaticResends: 0,
    revokedCitationStatus: 403,
    oldDelegationStatus: 403,
    lateResultDelivered: false,
  };
  const x = await example("L2-I02", { course: course(), quality, recovery });
  for (const group of ["course", "quality", "recovery"]) x.check(group);
  workshop[1].runId = workshop[0].runId;
  const y = await example("L2-I02-02", { quality });
  expect(() => y.check("quality")).toThrow(/duplicate/);
});

it("recomputes P01 sample coverage, latency and isolated recovery times", async () => {
  const points = (count: number, period: number) =>
    Array.from({ length: count }, (_, i) => iso(300 + i * period));
  const sessions = Array.from({ length: 20 }, (_, i) => ({
    account: String(i),
    reads: points(60, 30),
    saves: points(30, 60),
  }));
  const samples = Object.fromEntries(
    Object.entries({ cold: 100, page: 200, sync: 100 }).map(
      ([key, count]) => [
        key,
        points(count, 1).map((at, i) => ({ at, ms: 180, id: String(i) })),
      ],
    ),
  );
  const requests = [0, 1, 2].flatMap((batch) =>
    ["prompt", "prompt", "ab", "qa", "qa"].map((kind, i) => {
      const id = batch + "-" + i;
      return {
        batch,
        kind,
        id,
        account: String(i),
        startedAt: iso(300 + batch * 899),
        acceptedMs: 5,
        executionMs: 10,
        status: "succeeded",
        dispatchIds: kind === "ab" ? [id + "a", id + "b"] : [id],
      };
    }),
  );
  const load = {
    warmupStartedAt: iso(0),
    sampleStartedAt: iso(300),
    sampleEndedAt: iso(2100),
    sessions,
    requests,
    samples,
    browser: "test-browser",
    network: "isolated",
    bandwidthMbps: 20,
    rttMs: 80,
    dueDelayMs: 20,
    recoveredDueDelayMs: 20,
  };
  const snapshot = Object.fromEntries(
    ["permissions", "deletions", "progress", "content", "retests"].map((k) => [
      k,
      "a".repeat(64),
    ]),
  );
  const restore = {
    backupId: "test-backup",
    faultAt: iso(100),
    lastRecoveredWriteAt: iso(1),
    restoreStartedAt: iso(110),
    serviceReadyAt: iso(200),
    before: snapshot,
    restored: snapshot,
  };
  const x = await example("L2-P01", { load, restore });
  x.check("load");
  x.check("restore");
  samples.cold.pop();
  const y = await example("L2-P01", {
    load,
    restore: { ...restore, lastRecoveredWriteAt: iso(-90000) },
  });
  expect(() => y.check("load")).toThrow(/insufficient/);
  expect(() => y.check("restore")).toThrow();
});

it("checks actual bytes of the G-I and P01 predecessor receipts before admitting P02", async () => {
  const { readRealAdmission } = await load("real-admission.mjs");
  const x = await example("L2-P02", { course: course(), rehearsal });
  const receipts = Object.fromEntries(
    ["L2-G-I", "L2-P01"].map((id) => {
      const record = {
        ...binding,
        id,
        sha: binding.candidateSha,
        result: id === "L2-P01" ? "DONE" : "PASS",
      };
      const ref = x.seal(id + ".json", record);
      return [
        id,
        { ...record, evidence: ref.file, evidenceDigest: ref.sha256 },
      ];
    }),
  );
  const admission = { version: 1, ...x.receipt, receipts };
  const write = () =>
    path.join(x.dir, x.seal("admission.json", admission).file);
  const check = () =>
    readRealAdmission("P", "L2-P02", write(), false, {
      sha: binding.candidateSha,
      dirty: false,
    });
  expect(check().receipt.task).toEqual("L2-P02");
  const foreign = x.seal("foreign.json", {
    ...receipts["L2-P01"],
    imageDigest: "sha256:" + "f".repeat(64),
  });
  Object.assign(receipts["L2-P01"], {
    evidence: foreign.file,
    evidenceDigest: foreign.sha256,
  });
  expect(check).toThrow("INVALID_ADMISSION_EVIDENCE:L2-P01");
});
