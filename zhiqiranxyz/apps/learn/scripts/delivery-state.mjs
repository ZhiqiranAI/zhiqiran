// Local reference adapter only. Cloud deployment must implement the same fencing
// in a shared durable coordinator; this directory is not an SAE distributed lock.
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  openSync,
  fsyncSync,
  closeSync,
  renameSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  fingerprint,
  validateCandidate,
  validateProbeReceipt,
} from "./delivery-policy.mjs";
import { isSha, isDigest } from "./delivery-scope.mjs";
function locked(directory, environment, action) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(environment))
    throw new Error("INVALID_ENVIRONMENT");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const lock = path.join(directory, "lock");
  try {
    mkdirSync(lock, { mode: 0o700 });
  } catch {
    throw new Error("ENVIRONMENT_BUSY_OR_UNCERTAIN");
  }
  try {
    const file = path.join(directory, "state.json");
    let state;
    try {
      state = JSON.parse(readFileSync(file, "utf8"));
    } catch (e) {
      if (e.code !== "ENOENT") throw new Error("STATE_CORRUPT");
      state = {
        version: 1,
        environment,
        revision: 0,
        desiredSha: null,
        deploymentDigest: null,
        pending: null,
        history: [],
      };
    }
    if (state.version !== 1 || state.environment !== environment)
      throw new Error("STATE_TARGET_MISMATCH");
    const result = action(state);
    const temp = path.join(directory, randomUUID() + ".tmp");
    const fd = openSync(temp, "wx", 0o600);
    try {
      writeFileSync(fd, JSON.stringify(state) + "\n");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, file);
    const dir = openSync(directory, "r");
    try {
      fsyncSync(dir);
    } finally {
      closeSync(dir);
    }
    return result;
  } finally {
    rmSync(lock, { recursive: true });
  }
}
export function recordDesired(
  directory,
  environment,
  { sha, expectedRevision, deploymentDigest },
) {
  if (!isSha(sha) || !isDigest(deploymentDigest))
    throw new Error("INVALID_DESIRED_CANDIDATE");
  return locked(directory, environment, (state) => {
    if (state.revision !== expectedRevision)
      throw new Error("STALE_STATE_REVISION");
    if (
      state.deploymentDigest !== null &&
      state.deploymentDigest !== deploymentDigest
    )
      throw new Error("TARGET_CHANGED");
    state.desiredSha = sha;
    state.deploymentDigest = deploymentDigest;
    state.revision++;
    return structuredClone(state);
  });
}
export function beginDelivery(directory, m, context, expectedRevision) {
  return locked(directory, m.environment, (state) => {
    if (state.pending) throw new Error("DELIVERY_PENDING_RECONCILIATION");
    if (
      state.revision !== expectedRevision ||
      state.deploymentDigest !== m.expectedDeploymentDigest ||
      state.desiredSha !== context.latestSha
    )
      throw new Error("STALE_STATE_REVISION");
    const check = validateCandidate(m, context);
    const deliveryKey = fingerprint({
      sha: m.candidateSha,
      stage: m.stage,
      operation: m.operation,
      rollbackApproval: m.operation === "rollback" ? m.rollbackApproval : null,
    });
    if (
      state.history.some(
        (h) => h.deliveryKey === deliveryKey && h.result === "PASS",
      )
    )
      throw new Error("DUPLICATE_DELIVERY");
    const ticket = {
      id: randomUUID(),
      candidateDigest: check.candidateDigest,
      deliveryKey,
      desiredSha: state.desiredSha,
      expectedDeploymentDigest: state.deploymentDigest,
      operation: m.operation,
      result: "PENDING",
    };
    state.pending = ticket;
    state.revision++;
    return structuredClone(ticket);
  });
}
export function completeDelivery(
  directory,
  m,
  context,
  { ticketId, result, probeEvidence },
) {
  return locked(directory, m.environment, (state) => {
    const pending = state.pending;
    if (
      !pending ||
      pending.id !== ticketId ||
      pending.candidateDigest !== fingerprint(m)
    )
      throw new Error("INVALID_DELIVERY_TICKET");
    if (result === "UNKNOWN") {
      pending.result = "UNKNOWN";
      state.revision++;
      return structuredClone(pending);
    }
    if (pending.result === "UNKNOWN")
      throw new Error("DELIVERY_PENDING_RECONCILIATION");
    if (!["PASS", "FAIL"].includes(result))
      throw new Error("INVALID_DELIVERY_RESULT");
    if (result === "PASS") {
      if (
        pending.desiredSha !== state.desiredSha ||
        state.deploymentDigest !== pending.expectedDeploymentDigest
      )
        throw new Error("STALE_COMPLETION_REQUIRES_RECONCILIATION");
      validateCandidate(m, context);
      validateProbeReceipt(m, probeEvidence, context);
      state.deploymentDigest = pending.candidateDigest;
    }
    state.history.push({ ...pending, result });
    state.pending = null;
    state.revision++;
    return structuredClone(state);
  });
}
