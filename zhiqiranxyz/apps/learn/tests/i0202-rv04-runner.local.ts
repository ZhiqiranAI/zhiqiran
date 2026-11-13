import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, it } from "vitest";
import { syntheticPdf } from "../acceptance/i0202-rv04/synthetic-packet.mjs";
import { readRV04Admission, type RV04Actor, type RV04Input } from "../scripts/i0202-rv04-admission.mjs";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { fixtureDeliveryObjects, type DeliveryObjects } from "../src/server/delivery-objects.server";
import type { SqlConnection } from "../src/server/platform/database.server";
import { fixture } from "./platform-fixture";
import { actorSlots, rv04Scenario, sha } from "./rv04/scenario";

const slice = process.env.LEARN_DOCUMENT_SLICE ?? "L1-I02-02/RV04";
const closedPreview = slice === "L1-I02-02/RV07-CLOSED";
const assertion = closedPreview ? "L1I0202-RV07-CLOSED" : "L1I0202-RV04";

describe.sequential("RV04 shared scenario with local adapters", () => {
  let db: Awaited<ReturnType<typeof fixture>> | undefined;
  let scratch: string | undefined;
  let scenario: Awaited<ReturnType<typeof rv04Scenario>>;
  let record: ((event: string, data: object) => void) | undefined;
  afterAll(async () => {
    if (!scratch) return;
    try {
      await db?.pg.close();
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
    await assert.rejects(() => stat(scratch!), { code: "ENOENT" });
    record?.("phase", { id: "CLEANUP_LOCAL", result: "PASS", scratchRemoved: true, formalCleanup: "NOT_RUN" });
  });
  it("L1I0202-PRE validates admitted synthetic inputs and nine absent keys", async () => {
    const env = process.env;
    const admission = env.RV04_LOCAL_ADMISSION, output = env.RV04_EVIDENCE_PATH;
    assert(admission && output, "RV04_LOCAL_LAUNCHER");
    const bytes = readFileSync(admission);
    const admissionSha256 = sha(bytes);
    assert.equal(admissionSha256, env.RV04_LOCAL_ADMISSION_SHA256);
    const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
    const packet = readRV04Admission({
      admission, receipt: JSON.parse(bytes.toString()), sha: git("rev-parse", "HEAD"),
      dirty: !!git("status", "--porcelain"), env, validateOnly: false, localRun: true,
      verifyFrozen() { throw Error("RV04_LOCAL_GATE_ONLY"); },
    });
    assert.equal(packet.releaseScope, slice);
    record = (event, data) => appendFileSync(output, JSON.stringify({
      event, candidateSha: packet.candidateSha, admissionSha256,
      runId: packet.resources.runId, ...data,
    }) + "\n");
    const pdf = syntheticPdf("teacher probe"), source = "Synthetic canonical source for teacher only";
    const teacher: RV04Input = {
      version: "teacher", pdf, source, fileSha256: sha(pdf), sourceSha256: sha(source),
      key: packet.scope.inputPrefix + packet.resources.runId + "/teacher-probe.pdf",
      permitSha256: sha("LOCAL_SYNTHETIC_ONLY teacher probe"),
    };
    scratch = await mkdtemp(path.join(tmpdir(), "learn-rv04-offline-"));
    db = await fixture();
    const local = fixtureDeliveryObjects(scratch);
    const keys = [...packet.resources.pdfKeys, teacher.key];
    const files = new Map(keys.map((key, i) =>
      [key, "learn/documents/00000000-0000-4000-8000-0000000000" + (21 + i) + "/source.pdf"]));
    const mapped: DeliveryObjects = {
      headObject: key => local.headObject(files.get(key) ?? key),
      getObjectStream: (key, options) => local.getObjectStream(files.get(key) ?? key, options),
      putObject: (key, input, options) => local.putObject(files.get(key) ?? key, input, options),
    };
    const auth = readConfig({ LEARN_FILE_PREVIEW_DISABLED: "true" });
    const authority = createFixtureAuthority();
    const actors = Object.fromEntries(actorSlots.map(s => [s, "rv04-" + s])) as Record<RV04Actor, string>;
    const cookies = Object.fromEntries(actorSlots.map(s =>
      [s, "zr_xyz_session=" + authority.login(actors[s])])) as Record<RV04Actor, string>;
    scenario = await rv04Scenario(packet, teacher, {
      owner: { transaction: (work) => db!.pg.transaction(tx => work(tx as SqlConnection)) },
      web: db.db, worker: db.db,
      objects: { intake: mapped, web: mapped, zipWorker: mapped },
      auth, transport: authority.transport, authority, cookies, actors,
      approvalDigest: admissionSha256, record,
      inWindow() { assert(Date.now() < Date.parse(packet.runnerStopsAt)); },
      async absent(role, key) {
        assert(["web", "intake"].includes(role));
        await assert.rejects(() => mapped.headObject(key), { code: "ENOENT" });
      },
      async anonymousReadDenied() { record!("oss-anonymous", { result: "NOT_RUN_FIXTURE" }); },
    });
    await scenario.pre();
    record("phase", { id: "L1I0202-PRE", result: "PASS", realPreflight: "NOT_RUN" });
  }, 30000);
  it(assertion + " validates isolation, pending denial, history and six authorized ZIPs", async () => {
    assert(scenario && record);
    await scenario.run(closedPreview);
    record("phase", { id: assertion, result: "PASS", formalResult: "NOT_RUN" });
  }, 30000);
});
