import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

export const rv04Scope = "L1-I02-02/RV04";
export const rv07ClosedScope = "L1-I02-02/RV07-CLOSED";
const packetPaths = {
  [rv04Scope]: "../acceptance/i0202-rv04/",
  [rv07ClosedScope]: "../acceptance/i0202-rv07-closed/",
};
const sha = (input) => createHash("sha256").update(input).digest("hex");
const hash = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const id = (value) =>
  typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value);
const name = (value) =>
  typeof value === "string" &&
  value.trim() === value &&
  value.length > 0 &&
  value.length <= 128;
const uuid = (value) =>
  typeof value === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const timestamp = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
    value,
  )
    ? Date.parse(value)
    : NaN;
const roles = ["rights", "teaching", "release", "independent"];
const actions = ["original_file", "zip"];

function require(value, code) {
  if (!value) throw new Error("RV04_" + code);
}

function readJson(file, code) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Error("RV04_" + code);
  }
}

function packetReader(admission) {
  const location = (name, code) => {
    require(typeof name === "string" && name.length > 0, code);
    return path.resolve(path.dirname(admission), name);
  };
  const bytes = (ref, code) => {
    require(ref && hash(ref.sha256), code);
    let value;
    try {
      value = readFileSync(location(ref.file, code));
    } catch {
      throw new Error("RV04_" + code);
    }
    require(sha(value) === ref.sha256, code);
    return value;
  };
  const json = (ref, code) => {
    const value = bytes(ref, code);
    try {
      return JSON.parse(value);
    } catch {
      throw new Error("RV04_" + code);
    }
  };
  return { location, bytes, json };
}

function checkWindow(m, now) {
  const fields = {
    startsAt: m.startsAt,
    runnerStopsAt: m.runnerStopsAt,
    cleanupEndsAt: m.cleanupEndsAt,
  };
  const [start, stop, end] = Object.values(fields).map(timestamp);
  require(start <= now &&
    now < stop &&
    stop <= end - 20 * 60_000 &&
    end - start <= 60 * 60_000, "WINDOW");
  return { fields, start, end };
}

function checkResources(resources, scope, synthetic) {
  require(resources?.database === scope.database &&
    resources.rdsTls === "verify-full" &&
    resources.courseId?.length <= 80 &&
    typeof resources.rdsHost === "string" &&
    /^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/.test(resources.rdsHost) &&
    typeof resources.bucket === "string" &&
    /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(resources.bucket) &&
    id(resources.runId) &&
    id(resources.courseId) &&
    id(resources.offeringId), "RESOURCES");
  require((synthetic || resources.courseId !== "rv04-synthetic") &&
    !["fde-samples", "fde-classroom-samples"].includes(
      resources.courseId,
    ), "RESOURCES");
  const roles = [
    resources.dbLogins?.owner,
    resources.dbLogins?.web,
    resources.dbLogins?.zipWorker,
  ];
  require(roles.every(
    (role) =>
      typeof role === "string" && role.startsWith(scope.database + "_") &&
      /^[a-z0-9_]{1,63}$/.test(role),
  ) &&
    new Set(roles).size === roles.length &&
    hash(resources.ossRoleBindingsSha256), "RESOURCES");
  require(Array.isArray(resources.cohorts) &&
    resources.cohorts.length === scope.cohorts.length &&
    resources.cohorts.every(
      (cohort, i) => cohort?.slot === scope.cohorts[i] && id(cohort.classId) && cohort.classId.length <= 100,
    ) &&
    new Set(resources.cohorts.map((cohort) => cohort.classId)).size ===
      scope.cohorts.length, "COHORTS");

  const prefix = scope.inputPrefix + resources.runId + "/";
  const pdfKeys = scope.versions.map(
    (version) => prefix + "guide-" + version.toLowerCase() + ".pdf",
  );
  assert.deepEqual(resources.pdfKeys, pdfKeys, "RV04_PDF_KEYS");
  const pairs = scope.versions.flatMap((version) =>
    scope.cohorts.map((cohort) => ({ version, cohort })),
  );
  const jobs = resources.packageJobs;
  require(Array.isArray(jobs) &&
    jobs.length === pairs.length &&
    jobs.every(
      (job, i) =>
        job?.version === pairs[i].version &&
        job.cohort === pairs[i].cohort &&
        uuid(job.jobId) &&
        id(job.requestId) &&
        job.generation === 1 &&
        job.key === `learn/packages/${job.jobId}/1.zip`,
    ) &&
    new Set(jobs.map((job) => job.jobId)).size === pairs.length &&
    new Set(jobs.map((job) => job.requestId)).size ===
      pairs.length, "PACKAGE_KEYS");
  return [...pdfKeys, ...jobs.map((job) => job.key)];
}

