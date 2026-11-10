import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { readI01 } from "../../scripts/i01-admission.mjs";
const { verifyFrozen } = await import(
  /* @vite-ignore */ new URL("../../scripts/l1-closure.mjs", import.meta.url).href
);

export const admission = process.env.LEARN_I01_ADMISSION;
let admitted: ReturnType<typeof readI01> | undefined;
export function context() {
  if (admitted) {
    if (Date.now() >= Date.parse(admitted.manifest.endsAt)) throw Error("I01_WINDOW");
    return admitted;
  }
  if (!admission || process.env.LEARN_VERIFICATION_STAGE !== "I")
    throw Error("I01_ADMISSION_REQUIRED");
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim())
    throw Error("I01_DIRTY_CANDIDATE");
  admitted = readI01({ admission, sha, env: process.env, verifyFrozen, now: Date.now() });
  return admitted;
}

export function loadJson(file: string) {
  return JSON.parse(readFileSync(file, "utf8"));
}
