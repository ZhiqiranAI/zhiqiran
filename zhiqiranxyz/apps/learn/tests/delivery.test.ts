import { it, expect } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  cpSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
const load = (name: string) =>
  import(
    /* @vite-ignore */ new URL("../scripts/" + name, import.meta.url).href
  );
const app = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(app, ".artifacts/f0802-delivery");
const H = (c: string) => c.repeat(64),
  S = (c: string) => c.repeat(40);
const clone = (x: any) => JSON.parse(JSON.stringify(x));
async function fixture(stage = "I", phase = "L1") {
  const p = await load("delivery-policy.mjs"),
    s = await load("delivery-scope.mjs");
  const dir = mkdtempSync(path.join(tmpdir(), "learn-delivery-"));
  const names: string[] = phase === "L1"
    ? ["learn-converter", "learn-web", "learn-worker", "www"]
    : s.units;
  const ref = (file: string, value: any) => {
    const body = Buffer.from(JSON.stringify(value));
    writeFileSync(path.join(dir, file), body);
    return { file, sha256: s.sha256(body) };
  };
  const m: any = {
    version: 1,
    phase,
    stage,
    operation: "deploy",
    candidateSha: S("a"),
    runId: "run-17",
    environment: "isolated",
    configDigest: H("b"),
    lockDigest: H("c"),
    expectedDeploymentDigest: H("d"),
    contentDigest: H("e"),
    autoDDL: false,
    restoreContent: false,
    restoreGrants: false,
    artifacts: {},
    receipts: {},
  };
  const scope = s.analyzeScope(
    {
      candidateSha: m.candidateSha,
      phase,
      event: "push",
      ref: "refs/heads/main",
      baselines: {},
    },
    { exists: () => true, isAncestor: () => true, diff: () => [] },
  );
  const ctx: any = {
    environment: m.environment,
    configDigest: m.configDigest,
    contentDigest: m.contentDigest,
    currentDeploymentDigest: m.expectedDeploymentDigest,
    scope,
    latestSha: m.candidateSha,
    ref: "refs/heads/main",
    fleetUnits: names,
    phaseUnits: { [phase]: names },
    runningArtifacts: {},
    unitConfigs: {},
    tagDigests: {},
    baseDigests: {},
    dependencies: {
      "learn-web": ["learn-worker"],
      "learn-worker": ["learn-converter"],
      www: ["learn-web"],
    },
    contracts: {
      schema: H("1"),
      jobs: H("2"),
      auth: H("3"),
      permissions: H("4"),
    },
    readEvidence: (f: string) => p.readLocalEvidence(dir, f),
    isAncestor: () => true,
  };
  ctx.targets = Object.fromEntries(
    names.map((u) => [
      u,
      u === "learn-worker" ? ["preview", "collector"] : [u],
    ]),
  );
  m.targets = clone(ctx.targets);
  m.authenticationRevision = ctx.authenticationRevision = "synthetic-auth-v1";
  for (const [i, u] of names.entries()) {
    ctx.unitConfigs[u] = H("b");
    ctx.baseDigests[u] = "sha256:" + H("5");
    m.artifacts[u] = {
      sourceSha: m.candidateSha,
      runId: m.runId,
      tag: m.candidateSha + "-" + m.runId,
      repository: "fixture.invalid/" + u,
      digest: "sha256:" + (i + 6).toString(16).repeat(64),
      lockDigest: m.lockDigest,
      configDigest: ctx.unitConfigs[u],
      baseDigest: ctx.baseDigests[u],
      provides: H((i + 6).toString(16)),
      accepts: {
        ...Object.fromEntries(
          Object.entries(ctx.contracts).map(([k, v]) => [k, [v]]),
        ),
      },
    };
  }
  for (const u of names)
    for (const v of ctx.dependencies[u] ?? [])
      m.artifacts[u].accepts["unit:" + v] = [m.artifacts[v].provides];
  const seal = () => {
    for (const a of Object.values<any>(m.artifacts))
      ctx.tagDigests[a.repository + ":" + a.tag] = a.digest;
    m.affectedUnits = ctx.scope.deployUnits;
    m.scopeDigest = p.fingerprint(ctx.scope);
    for (const [u, a] of Object.entries<any>(m.artifacts)) {
      const { buildEvidence, ...data } = a;
      a.buildEvidence = ref("build-" + u + ".json", {
        id: "build:" + u,
        result: "PASS",
        ...data,
      });
    }
    const artifactDigest = p.artifactSetDigest(m.artifacts);
    for (const g of ["F", "I", "P"]) {
      const id = m.phase + "-G-" + g;
      m.receipts[id] = ref("gate-" + g + ".json", {
        id,
        result: "PASS",
        sha: m.candidateSha,
        ...(g === "F"
          ? {}
          : {
              artifactDigest,
              configDigest: m.configDigest,
              environment: m.environment,
            }),
      });
    }
    return m;
  };
  seal();
  const probes = () =>
    ref("probes.json", {
      id: "post-deploy",
      result: "PASS",
      candidateDigest: p.fingerprint(m),
      artifactDigest: p.artifactSetDigest(m.artifacts),
      environment: m.environment,
      configDigest: m.configDigest,
      checks: names.flatMap((u) =>
        s.registry.units[u].health.map((h: string) => u + ":" + h),
      ),
    });
  return {
    p,
    s,
    m,
    ctx,
    dir,
    ref,
    seal,
    probes,
    close: () => rmSync(dir, { recursive: true, force: true }),
  };
}
it("F0802-MULTI compares all commits from each unit's last successful target, including rename/deletion, instead of push before", async () => {
  const s = await load("delivery-scope.mjs"),
    dir = mkdtempSync(path.join(tmpdir(), "learn-scope-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const put = (f: string, t: string) => {
    mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    writeFileSync(path.join(dir, f), t);
  };
  const commit = () => {
    git("add", ".");
    git("commit", "-qm", "synthetic local scope");
    return git("rev-parse", "HEAD").trim();
  };
  try {
    git("init", "-q");
    git("config", "user.email", "fixture@example.invalid");
    git("config", "user.name", "Local fixture");
    put("zhiqiranxyz/apps/learn/old.ts", "first");
    const base = commit();
    git("mv", "zhiqiranxyz/apps/learn/old.ts", "zhiqiranxyz/apps/learn/new.ts");
    const before = commit();
    put("zhiqiranxyz/apps/www/new.ts", "third");
    const head = commit();
    const result = s.analyzeScope(
      {
        candidateSha: head,
        ref: "refs/heads/main",
        event: "push",
        before,
        baselines: {
          "learn-web": base,
          "learn-worker": base,
          "learn-converter": base,
          www: before,
        },
      },
      s.localGit(dir),
    );
    expect(result.byUnit["learn-web"].files).toContain(
      "zhiqiranxyz/apps/learn/old.ts",
    );
    expect(result.byUnit["learn-web"].files).toContain(
      "zhiqiranxyz/apps/learn/new.ts",
    );
    expect(result.byUnit.www.files).toEqual(["zhiqiranxyz/apps/www/new.ts"]);
    expect(result.deployUnits).toHaveLength(4);
    mkdirSync(output, { recursive: true });
    writeFileSync(
      path.join(output, "scope-multi.json"),
      JSON.stringify({ base, before, head, ...result }, null, 2),
    );
    const input = path.join(dir, "event.json");
    writeFileSync(
      input,
      JSON.stringify({
        candidateSha: head,
        ref: "refs/heads/main",
        event: "push",
        baselines: Object.fromEntries(
          result.checkUnits.map((u: string) => [u, base]),
        ),
      }),
    );
    const cli = spawnSync(
      process.execPath,
      [path.join(app, "scripts/delivery-cli.mjs"), "scope", input, dir],
      { encoding: "utf8", env: process.env },
    );
    expect(cli.status, cli.stderr).toBe(0);
    expect(JSON.parse(cli.stdout).externalActions).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);
it("F0802-SCOPE maps all shared/auth/build roots and distinct learn/tool/www consumers; only proved unrelated paths skip", async () => {
  const s = await load("delivery-scope.mjs");
  for (const f of [
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "package.json",
    "turbo.json",
    "zhiqiranxyz/packages/core/a.ts",
    "zhiqiran-shared/a.ts",
    "tooling/a.ts",
    "scripts/a.mjs",
    ".github/workflows/a.yml",
    "zhiqiranxyz/apps/api/auth.ts",
    "unknown-root.bin",
  ])
    expect(s.impact(f)).toEqual(s.units);
  expect(s.impact("zhiqiranxyz/apps/www/a.ts")).toEqual(["www"]);
  expect(s.impact("zhiqiranxyz/apps/tool/a.ts")).toContain("tool-worker");
  expect(s.impact("zhiqiranxyz/apps/learn/a.ts")).toContain("learn-converter");
  const r = s.analyzeScope(
    {
      candidateSha: S("a"),
      ref: "refs/heads/feature",
      event: "pull_request",
      baselines: Object.fromEntries(s.units.map((u: string) => [u, S("b")])),
    },
    {
      exists: () => true,
      isAncestor: () => true,
      diff: () => ["zhiqiran-mvp/only.ts"],
    },
  );
  expect(r.deployUnits).toEqual([]);
  expect(r.publishBranch).toBe(false);
  expect(
    Object.values<any>(r.byUnit).every((v) => v.reason === "PROVEN_UNRELATED"),
  ).toBe(true);
  expect(() => s.impact("../pnpm-lock.yaml")).toThrow();
  expect(() => s.impact("path\\hidden")).toThrow();
});
it("F0802-FALLBACK full related checks on first/missing history/non-ancestor/analysis failure, and unavailable tool never passes", async () => {
  const s = await load("delivery-scope.mjs");
  for (const scenario of [
    "FIRST_DEPLOYMENT",
    "BASE_UNAVAILABLE",
    "BASE_NOT_ANCESTOR",
    "ANALYSIS_FAILED",
  ]) {
    const r = s.analyzeScope(
      {
        candidateSha: S("a"),
        event: "push",
        ref: "refs/heads/main",
        baselines:
          scenario === "FIRST_DEPLOYMENT"
            ? {}
            : Object.fromEntries(s.units.map((u: string) => [u, S("b")])),
      },
      {
        exists: (x: string) => x === S("a") || scenario !== "BASE_UNAVAILABLE",
        isAncestor: () => scenario !== "BASE_NOT_ANCESTOR",
        diff: () => {
          throw Error("git unavailable");
        },
      },
    );
    expect(r.deployUnits).toHaveLength(4);
    expect(r.unavailableUnits).toEqual([]);
    expect(
      Object.values<any>(r.byUnit).every(
        (v) => v.full && v.reason === scenario,
      ),
    ).toBe(true);
  }
  const r = s.analyzeScope(
    {
      candidateSha: S("a"),
      event: "push",
      ref: "refs/heads/main",
      baselines: Object.fromEntries(s.units.map((u: string) => [u, S("b")])),
    },
    {
      exists: () => true,
      isAncestor: () => true,
      diff: () => ["zhiqiranxyz/apps/tool/worker.ts"],
    },
  );
  expect(r.unavailableUnits).toEqual(["tool-web", "tool-worker"]);
  const l2 = s.analyzeScope(
    { candidateSha: S("a"), phase: "L2", event: "push", ref: "refs/heads/main",
      baselines: Object.fromEntries(s.units.map((u: string) => [u, S("b")])) },
    { exists: () => true, isAncestor: () => true, diff: () => ["zhiqiranxyz/apps/tool/worker.ts"] },
  );
  expect(l2.unavailableUnits).toEqual([]);
  expect(l2.buildUnits).toEqual(expect.arrayContaining(["tool-web", "tool-worker", "learn-web", "www"]));
  expect(() =>
    s.analyzeScope(
      { candidateSha: "--all", event: "push" },
      { exists: () => true },
    ),
  ).toThrow("CANDIDATE_NOT_AVAILABLE");
});
it("F0802-MANIFEST validates exact multi-unit SHA/run/tag/digest/lock/config/build evidence and retains actual unchanged running versions", async () => {
  const f = await fixture();
  try {
    expect(f.p.validateCandidate(f.m, f.ctx).result).toBe(
      "ELIGIBLE_LOCAL_POLICY_ONLY",
    );
    for (const mutate of [
      (m: any) => delete m.artifacts.www,
      (m: any) => (m.artifacts.www.tag = "latest"),
      (m: any) => (m.artifacts.www.digest = "sha256:bad"),
      (m: any) => (m.artifacts.www.sourceSha = S("b")),
      (m: any) => (m.artifacts.www.runId = "other"),
      (m: any) => (m.artifacts.www.baseDigest = "node:22"),
      (m: any) => (m.artifacts.www.lockDigest = H("f")),
      (m: any) => (m.artifacts.www.configDigest = H("f")),
      (m: any) => (m.artifacts.www.provides = H("f")),
    ]) {
      const m = clone(f.m);
      mutate(m);
      expect(() => f.p.validateCandidate(m, f.ctx)).toThrow();
    }
    f.ctx.scope = {
      ...f.ctx.scope,
      deployUnits: ["www"],
      buildUnits: ["www"],
      checkUnits: ["www"],
    };
    f.ctx.runningArtifacts = clone(f.m.artifacts);
    for (const u of ["learn-web", "learn-worker", "learn-converter"]) {
      f.m.artifacts[u].sourceSha = S("b");
      f.m.artifacts[u].tag = S("b") + "-" + f.m.runId;
    }
    f.seal();
    f.ctx.runningArtifacts = clone(f.m.artifacts);
    expect(() => f.p.validateCandidate(f.m, f.ctx)).not.toThrow();
    f.ctx.runningArtifacts["learn-web"].digest = "sha256:" + H("f");
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow(
      "UNCHANGED_UNIT_NOT_RUNNING",
    );
  } finally {
    f.close();
  }
});
it("F0802-GATES stage prerequisites must be nonempty exact evidence bytes and matching source/artifacts/config/target; no F substitutes for I/P", async () => {
  const f = await fixture("RELEASE");
  try {
    expect(f.p.validateCandidate(f.m, f.ctx).gateResult).toBe("NOT_RUN");
    for (const id of ["L1-G-F", "L1-G-I", "L1-G-P"]) {
      const m = clone(f.m);
      delete m.receipts[id];
      expect(() => f.p.validateCandidate(m, f.ctx)).toThrow("MISSING_EVIDENCE");
    }
    const mutations = [
      { result: "FAIL" },
      { sha: S("b") },
      { environment: "production" },
      { artifactDigest: H("f") },
      { configDigest: H("f") },
    ];
    for (const patch of mutations) {
      const m = clone(f.m);
      const old = JSON.parse(f.ctx.readEvidence(m.receipts["L1-G-P"].file));
      m.receipts["L1-G-P"] = f.ref("bad-gate.json", { ...old, ...patch });
      expect(() => f.p.validateCandidate(m, f.ctx)).toThrow(
        "STALE_OR_FAILED_EVIDENCE",
      );
    }
    const m = clone(f.m);
    m.receipts["L1-G-F"].sha256 = H("f");
    expect(() => f.p.validateCandidate(m, f.ctx)).toThrow(
      "EVIDENCE_DIGEST_MISMATCH",
    );
    f.ctx.scope.unavailableUnits = ["tool-worker"];
    f.seal();
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow(
      "UNIMPLEMENTED_AFFECTED_UNIT",
    );
  } finally {
    f.close();
  }
});
it("F0802-GATES checks preceding RELEASE ancestry and digest before later-phase admission", async () => {
  const f = await fixture("I", "L3");
  try {
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow("MISSING_EVIDENCE");
    f.m.baseReleaseDigest = H("f");
    f.m.receipts["L2-RELEASE"] = f.ref("prior.json", {
      id: "L2-RELEASE",
      result: "DONE",
      sha: S("b"),
      releaseDigest: H("f"),
    });
    f.ctx.isAncestor = () => false;
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow(
      "BASE_RELEASE_NOT_INCLUDED",
    );
    f.ctx.isAncestor = () => true;
    expect(() => f.p.validateCandidate(f.m, f.ctx)).not.toThrow();
  } finally {
    f.close();
  }
});
it("admits the online L2 fleet with verified empty or existing target baseline and without L1 release evidence", async () => {
  const f = await fixture("I", "L2");
  try {
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow("L2_TARGET_BASELINE_REQUIRED");
    f.ctx.baselineSchemaDigest = H("a");
    for (const kind of ["empty", "existing"]) {
      f.m.targetBaseline = { kind, ...f.ref("target-baseline.json", {
        id: "L2-target-baseline", result: "VERIFIED", kind,
        environment: f.m.environment, targetsDigest: f.p.fingerprint(f.m.targets),
        deploymentDigest: f.m.expectedDeploymentDigest, schemaDigest: f.ctx.baselineSchemaDigest,
      }) };
      expect(f.p.validateCandidate(f.m, f.ctx).externalActions).toBe(false);
    }
    expect(() => f.p.validateCandidate(f.m, { ...f.ctx, baselineSchemaDigest: H("b") }))
      .toThrow("STALE_OR_FAILED_EVIDENCE:schemaDigest");
    expect(() => f.p.validateCandidate({ ...f.m, artifacts: { ...f.m.artifacts, "tool-worker": undefined } }, f.ctx)).toThrow();
    expect(Object.keys(f.m.receipts)).not.toContain("L1-RELEASE");
  } finally {
    f.close();
  }
});
it("rehearses I01 target and execution evidence binding entirely with synthetic local files", async () => {
  const f = await fixture("I", "L2");
  try {
    const { loadI01Inputs, validateI01Runtime, validateI01Target } = await load("i01-policy.mjs");
    const origins = {
      learn: "https://learn.sandbox.example.com", tool: "https://tool.sandbox.example.com",
      auth: "https://auth.sandbox.example.com", www: "https://www.sandbox.example.com",
    };
    const target = {
      environment: f.m.environment, isolation: "non-production", baselineKind: "existing",
      schemaDigest: H("7"), deploymentDigest: f.m.expectedDeploymentDigest, targetsDigest: f.p.fingerprint(f.m.targets),
      origins,
      testUsers: { learner: "learner", logout: "other" },
      databases: {
        learn: { role: "learn_web_runtime", fingerprint: f.s.sha256("db.sandbox.example.com:5432/learn") },
        tool: { role: "tool_web_runtime", fingerprint: f.s.sha256("db.sandbox.example.com:5432/tool") },
      },
    };
    const receipt: any = {
      candidateSha: f.m.candidateSha, configDigest: f.m.configDigest,
      environmentDigest: f.p.fingerprint(target), imageDigest: f.m.artifacts["learn-web"].digest,
      receipts: { "L2-G-F": { evidenceDigest: f.m.receipts["L2-G-F"].sha256 } },
    };
    const now = Date.now();
    const plan = {
      version: 1, id: "L2-I01-target", result: "APPROVED", candidateSha: receipt.candidateSha,
      configDigest: receipt.configDigest, target,
      authorization: { operator: "fixture-operator", approvedBy: "fixture-reviewer",
        startsAt: new Date(now - 60_000).toISOString(), endsAt: new Date(now + 60_000).toISOString(),
        scopes: ["target-probe", "readonly-sql", "test-session-logout"] },
    };
    receipt.i01Target = f.ref("approved-target.json", plan);
    expect(loadI01Inputs(receipt, f.dir, true)).toEqual({ target });
    expect(() => loadI01Inputs(receipt, f.dir)).toThrow("I01_MISSING_EVIDENCE_DIGEST");
    expect(() => validateI01Target(plan, receipt, now + 60_000)).toThrow("I01_AUTHORIZATION_REQUIRED");
    expect(() => validateI01Target(plan, { ...receipt, candidateSha: S("b") }, now)).toThrow("I01_TARGET_NOT_APPROVED");

    const env = {
      LEARN_ADAPTER_MODE: "real", DB_PROVIDER: "aliyun_pg", DB_SSL_MODE: "verify-full",
      DB_SSL_CA_FILE: "/synthetic/ca.pem",
      TOOL_ADAPTER_MODE: "real", LEARN_AUTH_ORIGIN: origins.auth, TOOL_AUTH_ORIGIN: origins.auth,
      LEARN_ORIGIN: origins.learn, TOOL_ORIGIN: origins.tool,
      DATABASE_URL: "postgres://learn_web_runtime:synthetic@db.sandbox.example.com/learn",
      TOOL_DATABASE_URL: "postgres://tool_web_runtime:synthetic@db.sandbox.example.com/tool",
    };
    expect(() => validateI01Runtime(target, env)).not.toThrow();
    expect(() => validateI01Runtime(target, { ...env, TOOL_ORIGIN: origins.www })).toThrow("I01_RUNTIME_ORIGIN_MISMATCH");
    expect(() => validateI01Runtime(target, { ...env, DATABASE_URL: env.TOOL_DATABASE_URL })).toThrow("I01_DATABASE_TARGET_MISMATCH");
    f.ctx.baselineSchemaDigest = target.schemaDigest;
    f.m.targetBaseline = { kind: target.baselineKind, ...f.ref("baseline.json", {
      id: "L2-target-baseline", result: "VERIFIED", kind: target.baselineKind,
      environment: target.environment, targetsDigest: target.targetsDigest,
      deploymentDigest: target.deploymentDigest, schemaDigest: target.schemaDigest,
    }) };
    const hashSql = (file: string) => f.s.sha256(readFileSync(path.join(app, "db/initialization", file)));
    const migrationReceipt = {
      id: "L2-I01-migration", result: "VERIFIED", candidateSha: receipt.candidateSha, environmentDigest: receipt.environmentDigest,
      baselineKind: target.baselineKind, beforeSchemaDigest: target.schemaDigest, contractSchemaDigest: f.ctx.contracts.schema,
      sql048Sha256: hashSql("048-retire-offline-teaching.sql"),
      sql049Sha256: hashSql("049-online-retirement-fence.sql"),
      permissionsSha256: hashSql("permissions.sql"),
    };
    const execution = {
      version: 1, id: "L2-I01-execution", environmentDigest: receipt.environmentDigest,
      delivery: { manifest: f.m, context: f.ctx }, probes: f.probes(),
      migration: f.ref("migration.json", migrationReceipt),
      sample: { assetId: "asset", bindingId: "binding", enrollmentId: "enrollment", userId: "learner", logoutUserId: "other", size: 12, sha256: H("7") },
    };
    receipt.i01Execution = f.ref("execution.json", execution);
    expect(loadI01Inputs(receipt, f.dir).delivery?.externalActions).toBe(false);
    expect(() => loadI01Inputs({ ...receipt, i01Execution: { ...receipt.i01Execution, sha256: H("8") } }, f.dir))
      .toThrow("I01_EVIDENCE_DIGEST_MISMATCH");
    execution.migration = f.ref("migration.json", { ...migrationReceipt, sql049Sha256: H("8") });
    receipt.i01Execution = f.ref("execution.json", execution);
    expect(() => loadI01Inputs(receipt, f.dir)).toThrow("I01_MIGRATION_EVIDENCE_MISMATCH");
  } finally {
    f.close();
  }
});
it("F0802-STALE rejects wrong branch, PR, superseded SHA, wrong environment and stale target before any action", async () => {
  const f = await fixture();
  try {
    const tag = f.m.artifacts.www.repository + ":" + f.m.artifacts.www.tag;
    const originalTagDigest = f.ctx.tagDigests[tag];
    f.ctx.tagDigests[tag] = "sha256:" + H("f");
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow(
      "TAG_DIGEST_CHANGED",
    );
    f.ctx.tagDigests[tag] = originalTagDigest;
    for (const patch of [
      { latestSha: S("b") },
      { ref: "refs/heads/feature" },
      { environment: "other" },
      { currentDeploymentDigest: H("f") },
      { targets: {} },
      { authenticationRevision: "unobserved" },
    ])
      expect(() =>
        f.p.validateCandidate(f.m, { ...f.ctx, ...patch }),
      ).toThrow();
    f.ctx.scope.publishBranch = false;
    f.seal();
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow(
      "STALE_OR_UNTRUSTED_CANDIDATE",
    );
  } finally {
    f.close();
  }
});
it("F0802-CAS real durable local lock/revision serializes one environment and rechecks desired candidate before completion", async () => {
  const f = await fixture(),
    state = await load("delivery-state.mjs"),
    dir = path.join(f.dir, "state");
  try {
    const first = state.recordDesired(dir, f.m.environment, {
      sha: f.m.candidateSha,
      expectedRevision: 0,
      deploymentDigest: f.m.expectedDeploymentDigest,
    });
    const ticket = state.beginDelivery(dir, f.m, f.ctx, first.revision);
    expect(() => state.beginDelivery(dir, f.m, f.ctx, first.revision)).toThrow(
      "DELIVERY_PENDING_RECONCILIATION",
    );
    expect(() =>
      state.recordDesired(dir, f.m.environment, {
        sha: S("b"),
        expectedRevision: 0,
        deploymentDigest: f.m.expectedDeploymentDigest,
      }),
    ).toThrow("STALE_STATE_REVISION");
    state.recordDesired(dir, f.m.environment, {
      sha: S("b"),
      expectedRevision: 2,
      deploymentDigest: f.m.expectedDeploymentDigest,
    });
    expect(() =>
      state.completeDelivery(dir, f.m, f.ctx, {
        ticketId: ticket.id,
        result: "PASS",
        probeEvidence: f.probes(),
      }),
    ).toThrow("STALE_COMPLETION_REQUIRES_RECONCILIATION");
    const persisted = JSON.parse(
      readFileSync(path.join(dir, "state.json"), "utf8"),
    );
    expect(persisted.deploymentDigest).toBe(f.m.expectedDeploymentDigest);
    expect(persisted.pending.id).toBe(ticket.id);
    mkdirSync(path.join(dir, "lock"));
    expect(() =>
      state.recordDesired(dir, f.m.environment, {
        sha: S("b"),
        expectedRevision: 3,
        deploymentDigest: f.m.expectedDeploymentDigest,
      }),
    ).toThrow("ENVIRONMENT_BUSY_OR_UNCERTAIN");
    rmSync(path.join(dir, "lock"), { recursive: true });
    mkdirSync(output, { recursive: true });
    writeFileSync(
      path.join(output, "stale-state.json"),
      JSON.stringify(persisted, null, 2),
    );
  } finally {
    f.close();
  }
});
it("F0802-CAS unknown completion survives process restart and never clears pending or retries automatically", async () => {
  const f = await fixture(),
    s = await load("delivery-state.mjs"),
    dir = path.join(f.dir, "state");
  try {
    s.recordDesired(dir, f.m.environment, {
      sha: f.m.candidateSha,
      expectedRevision: 0,
      deploymentDigest: f.m.expectedDeploymentDigest,
    });
    const t = s.beginDelivery(dir, f.m, f.ctx, 1);
    s.completeDelivery(dir, f.m, f.ctx, { ticketId: t.id, result: "UNKNOWN" });
    const restartInput = path.join(f.dir, "restart.json");
    writeFileSync(
      restartInput,
      JSON.stringify({ manifest: f.m, context: f.ctx }),
    );
    const restarted = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import {readFileSync} from "node:fs"; import {beginDelivery} from ${JSON.stringify(new URL("../scripts/delivery-state.mjs", import.meta.url).href)}; const x=JSON.parse(readFileSync(process.argv[2],"utf8")); try {beginDelivery(process.argv[1],x.manifest,x.context,3);process.exitCode=2;} catch(e) {console.log(e.message);}`,
        dir,
        restartInput,
      ],
      { encoding: "utf8", env: process.env },
    );
    expect(restarted.status, restarted.stderr).toBe(0);
    expect(restarted.stdout.trim()).toBe("DELIVERY_PENDING_RECONCILIATION");
    mkdirSync(output, { recursive: true });
    writeFileSync(
      path.join(output, "unknown-restart.json"),
      JSON.stringify(
        {
          result: "PASS_LOCAL_PROCESS_RESTART_REFUSAL",
          exit: restarted.status,
          stdout: restarted.stdout,
          state: JSON.parse(readFileSync(path.join(dir, "state.json"), "utf8")),
        },
        null,
        2,
      ),
    );

    expect(
      JSON.parse(readFileSync(path.join(dir, "state.json"), "utf8")).pending
        .result,
    ).toBe("UNKNOWN");
    expect(() => s.beginDelivery(dir, f.m, f.ctx, 3)).toThrow(
      "DELIVERY_PENDING_RECONCILIATION",
    );
    expect(() =>
      s.completeDelivery(dir, f.m, f.ctx, {
        ticketId: t.id,
        result: "PASS",
        probeEvidence: f.probes(),
      }),
    ).toThrow("DELIVERY_PENDING_RECONCILIATION");
    expect(() =>
      s.completeDelivery(dir, f.m, f.ctx, { ticketId: t.id, result: "FAIL" }),
    ).toThrow("DELIVERY_PENDING_RECONCILIATION");
  } finally {
    f.close();
  }
});
it("F0802-PROBES API accepted alone cannot commit success; exact mixed-fleet health evidence is required, failures stop promotion", async () => {
  const f = await fixture(),
    s = await load("delivery-state.mjs"),
    dir = path.join(f.dir, "state");
  try {
    s.recordDesired(dir, f.m.environment, {
      sha: f.m.candidateSha,
      expectedRevision: 0,
      deploymentDigest: f.m.expectedDeploymentDigest,
    });
    const t = s.beginDelivery(dir, f.m, f.ctx, 1);
    expect(() =>
      s.completeDelivery(dir, f.m, f.ctx, { ticketId: t.id, result: "PASS" }),
    ).toThrow("MISSING_EVIDENCE");
    const bad = f.ref("probe-bad.json", {
      id: "post-deploy",
      result: "ACCEPTED",
    });
    expect(() =>
      s.completeDelivery(dir, f.m, f.ctx, {
        ticketId: t.id,
        result: "PASS",
        probeEvidence: bad,
      }),
    ).toThrow();
    const done = s.completeDelivery(dir, f.m, f.ctx, {
      ticketId: t.id,
      result: "PASS",
      probeEvidence: f.probes(),
    });
    expect(done.deploymentDigest).toBe(f.p.fingerprint(f.m));
    expect(done.history[0].result).toBe("PASS");
    const repeat = clone(f.m);
    repeat.expectedDeploymentDigest = done.deploymentDigest;
    expect(() =>
      s.beginDelivery(
        dir,
        repeat,
        { ...f.ctx, currentDeploymentDigest: done.deploymentDigest },
        done.revision,
      ),
    ).toThrow("DUPLICATE_DELIVERY");
    expect(() =>
      s.completeDelivery(dir, f.m, f.ctx, {
        ticketId: t.id,
        result: "PASS",
        probeEvidence: f.probes(),
      }),
    ).toThrow("INVALID_DELIVERY_TICKET");
    mkdirSync(output, { recursive: true });
    writeFileSync(
      path.join(output, "delivery-state.json"),
      JSON.stringify(done, null, 2),
    );
    writeFileSync(
      path.join(f.dir, "candidate-and-target.json"),
      JSON.stringify({ manifest: f.m, context: f.ctx }, null, 2),
    );
    cpSync(f.dir, path.join(output, "synthetic-inputs"), { recursive: true });
    const failedDir = path.join(f.dir, "failed");
    s.recordDesired(failedDir, f.m.environment, {
      sha: f.m.candidateSha,
      expectedRevision: 0,
      deploymentDigest: f.m.expectedDeploymentDigest,
    });
    const failed = s.beginDelivery(failedDir, f.m, f.ctx, 1);
    expect(
      s.completeDelivery(failedDir, f.m, f.ctx, {
        ticketId: failed.id,
        result: "FAIL",
      }).deploymentDigest,
    ).toBe(f.m.expectedDeploymentDigest);
  } finally {
    f.close();
  }
});
it("promotes the exact signed L2 fleet without a separate runbook or rehearsal context", async () => {
  const f = await fixture("RELEASE", "L2");
  try {
    f.m.environment = f.ctx.environment = "production";
    const integrationBinding = { environmentDigest: H("8"), configDigest: H("7") };
    f.ctx.baselineSchemaDigest = H("a");
    const kind = "existing";
    f.m.targetBaseline = { kind, ...f.ref("baseline.json", {
      id: "L2-target-baseline", result: "VERIFIED", kind,
      environment: f.m.environment, targetsDigest: f.p.fingerprint(f.m.targets),
      deploymentDigest: f.m.expectedDeploymentDigest, schemaDigest: f.ctx.baselineSchemaDigest,
    }) };
    const fleet = Object.fromEntries(Object.entries(f.m.artifacts).map(
      ([unit, artifact]) => [unit, (artifact as { digest: string }).digest],
    ));
    function gate(id: string, additional = {}) {
      return f.ref(id + ".json", {
        id, result: "PASS", sha: f.m.candidateSha,
        ...integrationBinding,
        artifactDigest: f.p.artifactSetDigest(f.m.artifacts), imageDigest: fleet["learn-web"],
        ...additional,
      });
    }
    f.m.receipts["L2-G-I"] = gate("L2-G-I", { configDigest: "" });
    f.m.receipts["L2-G-P"] = gate("L2-G-P", { runningDigests: fleet });
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow("L2_RELEASE_INTEGRATION_BINDING_REQUIRED");
    f.m.receipts["L2-G-I"] = gate("L2-G-I");
    expect(f.p.validateCandidate(f.m, f.ctx).result).toBe("ELIGIBLE_LOCAL_POLICY_ONLY");
    f.m.receipts["L2-G-P"] = gate("L2-G-P", { configDigest: H("9"), runningDigests: fleet });
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow("STALE_OR_FAILED_EVIDENCE:configDigest");
    f.m.receipts["L2-G-P"] = gate("L2-G-P", {
      runningDigests: { ...fleet, "tool-worker": "sha256:" + H("0") },
    });
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow("L2_RELEASE_UNREHEARSED_ARTIFACTS");
  } finally {
    f.close();
  }
});

it("F0802-ROLLBACK allows only explicitly approved compatible artifacts under current schema/jobs/auth/permissions with current content retained", async () => {
  const f = await fixture("RELEASE");
  try {
    f.m.operation = "rollback";
    f.ctx.latestSha = S("b");
    f.seal();
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow("MISSING_EVIDENCE");
    f.m.rollbackApproval = f.ref("rollback.json", {
      id: "rollback-approval",
      result: "APPROVED",
      candidateSha: f.m.candidateSha,
      environment: f.m.environment,
      expectedDeploymentDigest: f.m.expectedDeploymentDigest,
      artifactDigest: f.p.artifactSetDigest(f.m.artifacts),
      contentDigest: f.m.contentDigest,
      configDigest: f.m.configDigest,
    });
    expect(() => f.p.validateCandidate(f.m, f.ctx)).not.toThrow();
    for (const key of ["schema", "jobs", "auth", "permissions"])
      expect(() =>
        f.p.validateCandidate(f.m, {
          ...f.ctx,
          contracts: { ...f.ctx.contracts, [key]: H("f") },
        }),
      ).toThrow("INCOMPATIBLE_ARTIFACT");
    f.m.artifacts["learn-worker"].provides = H("f");
    f.seal();
    expect(() => f.p.validateCandidate(f.m, f.ctx)).toThrow(
      "INCOMPATIBLE_ARTIFACT",
    );
    f.m.artifacts["learn-worker"].provides = H("8");
    f.seal();
    for (const patch of [
      { autoDDL: true },
      { restoreContent: true },
      { restoreGrants: true },
      { contentDigest: H("f") },
    ])
      expect(() => f.p.validateCandidate({ ...f.m, ...patch }, f.ctx)).toThrow(
        "UNSAFE_DATA_ROLLBACK",
      );
    const receipt = f.p.validateCandidate(f.m, f.ctx);
    const coordinator = await load("delivery-state.mjs"),
      local = path.join(f.dir, "rollback-state");
    coordinator.recordDesired(local, f.m.environment, {
      sha: f.ctx.latestSha,
      expectedRevision: 0,
      deploymentDigest: f.m.expectedDeploymentDigest,
    });
    const ticket = coordinator.beginDelivery(local, f.m, f.ctx, 1);
    const finished = coordinator.completeDelivery(local, f.m, f.ctx, {
      ticketId: ticket.id,
      result: "PASS",
      probeEvidence: f.probes(),
    });
    expect(finished.history[0].operation).toBe("rollback");
    expect(finished.deploymentDigest).toBe(receipt.candidateDigest);
    mkdirSync(output, { recursive: true });
    writeFileSync(
      path.join(output, "rollback-state.json"),
      JSON.stringify(finished, null, 2),
    );
    writeFileSync(
      path.join(f.dir, "candidate-and-target.json"),
      JSON.stringify({ manifest: f.m, context: f.ctx }, null, 2),
    );
    cpSync(f.dir, path.join(output, "rollback-inputs"), { recursive: true });

    mkdirSync(output, { recursive: true });
    writeFileSync(
      path.join(output, "rollback-policy.json"),
      JSON.stringify({ fixtureOnly: true, ...receipt }, null, 2),
    );
  } finally {
    f.close();
  }
});
it("F0802-CLI never executes external commands or reads credentials; validates confined evidence and returns failure on missing/malformed input", async () => {
  const f = await fixture();
  try {
    for (const args of [
      ["deploy"],
      ["scope", "missing.json", f.dir],
      ["validate", "missing.json", f.dir],
    ]) {
      const r = spawnSync(
        process.execPath,
        ["scripts/delivery-cli.mjs", ...args],
        { cwd: app, encoding: "utf8", env: process.env },
      );
      expect(r.status).not.toBe(0);
      expect(r.stderr).toContain("FAIL_CLOSED");
    }
    const file = path.join(f.dir, "input.json");
    writeFileSync(file, JSON.stringify({ manifest: f.m, context: f.ctx }));
    const r = spawnSync(
      process.execPath,
      ["scripts/delivery-cli.mjs", "validate", file, f.dir],
      { cwd: app, encoding: "utf8", env: process.env },
    );
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(r.stdout).externalActions).toBe(false);
    symlinkSync(
      path.join(app, "package.json"),
      path.join(f.dir, "escape.json"),
    );
    expect(() => f.p.readLocalEvidence(f.dir, "escape.json")).toThrow(
      "EVIDENCE_OUTSIDE_ROOT",
    );
    expect(() => f.p.readLocalEvidence(f.dir, "../outside.json")).toThrow();
  } finally {
    f.close();
  }
});