function checkSignoffs(grant, reader, window) {
  // In line with the existing I receipts, this binds archived signed evidence.
  // The resource approver is responsible for verifying the human authority.
  const { signoffs, ...licensedUse } = grant;
  const useDigest = sha(JSON.stringify(licensedUse));
  const signers = [];
  for (const role of roles) {
    const signoff = reader.json(signoffs?.[role], "LICENSE_UNSIGNED");
    const signedAt = timestamp(signoff?.signedAt);
    require(signoff?.status === "SIGNED" &&
      signoff.role === role &&
      name(signoff.signer) &&
      signedAt <= window.start &&
      signoff.useDigest === useDigest, "LICENSE_UNSIGNED");
    require(reader.bytes(signoff.signedEvidence, "LICENSE_UNSIGNED").length >
      0 &&
      reader.bytes(signoff.authorityEvidence, "LICENSE_AUTHORITY").length >
        0, "LICENSE_UNSIGNED");
    signers.push(signoff.signer);
  }
  require(!signers
    .slice(0, -1)
    .includes(signers.at(-1)), "LICENSE_REVIEWER_NOT_INDEPENDENT");
}

function checkMaterials(materials, reader, scope, binding, window) {
  const { candidateSha, profile, resources } = binding;
  require(materials?.releaseScope === scope.releaseScope &&
    materials.chain === scope.chain &&
    materials.candidateSha === candidateSha &&
    materials.profile === profile &&
    materials.courseId === resources.courseId &&
    materials.offeringId === resources.offeringId &&
    materials.channel === "NON_PRODUCTION_RV04" &&
    Array.isArray(materials.versions) &&
    materials.versions.length === scope.versions.length, "MATERIALS");
  const classIds = resources.cohorts.map((row) => row.classId);
  const inputs = [];
  for (const [index, version] of materials.versions.entries()) {
    require(version?.version === scope.versions[index] &&
      version.key === resources.pdfKeys[index], "MATERIAL_VERSION");
    const pdf = reader.bytes(version.pdf, "FILE_DIGEST");
    require(pdf.subarray(0, 5).toString() === "%PDF-" &&
      pdf.length === version.pdf.bytes && pdf.length <= 5 * 1024 * 1024, "PDF_BYTES");
    // The source input is the exact canonical UTF-8 content to be imported.
    const source = reader.bytes(version.source, "SOURCE_DIGEST");
    require(source.length > 0 && source.length <= 64 * 1024 &&
      !source.includes(0) &&
      Buffer.from(source.toString("utf8")).equals(source), "SOURCE_BYTES");
    const grant = reader.json(version.license, "LICENSE");
    require(grant?.status === "SIGNED" &&
      grant.profile === profile &&
      grant.releaseScope === scope.releaseScope &&
      grant.candidateSha === candidateSha &&
      grant.version === version.version &&
      grant.channel === materials.channel &&
      grant.courseId === resources.courseId &&
      grant.offeringId === resources.offeringId &&
      grant.phase === "initial" &&
      grant.audience === "learner" &&
      timestamp(grant.validFrom) <= window.start &&
      timestamp(grant.validUntil) >=
        window.end, "LICENSE_UNSIGNED_OR_OUT_OF_SCOPE");
    require(grant.fileSha256 === version.pdf.sha256, "LICENSE_FILE_DIGEST");
    require(grant.sourceSha256 ===
      version.source.sha256, "LICENSE_SOURCE_DIGEST");
    assert.deepEqual(grant.classIds, classIds, "RV04_LICENSE_COHORTS");
    assert.deepEqual(grant.actions, actions, "RV04_LICENSE_ACTIONS");

    checkSignoffs(grant, reader, window);
    inputs.push({
      version: version.version,
      pdf,
      source: source.toString("utf8"),
      fileSha256: version.pdf.sha256,
      sourceSha256: version.source.sha256,
      key: version.key,
      permitSha256: version.license.sha256,
    });
  }
  const [a, b] = materials.versions;
  require(a.pdf.sha256 !== b.pdf.sha256 &&
    a.source.sha256 !== b.source.sha256, "UNCHANGED_VERSION");
  return inputs;
}

