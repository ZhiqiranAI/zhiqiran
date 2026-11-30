import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { registry, units, sha256, isSha, isDigest } from "./delivery-scope.mjs";
const fail = (code) => {
  throw new Error(code);
};
export const fingerprint = (value) => sha256(JSON.stringify(value));
const exactSet = (a, b) =>
  Array.isArray(a) &&
  new Set(a).size === a.length &&
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const imageDigest = (d) => /^sha256:[a-f0-9]{64}$/.test(d ?? "");
export function readLocalEvidence(root, relative) {
  if (typeof relative !== "string" || path.isAbsolute(relative))
    fail("INVALID_EVIDENCE_PATH");
  const base = realpathSync(root),
    file = realpathSync(path.resolve(base, relative));
  if (!file.startsWith(base + path.sep)) fail("EVIDENCE_OUTSIDE_ROOT");
  return readFileSync(file);
}
function evidence(reference, expected, readEvidence) {
  if (
    !reference ||
    !isDigest(reference.sha256) ||
    typeof readEvidence !== "function"
  )
    fail("MISSING_EVIDENCE");
  const bytes = readEvidence(reference.file);
  if (sha256(bytes) !== reference.sha256) fail("EVIDENCE_DIGEST_MISMATCH");
  const data = JSON.parse(bytes);
  for (const [key, value] of Object.entries(expected))
    if (JSON.stringify(data[key]) !== JSON.stringify(value))
      fail("STALE_OR_FAILED_EVIDENCE:" + key);
  return data;
}
export function artifactSetDigest(artifacts) {
  return fingerprint(artifacts);
}
function validateArtifacts(m, context) {
  if (!exactSet(Object.keys(m.artifacts ?? {}), context.fleetUnits))
    fail("INCOMPLETE_FLEET_MANIFEST");
  const resolved = { ...context.contracts };
  for (const [u, a] of Object.entries(m.artifacts)) {
    if (!registry.units[u]?.implemented) fail("UNIMPLEMENTED_UNIT:" + u);
    if (
      !isSha(a.sourceSha) ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(a.runId ?? "") ||
      !imageDigest(a.digest) ||
      a.tag !== a.sourceSha + "-" + a.runId ||
      !isDigest(a.lockDigest) ||
      !isDigest(a.configDigest) ||
      !isDigest(a.provides) ||
      !imageDigest(a.baseDigest) ||
      a.baseDigest !== context.baseDigests[u]
    )
      fail("INVALID_ARTIFACT:" + u);
    if (
      !a.repository ||
      !/^[a-z0-9][a-z0-9./_-]+$/.test(a.repository) ||
      a.repository.includes("..")
    )
      fail("INVALID_REPOSITORY");
    if (context.tagDigests?.[a.repository + ":" + a.tag] !== a.digest)
      fail("TAG_DIGEST_CHANGED:" + u);
    resolved["unit:" + u] = a.provides;
    evidence(
      a.buildEvidence,
      {
        id: "build:" + u,
        result: "PASS",
        sourceSha: a.sourceSha,
        runId: a.runId,
        tag: a.tag,
        digest: a.digest,
        lockDigest: a.lockDigest,
        configDigest: a.configDigest,
        baseDigest: a.baseDigest,
        provides: a.provides,
        accepts: a.accepts,
      },
      context.readEvidence,
    );
    if (m.operation !== "rollback" && context.scope.deployUnits.includes(u)) {
      if (
        a.sourceSha !== m.candidateSha ||
        a.runId !== m.runId ||
        a.lockDigest !== m.lockDigest ||
        a.configDigest !== context.unitConfigs[u]
      )
        fail("ARTIFACT_CANDIDATE_MISMATCH");
    } else if (
      m.operation !== "rollback" &&
      fingerprint(a) !== fingerprint(context.runningArtifacts[u])
    )
      fail("UNCHANGED_UNIT_NOT_RUNNING");
  }
  for (const [u, a] of Object.entries(m.artifacts)) {
    const keys = [
      "schema",
      "jobs",
      "auth",
      "permissions",
      ...(context.dependencies[u] ?? []).map((v) => "unit:" + v),
    ];
    if (!exactSet(Object.keys(a.accepts ?? {}), keys))
      fail("MISSING_COMPATIBILITY:" + u);
    for (const key of keys)
      if (!isDigest(resolved[key]) || !a.accepts[key]?.includes(resolved[key]))
        fail("INCOMPATIBLE_ARTIFACT:" + u + ":" + key);
  }
  return resolved;
}
export function validateCandidate(m, context) {
  if (
    m?.version !== 1 ||
    !["I", "P", "RELEASE"].includes(m.stage) ||
    !/^L[123]$/.test(m.phase ?? "") ||
    !["deploy", "rollback"].includes(m.operation)
  )
    fail("INVALID_CANDIDATE");
  if (
    !isSha(m.candidateSha) ||
    m.environment !== context.environment ||
    !isDigest(m.configDigest) ||
    m.configDigest !== context.configDigest ||
    m.expectedDeploymentDigest !== context.currentDeploymentDigest
  )
    fail("TARGET_CHANGED");
  if (
    !isDigest(m.lockDigest) ||
    !/^[a-zA-Z0-9_-]{1,80}$/.test(m.runId ?? "") ||
    !exactSet(context.fleetUnits, context.phaseUnits[m.phase] ?? []) ||
    !context.fleetUnits.length ||
    context.fleetUnits.some((u) => !units.includes(u))
  )
    fail("INVALID_FLEET");
  if (
    m.autoDDL !== false ||
    m.restoreContent !== false ||
    m.restoreGrants !== false ||
    m.contentDigest !== context.contentDigest
  )
    fail("UNSAFE_DATA_ROLLBACK");
  if (
    fingerprint(m.targets) !== fingerprint(context.targets) ||
    !exactSet(Object.keys(m.targets ?? {}), context.fleetUnits) ||
    Object.values(m.targets).some(
      (v) =>
        !Array.isArray(v) ||
        !v.length ||
        v.some(
          (t) => typeof t !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(t),
        ),
    )
  )
    fail("UNREGISTERED_TARGET");
  if (
    typeof m.authenticationRevision !== "string" ||
    !m.authenticationRevision ||
    m.authenticationRevision !== context.authenticationRevision
  )
    fail("AUTHENTICATION_REVISION_UNKNOWN");
  const scope = context.scope;
  if (
    scope?.phase !== m.phase ||
    scope?.candidateSha !== m.candidateSha ||
    m.scopeDigest !== fingerprint(scope) ||
    !exactSet(m.affectedUnits, scope.deployUnits) ||
    scope.deployUnits.some((u) => !context.fleetUnits.includes(u))
  )
    fail("SCOPE_NOT_COVERED");
  if (m.operation === "deploy" && !scope.deployUnits.length)
    fail("NO_AFFECTED_UNITS");
  if (scope.unavailableUnits.length) fail("UNIMPLEMENTED_AFFECTED_UNIT");
  if (
    m.operation === "deploy" &&
    (!scope.publishBranch ||
      context.latestSha !== m.candidateSha ||
      context.ref !== "refs/heads/main")
  )
    fail("STALE_OR_UNTRUSTED_CANDIDATE");
  if (m.operation === "rollback" && m.stage !== "RELEASE")
    fail("ROLLBACK_REQUIRES_RELEASE_CONTROL");
  const artifactDigest = artifactSetDigest(m.artifacts);
  validateArtifacts(m, context);
  const promotion = m.phase === "L2" && m.stage === "RELEASE" && m.operation === "deploy";
  const rehearsal = context.rehearsal;
  if (promotion && (
    !isDigest(rehearsal?.environmentDigest) ||
    !isDigest(rehearsal?.configDigest) ||
    !isDigest(m.runbookDigest) ||
    rehearsal.runbookDigest !== m.runbookDigest
  )) fail("L2_RELEASE_REHEARSAL_REQUIRED");
  const gates =
    m.stage === "I"
      ? [m.phase + "-G-F"]
      : m.stage === "P"
        ? [m.phase + "-G-F", m.phase + "-G-I"]
        : [m.phase + "-G-F", m.phase + "-G-I", m.phase + "-G-P"];
  for (const id of gates) {
    const expected = { id, result: "PASS", sha: m.candidateSha };
    if (!id.endsWith("-G-F"))
      Object.assign(expected, promotion ? {
        artifactDigest,
        imageDigest: m.artifacts["learn-web"].digest,
        configDigest: rehearsal.configDigest,
        environmentDigest: rehearsal.environmentDigest,
        ...(id.endsWith("-G-P") ? {
          runbookDigest: m.runbookDigest,
        } : {}),
      } : {
        artifactDigest,
        configDigest: m.configDigest,
        environment: m.environment,
      });
    const gate = evidence(m.receipts?.[id], expected, context.readEvidence);
    if (promotion && id.endsWith("-G-P") && (
      !exactSet(Object.keys(gate.runningDigests ?? {}), context.fleetUnits) ||
      Object.entries(m.artifacts).some(([unit, artifact]) => gate.runningDigests[unit] !== artifact.digest)
    )) fail("L2_RELEASE_UNREHEARSED_ARTIFACTS");
  }
  if (m.phase === "L2") {
    const kind = m.targetBaseline?.kind;
    if (
      !["empty", "existing"].includes(kind) ||
      (m.operation === "rollback" && kind !== "existing") ||
      !isDigest(context.baselineSchemaDigest)
    ) fail("L2_TARGET_BASELINE_REQUIRED");
    evidence(m.targetBaseline, {
      id: "L2-target-baseline",
      result: "VERIFIED",
      kind,
      environment: m.environment,
      targetsDigest: fingerprint(m.targets),
      deploymentDigest: m.expectedDeploymentDigest,
      schemaDigest: context.baselineSchemaDigest,
    }, context.readEvidence);
  }
  if (m.phase === "L3") {
    const id = "L2-RELEASE",
      prior = evidence(
        m.receipts?.[id],
        { id, result: "DONE" },
        context.readEvidence,
      );
    if (
      !isSha(prior.sha) ||
      typeof context.isAncestor !== "function" ||
      !context.isAncestor(prior.sha, m.candidateSha) ||
      prior.releaseDigest !== m.baseReleaseDigest ||
      !isDigest(prior.releaseDigest)
    )
      fail("BASE_RELEASE_NOT_INCLUDED");
  }
  if (m.operation === "rollback")
    evidence(
      m.rollbackApproval,
      {
        id: "rollback-approval",
        result: "APPROVED",
        candidateSha: m.candidateSha,
        environment: m.environment,
        expectedDeploymentDigest: m.expectedDeploymentDigest,
        artifactDigest,
        contentDigest: m.contentDigest,
        configDigest: m.configDigest,
      },
      context.readEvidence,
    );
  return {
    result: "ELIGIBLE_LOCAL_POLICY_ONLY",
    stage: m.stage,
    operation: m.operation,
    candidateDigest: fingerprint(m),
    artifactDigest,
    externalActions: false,
    gateResult: "NOT_RUN",
  };
}
export function validateProbeReceipt(m, reference, context) {
  return evidence(
    reference,
    {
      id: "post-deploy",
      result: "PASS",
      candidateDigest: fingerprint(m),
      artifactDigest: artifactSetDigest(m.artifacts),
      environment: m.environment,
      configDigest: m.configDigest,
      checks: context.fleetUnits.flatMap((u) =>
        registry.units[u].health.map((h) => u + ":" + h),
      ),
    },
    context.readEvidence,
  );
}
