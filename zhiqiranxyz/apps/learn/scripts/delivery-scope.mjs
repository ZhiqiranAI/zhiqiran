import { readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
export const sha256 = (value) =>
  createHash("sha256").update(value).digest("hex");
export const registry = JSON.parse(
  readFileSync(new URL("../deploy/units.json", import.meta.url)),
);
export const units = Object.keys(registry.units).sort();
export const isSha = (x) => typeof x === "string" && /^[a-f0-9]{40}$/.test(x);
export const isDigest = (x) =>
  typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
export function impact(file) {
  if (
    typeof file !== "string" ||
    !file ||
    file.startsWith("/") ||
    /[\\\0]/.test(file) ||
    file.split("/").some((x) => x === "." || x === "..")
  )
    throw new Error("INVALID_CHANGED_PATH");
  if (
    registry.unrelatedFiles.includes(file) ||
    registry.unrelatedPrefixes.some((p) => file.startsWith(p))
  )
    return [];
  if (
    registry.sharedFiles.includes(file) ||
    registry.sharedPrefixes.some((p) => file.startsWith(p))
  )
    return units;
  if (file.startsWith("zhiqiranxyz/apps/tool/"))
    return ["tool-web", "tool-worker", "learn-web", "www"];
  if (file.startsWith("zhiqiranxyz/apps/learn/"))
    return ["learn-web", "learn-worker", "learn-converter", "www"];
  if (file.startsWith("zhiqiranxyz/apps/www/")) return ["www"];
  if (file.startsWith("zhiqiranxyz/apps/api/")) return units;
  // Unknown or governance/configuration changes are never assumed irrelevant.
  return units;
}
export function analyzeScope(
  { candidateSha, ref, event, phase = "L1", baselines = {} },
  git,
) {
  if (!isSha(candidateSha) || !git.exists(candidateSha))
    throw new Error("CANDIDATE_NOT_AVAILABLE");
  if (!["push", "pull_request", "manual"].includes(event))
    throw new Error("UNSUPPORTED_SOURCE_EVENT");
  if (!["L1", "L2", "L3"].includes(phase)) throw new Error("INVALID_PHASE");
  const active = units.filter((u) => phase !== "L1" || !u.startsWith("tool-"));
  const byUnit = {};
  for (const unit of active) {
    const base = baselines[unit];
    let files = [],
      reason = "DIFF",
      full = false;
    try {
      if (!base) throw new Error("FIRST_DEPLOYMENT");
      if (!isSha(base) || !git.exists(base))
        throw new Error("BASE_UNAVAILABLE");
      if (!git.isAncestor(base, candidateSha))
        throw new Error("BASE_NOT_ANCESTOR");
      files = git.diff(base, candidateSha);
      if (!Array.isArray(files)) throw new Error("ANALYSIS_FAILED");
      files.forEach(impact);
    } catch (e) {
      full = true;
      reason = [
        "FIRST_DEPLOYMENT",
        "BASE_UNAVAILABLE",
        "BASE_NOT_ANCESTOR",
      ].includes(e.message)
        ? e.message
        : "ANALYSIS_FAILED";
    }
    const affected = full || files.some((f) => impact(f).includes(unit));
    byUnit[unit] = {
      baseSha: base ?? null,
      files,
      full,
      reason: affected ? reason : "PROVEN_UNRELATED",
      affected,
    };
  }
  const affectedUnits = active.filter((u) => byUnit[u].affected);
  const explicitTool = Object.values(byUnit).some((r) =>
    r.files.some((f) => f.startsWith("zhiqiranxyz/apps/tool/")),
  );
  const unavailableUnits = [
    ...new Set([
      ...affectedUnits.filter((u) => !registry.units[u].implemented),
      ...(phase === "L1" && explicitTool ? ["tool-web", "tool-worker"] : []),
    ]),
  ];
  return {
    version: 1,
    phase,
    candidateSha,
    event,
    ref,
    publishBranch: event === "push" && ref === "refs/heads/main",
    byUnit,
    checkUnits: affectedUnits,
    buildUnits: affectedUnits,
    deployUnits: affectedUnits,
    unavailableUnits,
    source: "local-git-last-success-per-target-unit",
    externalActions: false,
  };
}
export function localGit(root) {
  const exec = (args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  return {
    exists: (sha) =>
      isSha(sha) &&
      spawnSync("git", ["cat-file", "-e", sha + "^{commit}"], {
        cwd: root,
        stdio: "ignore",
      }).status === 0,
    isAncestor: (a, b) =>
      spawnSync("git", ["merge-base", "--is-ancestor", a, b], {
        cwd: root,
        stdio: "ignore",
      }).status === 0,
    diff: (a, b) =>
      exec(["diff", "--no-renames", "--name-only", "-z", a, b, "--"])
        .split("\0")
        .filter(Boolean),
  };
}