function checkGate(receipt, reader, shaValue, synthetic, verifyFrozen, releaseScope) {
  const ref = receipt.receipts?.["L1-G-F"];
  const gate = reader.json(
    { file: ref?.evidence, sha256: ref?.evidenceDigest },
    "F_GATE_EVIDENCE",
  );
  require(ref.result === "PASS" &&
    ref.sha === shaValue &&
    gate.id === "L1-G-F" &&
    gate.result === "PASS" &&
    gate.stage === "F" &&
    gate.scope === releaseScope &&
    gate.admission === "READY" &&
    gate.sha === shaValue &&
    (releaseScope === rv04Scope ? gate.canAdmitFormalRV04 !== false :
      (synthetic || gate.canAdmitFormalRV07Closed === true)) &&
    Boolean(gate.synthetic) === synthetic &&
    name(gate.reviewer) &&
    Number.isFinite(timestamp(gate.reviewedAt)), "F_GATE");
  const bundle = reader.location(gate.bundle, "F_BUNDLE");
  const candidate = reader.json(
    {
      file: path.join(bundle, "l1-candidate.json"),
      sha256: gate.candidateSha256,
    },
    "F_BUNDLE",
  );
  const runner = reader.json(
    { file: path.join(bundle, "receipt.json"), sha256: gate.fRunnerSha256 },
    "F_RUNNER",
  );
  require(receipt.i0202.localBundleDigest === gate.candidateSha256 &&
    hash(gate.candidateSourceDigest) &&
    candidate.sourceSha === shaValue &&
    candidate.sourceDigest === gate.candidateSourceDigest &&
    runner.sha === shaValue &&
    runner.sourceDigest === gate.candidateSourceDigest &&
    runner.stage === "F" &&
    runner.result === "PASS_F_CONTROLLED" &&
    runner.realCloudCalls === 0, "F_BUNDLE");
  if (!synthetic) {
    const frozen = verifyFrozen(bundle);
    require(frozen.result === "PASS_FROZEN_SOURCE_AND_EVIDENCE_ONLY" &&
      frozen.sourceSha === shaValue &&
      frozen.sourceDigest === gate.candidateSourceDigest, "F_BUNDLE");
  }
}

const formalActors = ["editor", "reviewer", "publisher", "teacher", "active-1", "active-2", "alumni"];
function httpsOrigin(value) {
  try {
    const u = new URL(value);
    return u.origin === value && u.protocol === "https:" &&
      u.hostname.includes(".") && !u.hostname.endsWith(".invalid");
  } catch {
    return false;
  }
}

function checkFormal(reader, manifest, config, window, inputs, scope, keys) {
  const { resources } = manifest;
  const region = config.ossRegion;
  require(httpsOrigin(config.origin) && httpsOrigin(config.authOrigin) &&
    typeof region === "string" && /^oss-[a-z0-9]+(?:-[a-z0-9]+)+$/.test(region) &&
    [`https://${region}.aliyuncs.com`, `https://${region}-internal.aliyuncs.com`].includes(config.ossEndpoint) &&
    config.resourceMarker === `${scope.releaseScope}:${resources.runId}:${manifest.candidateSha}` &&
    config.allowScratchFormalPublications === true &&
    hash(config.historicalPageSha256), "FORMAL_RUNTIME");
  if (config.authCaSha256 !== undefined) {
    const authHost = new URL(config.authOrigin).hostname;
    require(hash(config.authCaSha256) && authHost === "127.0.0.1", "TEST_AUTH_CA");
  }
  require(config.actors && Object.keys(config.actors).length === formalActors.length &&
    formalActors.every(slot => id(config.actors[slot])) &&
    new Set(Object.values(config.actors)).size === formalActors.length, "FORMAL_ACTORS");

  const probe = resources.teacherProbe;
  require(probe?.key === scope.inputPrefix + resources.runId + "/teacher-probe.pdf", "TEACHER_KEY");
  const pdf = reader.bytes(probe.pdf, "TEACHER_FILE");
  const source = reader.bytes(probe.source, "TEACHER_SOURCE");
  require(pdf.length === probe.pdf.bytes && pdf.length <= 5 * 1024 * 1024 &&
    pdf.subarray(0, 5).toString() === "%PDF-" &&
    source.length > 0 && source.length <= 64 * 1024 && !source.includes(0) &&
    Buffer.from(source.toString("utf8")).equals(source) &&
    inputs.every(input => input.fileSha256 !== probe.pdf.sha256), "TEACHER_FILE");
  const grant = reader.json(probe.license, "TEACHER_LICENSE");
  require(grant?.status === "SIGNED" && grant.profile === "FORMAL" &&
    grant.releaseScope === scope.releaseScope && grant.candidateSha === manifest.candidateSha &&
    grant.channel === "NON_PRODUCTION_RV04" && grant.version === "teacher" &&
    grant.courseId === resources.courseId && grant.offeringId === resources.offeringId &&
    grant.audience === "teacher" && grant.phase === "initial" &&
    grant.fileSha256 === probe.pdf.sha256 && grant.sourceSha256 === probe.source.sha256 &&
    grant.teacherId === config.actors.teacher && timestamp(grant.validFrom) <= window.start &&
    timestamp(grant.validUntil) >= window.end, "TEACHER_LICENSE");
  assert.deepEqual(grant.actions, ["original_file"], "RV04_TEACHER_ACTION");
  checkSignoffs(grant, reader, window);

  const allKeys = [...keys, probe.key];
  const objects = reader.json(manifest.ossRoleBindings, "OSS_ROLE_BINDINGS");
  const pdfKeys = [...resources.pdfKeys, probe.key];
  const zipKeys = resources.packageJobs.map(job => job.key);
  require(isDeepStrictEqual(objects.access, {
    intake: { get: pdfKeys, put: pdfKeys, inspectBucket: ["GetBucketAcl", "GetBucketVersioning"] },
    web: { get: allKeys, put: [] },
    zipWorker: { get: resources.pdfKeys, put: zipKeys },
    cleanup: { get: allKeys, delete: allKeys },
  }), "OSS_ROLE_BINDINGS");
  require(objects.identities && ["intake","web","zipWorker","cleanup"].every(slot =>
    name(objects.identities[slot])) &&
    Object.keys(objects.identities).length === 4 &&
    new Set(Object.values(objects.identities)).size === 4, "OSS_ROLE_IDENTITIES");
  return {
    config, allKeys, ossIdentities: objects.identities,
    teacher: { version: "teacher", pdf, source: source.toString("utf8"),
      fileSha256: probe.pdf.sha256, sourceSha256: probe.source.sha256,
      key: probe.key, permitSha256: probe.license.sha256 },
  };
}

