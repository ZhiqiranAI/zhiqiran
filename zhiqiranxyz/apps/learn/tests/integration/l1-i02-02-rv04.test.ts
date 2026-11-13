import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, it } from "vitest";
import { readRV04Admission } from "../../scripts/i0202-rv04-admission.mjs";
import { realRV04 } from "../rv04/real";
import { rv04Scenario, sha } from "../rv04/scenario";

const slice = process.env.LEARN_DOCUMENT_SLICE ?? "L1-I02-02/RV04";
const closedPreview = slice === "L1-I02-02/RV07-CLOSED";
const assertion = closedPreview ? "L1I0202-RV07-CLOSED" : "L1I0202-RV04";

describe.sequential("RV04 independent real runner", () => {
  let real: Awaited<ReturnType<typeof realRV04>> | undefined;
  let scenario: Awaited<ReturnType<typeof rv04Scenario>>;
  let record: ((event: string, value: object) => void) | undefined;
  afterAll(async () => {
    if (!real) return;
    await real.close();
    record!("phase", { id: "RUNTIME_CLOSED", result: "PASS", externalCleanup: "NOT_RUN" });
  });

  it("L1I0202-PRE validates the same admitted SHA, private inputs and role isolation", async () => {
    const env = process.env;
    const admission = env.LEARN_RV04_ADMISSION, events = env.RV04_EVIDENCE_PATH,
      secrets = env.LEARN_RV04_SECRETS;
    assert(env.LEARN_VERIFICATION_STAGE === "I" && env.LEARN_ADAPTER_MODE === "real" &&
      !env.LEARN_LOCAL_FIXTURE && admission && events && secrets &&
      env.LEARN_VERIFICATION_ID && path.isAbsolute(admission) && path.isAbsolute(events), "RV04_FORMAL_LAUNCHER");
    const bytes = readFileSync(admission);
    const admissionSha256 = sha(bytes);
    assert.equal(admissionSha256, env.LEARN_RV04_ADMISSION_SHA256, "RV04_ADMISSION_CHANGED");
    const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
    const { verifyFrozen } = await import(/* @vite-ignore */ new URL("../../scripts/l1-closure.mjs", import.meta.url).href);
    const packet = readRV04Admission({
      admission, receipt: JSON.parse(bytes.toString()), sha: git("rev-parse", "HEAD"),
      dirty: !!git("status", "--porcelain"), env, validateOnly: false, verifyFrozen,
    });
    assert.equal(packet.releaseScope, slice);
    record = (event, value) => appendFileSync(events, JSON.stringify({
      event, at: new Date().toISOString(), candidateSha: packet.candidateSha,
      admissionSha256, runId: packet.resources.runId, ...value,
    }) + "\n", { mode: 0o600 });
    real = await realRV04(packet, secrets, record);
    await real.preflight();
    scenario = await rv04Scenario(packet, packet.teacher, real.ports);
    await scenario.pre();
    record("phase", { id: "L1I0202-PRE", result: "PASS" });
  }, 120_000);

  it(assertion + " enforces teacher, pending original, historical preview and replacement access", async () => {
    assert(scenario && record, "RV04_PRE_REQUIRED");
    try {
      await scenario.run(closedPreview);
      record("phase", { id: assertion, result: "PASS" });
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const stack = error instanceof Error ? error.stack : undefined;
      const location = stack?.match(/tests\/(?:rv04\/[^:\n]+|integration\/l1-i02-02-rv04\.test\.ts):\d+:\d+/)?.[0];
      record("assertion-failure", { id: assertion, location,
        code: typeof code === "string" && /^[A-Z0-9_]{2,64}$/.test(code) ? code : "UNCLASSIFIED" });
      throw error;
    }
  }, 1_790_000);
});
