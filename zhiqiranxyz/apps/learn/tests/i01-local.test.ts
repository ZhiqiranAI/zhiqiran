import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { checkHttps, checkOriginal, checkSso } from "./integration/probes";

it("registers exactly seven L2-I01 assertions and rejects incomplete, skipped and duplicate real reports", async () => {
  const { selectSuite, validateTestReport } = await import(
    /* @vite-ignore */ new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  const suite = selectSuite("I", "L2-I01");
  const substeps = ["01", "02", "03"].map((step) => selectSuite("I", "L2-I01-" + step));
  expect(suite.assertions).toEqual(substeps.flatMap((step) => step.assertions));
  expect(suite.assertions).toHaveLength(7);
  for (const step of substeps) {
    const file = step.files[0];
    const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    for (const name of step.assertions) expect(source).toContain('it("' + name + " ");
  }
  const report = {
    success: true, numTotalTests: 7, numPassedTests: 7,
    testResults: substeps.map((step) => ({
      name: "/synthetic/" + step.files[0],
      assertionResults: step.assertions.map((title: string) => ({ title: title + " synthetic", status: "passed" })),
    })),
  };
  expect(validateTestReport(report, suite.files, suite.assertions)).toBe(7);
  report.testResults[2].assertionResults[0].title = report.testResults[2].assertionResults[1].title;
  expect(() => validateTestReport(report, suite.files, suite.assertions)).toThrow("MISSING_OR_DUPLICATE_STAGE_ASSERTION");
  report.testResults.pop();
  expect(() => validateTestReport(report, suite.files, suite.assertions)).toThrow("MISSING_OR_SKIPPED_TEST_FILE");
  expect(() => validateTestReport({ ...report, numPendingTests: 1 }, suite.files, suite.assertions))
    .toThrow("EMPTY_FAILED_OR_SKIPPED_TESTS");
});

it("rejects direct real-runner and verify entry before any network or credential access in a fixture or without admission", () => {
  for (const [script, args, mode, code] of [
    ["real-tests.mjs", ["I", "L2-I01"], "fixture", "STAGE_REQUIRES_EXPLICIT_REAL"],
    ["real-tests.mjs", ["I", "L2-I01"], "real", "INVALID_REAL_SUITE"],
    ["verify.mjs", ["I", "--task", "L2-I01", "--validate-only"], "real", "MISSING_ADMISSION"],
    ["verify.mjs", ["I", "--task", "L2-I01", "--development"], "fixture", "MISSING_ADMISSION"],
    ["verify.mjs", ["I", "--task", "L2-I01", "--development"], "real", "F_REQUIRES_FIXTURE"],
    ["verify.mjs", ["I", "--task", "L2-I01-02", "--development"], "fixture", "I01_DEVELOPMENT_TASK_REQUIRED"],
  ] as const) {
    const command = spawnSync(process.execPath, ["scripts/" + script, ...args], {
      encoding: "utf8",
      env: { PATH: process.env.PATH, LEARN_ADAPTER_MODE: mode },
    });
    expect(command.status).toBe(1);
    expect(command.stderr).toContain(code);
  }
});

it("binds development execution to the exact Gate and a sealed local approval with every operation scope", async () => {
  const load = (name: string) =>
    import(/* @vite-ignore */ new URL("../scripts/" + name, import.meta.url).href);
  const [{ verifyI01Development }, { fingerprint }, { validateI01Target }] = await Promise.all(
    ["i01-development.mjs", "delivery-policy.mjs", "i01-policy.mjs"].map(load),
  );
  const root = mkdtempSync(path.join(tmpdir(), "i01-development-test-"));
  const sha = "a".repeat(40), configDigest = "b".repeat(64);
  const checkout = { sha, dirty: false };
  const target = { environment: "i01-dev-local", isolation: "local-fixture" };
  const scopes = ["original-approval", "target-probe", "test-session-logout", "worker-health"];
  const plan = {
    id: "L2-I01-development-target", version: 1, result: "APPROVED", candidateSha: sha,
    configDigest, target, authorization: {
      operator: "developer", approvedBy: "reviewer", scopes,
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: new Date(Date.now() + 60_000).toISOString(),
    },
  };
  function write(file: string, data: object) {
    const bytes = JSON.stringify(data);
    writeFileSync(path.join(root, file), bytes);
    return createHash("sha256").update(bytes).digest("hex");
  }
  const admissionFile = path.join(root, "admission.json");
  try {
    const input = (approval = plan, gateSha = sha, sha256?: string) => {
      const gateDigest = write("gate.json", { id: "L2-G-F", result: "PASS", sha: gateSha });
      const actualApprovalDigest = write("target.json", approval);
      const admission = {
        task: "L2-I01", stage: "I", version: 1, candidateSha: sha, configDigest,
        releaseScope: "L2-I01-development", environmentDigest: fingerprint(target),
        receipts: { "L2-G-F": { result: "PASS", sha: gateSha, evidence: "gate.json", evidenceDigest: gateDigest } },
        i01Target: { file: "target.json", sha256: sha256 ?? actualApprovalDigest },
      };
      write("admission.json", admission);
      return admission;
    };
    const admission = input();
    expect(verifyI01Development(admissionFile, checkout, true)).toMatchObject({
      result: "ADMISSION_VALIDATED_NOT_RUN", sha, realIntegration: "NOT_RUN", rdsChecks: "NOT_RUN",
    });
    expect(() => validateI01Target(plan, admission)).toThrow("I01_TARGET_NOT_APPROVED");
    expect(() => verifyI01Development(admissionFile, { ...checkout, dirty: true }, true))
      .toThrow("CANDIDATE_NOT_ADMITTED");
    input(plan, "c".repeat(40));
    expect(() => verifyI01Development(admissionFile, checkout, true)).toThrow("STALE_ADMISSION_RECEIPT:L2-G-F");
    input(plan, sha, "c".repeat(64));
    expect(() => verifyI01Development(admissionFile, checkout, true)).toThrow("I01_EVIDENCE_DIGEST_MISMATCH");
    for (const scope of scopes) {
      input({ ...plan, authorization: { ...plan.authorization, scopes: scopes.filter((s) => s !== scope) } });
      expect(() => verifyI01Development(admissionFile, checkout, true)).toThrow("I01_AUTHORIZATION_REQUIRED");
    }
    input({ ...plan, authorization: { ...plan.authorization, endsAt: new Date(0).toISOString() } });
    expect(() => verifyI01Development(admissionFile, checkout, true)).toThrow("I01_AUTHORIZATION_REQUIRED");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("rehearses HTTPS, the exact original byte contract and cross-app logout using only an injected transport", async () => {
  const origins = {
    learn: "https://learn.example.invalid", tool: "https://tool.example.invalid",
    auth: "https://auth.example.invalid", www: "https://www.example.invalid",
  };
  const owner = "synthetic-owner-token", guest = "synthetic-other-token";
  const bytes = Buffer.from("synthetic document sample");
  let revoked = false;
  let fixtureVisible = false;
  const transport: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    expect(init?.redirect).toBe("manual");
    const headers = new Headers(init?.headers);
    const session = headers.get("cookie");
    const who = session === "zr_xyz_session=" + owner ? "owner"
      : !revoked && session === "zr_xyz_session=" + guest ? "guest" : null;
    if (url.pathname === "/api/health")
      return Response.json({ data: { service: url.origin === origins.learn ? "learn" : "tool-web", mode: "real" } });
    if (url.pathname === "/auth/fixture-login" || url.pathname === "/api/auth/fixture-login")
      return new Response(null, { status: fixtureVisible ? 200 : 404 });
    if (url.pathname === "/auth/login") return new Response(null, { status: 303, headers: { location: origins.auth } });
    if (url.pathname === "/api/auth/session")
      return Response.json({ data: { authenticated: !!who, userId: who, csrfToken: "synthetic-csrf" } });
    if (url.pathname === "/api/auth/logout") {
      if (headers.get("origin") !== origins.learn) return new Response(null, { status: 403 });
      revoked = true;
      return new Response(null, { status: 303 });
    }
    if (url.pathname === "/") return new Response("<html></html>", { headers: { "content-type": "text/html" } });
    if (url.pathname === "/api/learner/assets/a/download") {
      if (!who) return new Response(null, { status: 401 });
      if (who !== "owner") return new Response(null, { status: 403 });
      if (init?.method === "HEAD") return new Response(null, { headers: { "content-length": String(bytes.length) } });
      return headers.get("range") ? new Response(bytes.subarray(0, 8), {
        status: 206, headers: { "content-range": "bytes 0-7/" + bytes.length },
      }) : new Response(bytes, { headers: { "cache-control": "private, no-store" } });
    }
    throw new Error("unexpected synthetic request");
  };
  await checkHttps(origins, transport);
  fixtureVisible = true;
  await expect(checkHttps(origins, transport)).rejects.toThrow("I01_FIXTURE_LOGIN_EXPOSED");
  const sample = { assetId: "a", bindingId: "b", enrollmentId: "e", size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex") };
  await checkOriginal(origins.learn, sample, owner, guest, transport);
  await expect(checkOriginal(origins.learn, { ...sample, sha256: "a".repeat(64) }, owner, guest, transport))
    .rejects.toThrow("I01_ORIGINAL_DIGEST_MISMATCH");
  await checkSso(origins, "owner", "guest", owner, guest, transport);
  expect(revoked).toBe(true);
});
