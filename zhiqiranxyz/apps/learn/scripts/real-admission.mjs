import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { digest, validateAdmission } from "./stage-policy.mjs";

export function readRealAdmission(stage, task, file, prebuild = false, checkout) {
  if (!file) throw new Error("MISSING_ADMISSION");
  const root = path.dirname(path.resolve(file));
  const sha = checkout?.sha ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const dirty = checkout?.dirty ?? !!execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim();
  const receipt = validateAdmission(stage, task, JSON.parse(readFileSync(file, "utf8")), {
    sha, dirty, prebuild,
    checkEvidence: (id, gate) => {
      try {
        const body = readFileSync(path.resolve(root, gate.evidence));
        const evidence = JSON.parse(body);
        return gate.evidenceDigest === digest(body) &&
          evidence.id === id && evidence.result === gate.result && evidence.sha === gate.sha;
      } catch {
        return false;
      }
    },
    isAncestor: (base, head) => typeof base === "string" && /^[a-f0-9]{40}$/.test(base) &&
      spawnSync("git", ["merge-base", "--is-ancestor", base, head]).status === 0,
  });
  return { receipt, root };
}
