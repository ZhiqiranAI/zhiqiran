import { readFileSync } from "node:fs";
import { isIP } from "node:net";
import { isDigest, units } from "./delivery-scope.mjs";
import {
  fingerprint, readLocalEvidence, validateCandidate, validateProbeReceipt,
} from "./delivery-policy.mjs";
import { digest } from "./stage-policy.mjs";

export const isL2I01 = (task) => /^L2-I01(?:-0[123])?$/.test(task ?? "");
const deny = (code) => { throw new Error(code); };
const id = (value) => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value);
const exact = (object, keys) => JSON.stringify(Object.keys(object ?? {}).sort()) === JSON.stringify([...keys].sort());

function origin(value) {
  try {
    const url = new URL(value);
    return url.origin === value && url.protocol === "https:" &&
      !isIP(url.hostname.replace(/^\[|\]$/g, "")) && url.hostname.includes(".") &&
      !/\.(invalid|localhost|test|example)$/.test(url.hostname);
  } catch {
    return false;
  }
}

function sealed(reference, root) {
  if (!isDigest(reference?.sha256)) deny("I01_MISSING_EVIDENCE_DIGEST");
  const bytes = readLocalEvidence(root, reference.file);
  if (digest(bytes) !== reference.sha256) deny("I01_EVIDENCE_DIGEST_MISMATCH");
  return JSON.parse(bytes);
}

function approvedTarget(plan, receipt, planId) {
  const { target } = plan ?? {};
  if (
    plan?.version !== 1 || plan.id !== planId || plan.result !== "APPROVED" ||
    plan.candidateSha !== receipt.candidateSha || plan.configDigest !== receipt.configDigest ||
    !isDigest(receipt.configDigest) || fingerprint(target ?? null) !== receipt.environmentDigest ||
    !id(target?.environment)
  ) deny("I01_TARGET_NOT_APPROVED");
  return target;
}

function requireAuthorization(authorization, scopes, now) {
  if (
    !id(authorization?.operator) || !id(authorization.approvedBy) ||
    !Number.isFinite(Date.parse(authorization.startsAt)) ||
    !Number.isFinite(Date.parse(authorization.endsAt)) ||
    now < Date.parse(authorization.startsAt) || now >= Date.parse(authorization.endsAt) ||
    !Array.isArray(authorization.scopes) ||
    !scopes.every((scope) => authorization.scopes.includes(scope))
  ) deny("I01_AUTHORIZATION_REQUIRED");
}

export function validateI01Target(plan, receipt, now = Date.now()) {
  const target = approvedTarget(plan, receipt, "L2-I01-target");
  if (
    target.isolation !== "non-production" ||
    !["empty", "existing"].includes(target.baselineKind) || !isDigest(target.schemaDigest) ||
    !isDigest(target.targetsDigest) || !isDigest(target.deploymentDigest) ||
    !exact(target.origins, ["learn", "tool", "auth", "www"]) ||
    !Object.values(target.origins).every(origin) || new Set(Object.values(target.origins)).size !== 4 ||
    !exact(target.databases, ["learn", "tool"]) ||
    !Object.values(target.databases).every((db) => isDigest(db?.fingerprint) && id(db.role)) ||
    !id(target.testUsers?.learner) || !id(target.testUsers?.logout) ||
    target.testUsers.learner === target.testUsers.logout
  ) deny("I01_TARGET_NOT_APPROVED");
  requireAuthorization(plan.authorization, ["target-probe", "readonly-sql", "test-session-logout"], now);
  return target;
}

export const i01DevelopmentScope = "L2-I01-development";
const developmentScopes = ["original-approval", "target-probe", "test-session-logout", "worker-health"];

export function loadI01DevelopmentTarget(receipt, root, now = Date.now()) {
  if (receipt.releaseScope !== i01DevelopmentScope) deny("I01_DEVELOPMENT_SCOPE_REQUIRED");
  const plan = sealed(receipt.i01Target, root);
  const target = approvedTarget(plan, receipt, "L2-I01-development-target");
  if (!exact(target, ["environment", "isolation"]) || target.isolation !== "local-fixture")
    deny("I01_DEVELOPMENT_TARGET_REQUIRED");
  requireAuthorization(plan.authorization, developmentScopes, now);
  return target;
}

const sql049 = new URL("../db/initialization/049-online-retirement-fence.sql", import.meta.url);
const sql048 = new URL("../db/initialization/048-retire-offline-teaching.sql", import.meta.url);
const permissions = new URL("../db/initialization/permissions.sql", import.meta.url);

