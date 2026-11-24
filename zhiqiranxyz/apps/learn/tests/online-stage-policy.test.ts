import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import prompts from "../../tool/quality/prompt-workshop-v1.json";
import qa from "../../tool/acceptance/document-qa-cases.v1.json";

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
  const stage = task[3];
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
  const plan = {
    ...base,
    result: "APPROVED",
    isolation: "non-production",
    approvedBy: "test",
    targetId: "parser-example",
    groups,
    startsAt: iso(0),
    endsAt: iso(3600),
  };
  const report = {
    ...base,
    mode: "real",
    targetId: plan.targetId,
    startedAt: iso(0),
    endedAt: iso(2400),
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
  };
  return {
    plan,
    dir,
    receipt,
    report,
    seal,
    preflight: () => authorization(receipt, dir),
    check: (group: string) => verifyGroup(receipt, dir, group),
  };
}

function course() {
  return {
    subject: "prompt-basics",
    guest: { state: "ready", lesson: { id: "prompt-basics.what-is-a-prompt" } },
    third: { state: "ready", lesson: { id: "prompt-basics.rewrite-a-prompt" } },
    lockedLessonId: "prompt-basics.model-demo",
    unpaid: { state: "purchase_required" },
    entitled: {
      state: "ready",
      lesson: {
        id: "prompt-basics.model-demo",
        study: { video: { segments: ["seg"] } },
      },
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
      replaced: 403,
      revoked: 403,
    },
  };
}
const rehearsal = {
  migrationId: "migration",
  rollbackId: "rollback",
  migratedAt: iso(1),
  rolledBackAt: iso(2),
  freeLessonState: "ready",
  paidLessonState: "purchase_required",
  checkoutEnabled: false,
  oldWorkerLeases: 0,
  statuses: { adp: 403, retiredPath: 404, revokedOriginal: 403 },
  completedToolRuns: { prompt: "p", qa: "q" },
};

it("binds three I02 subgroups and both P packages to real suites and the required predecessors", async () => {
  const { selectSuite, requiredReceipts } = await load("stage-policy.mjs");
  const parts = ["01", "02", "03"].flatMap(
    (n) => selectSuite("I", "L2-I02-" + n).assertions,
  );
  expect(parts).toHaveLength(3);
  expect(selectSuite("I", "L2-I02").assertions).toEqual(parts);
  for (const task of ["L2-P01", "L2-P02"])
    expect(selectSuite("P", task).assertions).toHaveLength(2);
  expect(requiredReceipts("P", "L2-P02")).toEqual(["L2-G-I", "L2-P01"]);
  expect(selectSuite("I", "L2-I01").assertions).toHaveLength(7);
});

it("rejects stale, absent, replaced, out-of-window or fixture evidence", async () => {
  const x = await example("L2-P02", { course: course(), rehearsal });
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
    Object.entries({ cold: 100, page: 200, frame: 30, sync: 100 }).map(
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
    videos: sessions.slice(0, 10).map((s) => ({
      account: s.account,
      height: 720,
      durationSeconds: 600,
      bitrateMbps: 2,
      captionsLoaded: true,
      startedAt: iso(300),
      endedAt: iso(2100),
    })),
    requests,
    samples,
    browser: "test-browser",
    network: "isolated",
    videoDigest: "b".repeat(64),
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
