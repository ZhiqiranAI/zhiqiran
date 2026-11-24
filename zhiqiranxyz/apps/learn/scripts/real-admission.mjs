import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { readLocalEvidence } from "./delivery-policy.mjs";
import { groups } from "./online-stage-groups.mjs";
import { digest, validateAdmission } from "./stage-policy.mjs";

export function readRealAdmission(stage, task, file, prebuild = false, checkout) {
  if (!file) throw new Error("MISSING_ADMISSION");
  const root = path.dirname(path.resolve(file));
  const sha = checkout?.sha ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const dirty = checkout?.dirty ?? !!execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim();
  const admissionBytes = readFileSync(file);
  const expected = process.env.LEARN_STAGE_ADMISSION_DIGEST;
  if (groups[task] && expected && digest(admissionBytes) !== expected) throw Error("STAGE_ADMISSION_CHANGED");
  const receipt = validateAdmission(stage, task, JSON.parse(admissionBytes), {
    sha, dirty, prebuild,
    checkEvidence: (id, gate) => {
      try {
        const body = groups[task] ? readLocalEvidence(root, gate.evidence) : readFileSync(path.resolve(root, gate.evidence));
        const evidence = JSON.parse(body);
        if (groups[task] && !id.endsWith("-G-F") &&
            ["environmentDigest", "imageDigest", "configDigest"].some(key => evidence[key] !== gate[key])) return false;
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