export function loadI01Inputs(receipt, root, prebuild = false) {
  const target = validateI01Target(sealed(receipt.i01Target, root), receipt);
  if (prebuild) return { target };
  const execution = sealed(receipt.i01Execution, root);
  const { manifest, context } = execution.delivery ?? {};
  if (
    execution.version !== 1 || execution.id !== "L2-I01-execution" ||
    execution.environmentDigest !== receipt.environmentDigest ||
    manifest?.stage !== "I" || manifest.phase !== "L2" || manifest.operation !== "deploy" ||
    manifest.candidateSha !== receipt.candidateSha || manifest.configDigest !== receipt.configDigest ||
    manifest.environment !== target.environment ||
    manifest.expectedDeploymentDigest !== target.deploymentDigest ||
    fingerprint(manifest.targets) !== target.targetsDigest ||
    manifest.targetBaseline?.kind !== target.baselineKind ||
    context?.baselineSchemaDigest !== target.schemaDigest ||
    !Array.isArray(context.fleetUnits) ||
    JSON.stringify([...context.fleetUnits].sort()) !== JSON.stringify(units) ||
    manifest.receipts?.["L2-G-F"]?.sha256 !== receipt.receipts?.["L2-G-F"]?.evidenceDigest ||
    manifest.artifacts?.["learn-web"]?.digest !== receipt.imageDigest
  ) deny("I01_EXECUTION_BINDING_MISMATCH");
  const policy = { ...context, readEvidence: (file) => readLocalEvidence(root, file) };
  const delivery = validateCandidate(manifest, policy);
  validateProbeReceipt(manifest, execution.probes, policy);

  const migration = sealed(execution.migration, root);
  if (
    migration.id !== "L2-I01-migration" || migration.result !== "VERIFIED" ||
    migration.candidateSha !== receipt.candidateSha ||
    migration.environmentDigest !== receipt.environmentDigest ||
    migration.baselineKind !== target.baselineKind || migration.beforeSchemaDigest !== target.schemaDigest ||
    migration.contractSchemaDigest !== context.contracts.schema ||
    migration.sql048Sha256 !== digest(readFileSync(sql048)) ||
    migration.sql049Sha256 !== digest(readFileSync(sql049)) ||
    migration.permissionsSha256 !== digest(readFileSync(permissions))
  ) deny("I01_MIGRATION_EVIDENCE_MISMATCH");

  const sample = execution.sample;
  if (
    ![sample?.assetId, sample?.bindingId, sample?.enrollmentId, sample?.userId, sample?.logoutUserId].every(id) ||
    sample.userId !== target.testUsers.learner || sample.logoutUserId !== target.testUsers.logout ||
    !isDigest(sample.sha256) ||
    !Number.isSafeInteger(sample.size) || sample.size < 2 || sample.size > 5 * 1024 * 1024
  ) deny("I01_TEST_SAMPLE_NOT_BOUND");
  return { target, delivery, sample };
}

export function validateI01Runtime(target, env) {
  const values = { learn: env.LEARN_ORIGIN, tool: env.TOOL_ORIGIN, auth: env.LEARN_AUTH_ORIGIN };
  if (
    env.LEARN_ADAPTER_MODE !== "real" || env.LEARN_LOCAL_FIXTURE || env.LEARN_FIXTURE_DIRECTORY ||
    env.TOOL_ADAPTER_MODE !== "real" || env.TOOL_LOCAL_FIXTURE ||
    env.TOOL_FIXTURE_DIRECTORY || env.NODE_OPTIONS || env.DIRECT_DATABASE_URL ||
    env.TOOL_AUTH_ORIGIN !== target.origins.auth ||
    Object.entries(values).some(([key, value]) => value !== target.origins[key])
  ) deny("I01_RUNTIME_ORIGIN_MISMATCH");
  if (env.DB_PROVIDER !== "aliyun_pg" || env.DB_SSL_MODE !== "verify-full" || !env.DB_SSL_CA_FILE)
    deny("I01_DATABASE_TLS_REQUIRED");
  for (const [key, value] of [["learn", env.DATABASE_URL], ["tool", env.TOOL_DATABASE_URL]]) {
    try {
      const url = new URL(value);
      const database = digest(url.hostname + ":" + (url.port || "5432") + decodeURIComponent(url.pathname));
      if (
        !["postgres:", "postgresql:"].includes(url.protocol) || url.search || url.hash ||
        !url.password || database !== target.databases[key].fingerprint ||
        decodeURIComponent(url.username) !== target.databases[key].role
      ) deny("I01_DATABASE_TARGET_MISMATCH");
    } catch {
      deny("I01_DATABASE_TARGET_MISMATCH");
    }
  }
}