export function readRV04Admission({
  admission,
  receipt,
  sha: candidateSha,
  dirty,
  env,
  validateOnly,
  localRun = false,
  verifyFrozen,
  now = Date.now(),
}) {
  require(validateOnly || (localRun
    ? receipt?.profile === "SYNTHETIC_OFFLINE"
    : receipt?.profile === "FORMAL"), "EXECUTION_PROFILE");
  require(receipt?.version === 1 &&
    receipt.task === "L1-I02-02" &&
    receipt.stage === "I" &&
    Object.hasOwn(packetPaths, receipt.releaseScope) &&
    receipt.candidateSha === candidateSha &&
    !dirty, "CANDIDATE");
  const releaseScope = receipt.releaseScope;
  const packet = new URL(packetPaths[releaseScope], import.meta.url);
  const profile = receipt.profile;
  const synthetic = profile === "SYNTHETIC_OFFLINE";
  require(synthetic
    ? env.LEARN_ADAPTER_MODE === "fixture" &&
        env.LEARN_LOCAL_FIXTURE === "1" &&
        env.NODE_ENV !== "production"
    : profile === "FORMAL" &&
        env.LEARN_ADAPTER_MODE === "real" &&
        !env.LEARN_LOCAL_FIXTURE, "MODE");

  const scope = readJson(new URL("scope.json", packet), "PLAN");
  const planFile = new URL("plan.json", packet);
  const plan = readJson(planFile, "PLAN");
  require(scope.version === 1 &&
    scope.releaseScope === releaseScope &&
    plan.version === 1 &&
    plan.releaseScope === releaseScope &&
    hash(plan.files?.["scope.json"]), "PLAN");
  for (const [file, digest] of Object.entries(plan.files))
    require(sha(readFileSync(new URL(file, packet))) === digest, "PLAN_FILE");
  const reader = packetReader(path.resolve(admission));
  const manifest = reader.json(
    { file: receipt.i0202?.manifest, sha256: receipt.configDigest },
    "MANIFEST",
  );
  require(manifest?.version === 1 &&
    manifest.candidateSha === candidateSha &&
    manifest.releaseScope === releaseScope &&
    manifest.profile === profile &&
    manifest.planSha256 === sha(readFileSync(planFile)) &&
    manifest.scopeSha256 ===
      sha(readFileSync(new URL("scope.json", packet))), "MANIFEST");
  const window = checkWindow(manifest, now);
  const { resources } = manifest;
  const keys = checkResources(resources, scope, synthetic);
  require(manifest.ossRoleBindings?.sha256 ===
    resources.ossRoleBindingsSha256 &&
    reader.bytes(manifest.ossRoleBindings, "OSS_ROLE_BINDINGS").length >
      0, "OSS_ROLE_BINDINGS");
  const config = reader.json(manifest.runtimeConfig, "RUNTIME_CONFIG");
  require(config?.candidateSha === candidateSha &&
    config.profile === profile &&
    config.releaseScope === releaseScope &&
    config.previewDisabled === true, "RUNTIME_CONFIG");
  const environmentDigest = sha(
    JSON.stringify({
      resources,
      runtimeConfigSha256: manifest.runtimeConfig.sha256,
      caSha256: manifest.ca?.sha256,
    }),
  );
  require(receipt.environmentDigest === environmentDigest, "ENVIRONMENT");
  const materials = reader.json(manifest.materials, "MATERIALS");
  const inputs = checkMaterials(
    materials,
    reader,
    scope,
    { candidateSha, profile, resources },
    window,
  );
  checkGate(receipt, reader, candidateSha, synthetic, verifyFrozen, releaseScope);
  const formal = synthetic ? null : checkFormal(
    reader, manifest, config, window, inputs, scope, keys,
  );

  const approval = reader.json(manifest.approval, "APPROVAL");
  require(name(approval?.approvedBy) &&
    timestamp(approval.approvedAt) <= window.start, "APPROVAL");
  assert.deepEqual(
    approval,
    {
      result: "APPROVED",
      releaseScope,
      candidateSha,
      profile,
      ...window.fields,
      planSha256: manifest.planSha256,
      scopeSha256: manifest.scopeSha256,
      environmentDigest,
      materialSha256: manifest.materials.sha256,
      approvedBy: approval.approvedBy,
      approvedAt: approval.approvedAt,
    },
    "RV04_APPROVAL",
  );
  const pre = reader.json(manifest.preflight, "PREFLIGHT");
  assert.deepEqual(
    pre,
    {
      result: synthetic
        ? "SYNTHETIC_PREFLIGHT"
        : "PASS_APPROVED_SCOPE_READONLY",
      releaseScope,
      candidateSha,
      environmentDigest,
      approvalSha256: manifest.approval.sha256,
      database: resources.database,
      bucket: resources.bucket,
      tls: "verify-full",
      versioning: "DISABLED",
      ...(formal ? { bucketAcl: "private", nonProduction: true } : {}),
      initialAbsent: formal?.allKeys ?? keys,
    },
    "RV04_PREFLIGHT",
  );

  const predecessor = scope.predecessor;
  const prev = reader.json(
    { file: manifest.previous, sha256: predecessor.receiptSha256 },
    "PREDECESSOR",
  );
  const old = reader.json(
    { file: manifest.previousRunner, sha256: predecessor.runnerSha256 },
    "PREDECESSOR",
  );
  require(prev.task === "L1-I02-01" &&
    prev.candidateSha === predecessor.candidateSha &&
    prev.taskStatus === "DONE" &&
    prev.stages.A4 === "PASS_I" &&
    prev.stages.A5 === "PASS" &&
    old.task === prev.task &&
    old.sha === prev.candidateSha &&
    old.result === "PASS_I" &&
    old.testCount === 2 &&
    prev.formalRuns.some(
      (run) => run.verificationId === old.verificationId,
    ), "PREDECESSOR");
  const i01Ref = receipt.receipts?.["L1-I01"];
  const i01 = reader.json(
    { file: i01Ref?.evidence, sha256: i01Ref?.evidenceDigest },
    "I01",
  );
  require(i01Ref.result === "DONE" && i01Ref.sha === candidateSha, "I01");
  assert.deepEqual(
    i01,
    {
      id: "L1-I01",
      result: "DONE",
      releaseScope,
      profile,
      sha: candidateSha,
      environmentDigest,
      configDigest: receipt.configDigest,
      localBundleDigest: receipt.i0202.localBundleDigest,
      resourceVerification: pre.result,
      predecessorSha256: predecessor.receiptSha256,
    },
    "RV04_I01",
  );
  const ca = reader.bytes(manifest.ca, "CA");
  if (!synthetic) {
    try {
      new X509Certificate(ca);
    } catch {
      throw new Error("RV04_CA");
    }
  } else require(ca.length > 0, "CA");
  const result = {
    result: "ADMISSION_VALIDATED_NOT_RUN",
    task: receipt.task,
    stage: "I",
    releaseScope,
    candidateSha,
    profile,
    formalResult: "NOT_RUN",
  };
  if (validateOnly) return result;
  const bindings = { ...result, scope, resources, inputs, ...window.fields };
  return synthetic ? bindings : { ...bindings, ...formal, ca: ca.toString("utf8"),
    approvalSha256: manifest.approval.sha256, environmentDigest };
}
