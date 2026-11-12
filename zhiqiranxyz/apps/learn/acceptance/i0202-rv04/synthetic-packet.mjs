import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const app = fileURLToPath(new URL("../../", import.meta.url));
export const candidateSha = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: app,
  encoding: "utf8",
}).trim();
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const profile = "SYNTHETIC_OFFLINE";
export const releaseScope = "L1-I02-02/RV04";
const chain = "D02-INITIAL-LEARNER-GUIDE";
const roles = ["rights", "teaching", "release", "independent"];
const sourceDigest = sha("synthetic source snapshot");
const now = Date.now();
const at = (minutes) => new Date(now + minutes * 60_000).toISOString();

function syntheticPdf(version) {
  const page = `BT /F1 18 Tf 50 100 Td (Synthetic guide ${version}) Tj ET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 180] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${page.length} >>\nstream\n${page}endstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const start = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return String(start).padStart(10, "0") + " 00000 n \n";
  });
  return Buffer.from(
    body +
      `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF\n`,
  );
}

export function materialPacket(directory, fault, packetProfile = profile) {
  function put(file, value) {
    const bytes = Buffer.isBuffer(value)
      ? value
      : Buffer.from(JSON.stringify(value));
    writeFileSync(path.join(directory, file), bytes);
    return { file, sha256: sha(bytes) };
  }
  const scopeDir = path.join(app, "acceptance/i0202-rv04");
  const ossRoleBindings = put("oss-role-bindings.json", { fixture: true });
  const resources = {
    database: "learn_i0202_rv04",
    rdsHost: "rds.synthetic.invalid",
    rdsTls: "verify-full",
    bucket: "rv04-synthetic-bucket",
    runId: "synthetic-run",
    courseId:
      packetProfile === profile ? "rv04-synthetic" : "d02-formal-contract",
    offeringId: "rv04-offline",
    dbLogins: {
      owner: "learn_i0202_rv04_owner",
      web: "learn_i0202_rv04_web",
      zipWorker: "learn_i0202_rv04_zip_worker",
    },
    ossRoleBindingsSha256: ossRoleBindings.sha256,
    cohorts: ["active-1", "active-2", "alumni"].map((slot, i) => ({
      slot,
      classId: "rv04-" + ["a", "b", "c"][i],
    })),
    pdfKeys: ["a", "b"].map(
      (v) => "learn/i02/l1-i02-02/rv04/synthetic-run/guide-" + v + ".pdf",
    ),
    packageJobs: [],
  };
  for (const version of ["A", "B"])
    for (const { slot } of resources.cohorts) {
      const n = resources.packageJobs.length + 1;
      const jobId = "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
      resources.packageJobs.push({
        version,
        cohort: slot,
        jobId,
        requestId: "request-" + n,
        generation: 1,
        key: `learn/packages/${jobId}/1.zip`,
      });
    }
  if (fault === "job")
    resources.packageJobs[0].key = resources.packageJobs[1].key;
  const context = { releaseScope, candidateSha, profile: packetProfile };
  const versions = ["A", "B"].map((version, i) => {
    const pdfBytes = syntheticPdf(version);
    const pdf = { ...put(version + ".pdf", pdfBytes), bytes: pdfBytes.length };
    const source = put(
      version + ".source.md",
      Buffer.from("Synthetic canonical source " + version),
    );
    const use = {
      ...context,
      status: "SIGNED",
      version,
      channel: "NON_PRODUCTION_RV04",
      courseId: resources.courseId,
      offeringId: resources.offeringId,
      phase: "initial",
      audience: "learner",
      validFrom: at(-60),
      validUntil: at(120),
      fileSha256: pdf.sha256,
      sourceSha256: source.sha256,
      classIds: resources.cohorts.map((row) => row.classId),
      actions: ["original_file", "zip"],
    };
    if (version === "B" && fault === "license-digest")
      use.sourceSha256 = sha("wrong signed source");
    if (version === "B" && fault === "unsigned-license") use.status = "PENDING";
    const useDigest = sha(JSON.stringify(use));
    const signoffs = Object.fromEntries(
      roles.map((role) => [
        role,
        put(`${version}-${role}.json`, {
          status: "SIGNED",
          role,
          signer: "synthetic " + role,
          signedAt: at(-20),
          useDigest,
          authorityEvidence: put(
            `${version}-${role}.authority`,
            Buffer.from("synthetic authority"),
          ),
          signedEvidence: put(
            `${version}-${role}.signed`,
            Buffer.from("synthetic signed evidence"),
          ),
        }),
      ]),
    );
    if (version === "B" && fault === "missing-signoff") delete signoffs.rights;
    if (version === "B" && fault === "pdf")
      put(pdf.file, Buffer.from("%PDF-1.4\nMODIFIED\n"));
    if (version === "B" && fault === "source")
      put(source.file, Buffer.from("Modified source"));
    return {
      version,
      key: resources.pdfKeys[i],
      pdf,
      source,
      license: put(version + ".license.json", { ...use, signoffs }),
    };
  });
  const materials = put("materials.json", {
    ...context,
    chain,
    channel: "NON_PRODUCTION_RV04",
    courseId: resources.courseId,
    offeringId: resources.offeringId,
    versions,
  });
  const runtimeConfig = put("runtime.json", {
    ...context,
    previewDisabled: true,
  });
  const ca = put("ca.pem", Buffer.from("SYNTHETIC_OFFLINE_NO_TLS"));
  const environmentDigest = sha(
    JSON.stringify({
      resources,
      runtimeConfigSha256: runtimeConfig.sha256,
      caSha256: ca.sha256,
    }),
  );
  const window = {
    startsAt: at(-5),
    runnerStopsAt: at(15),
    cleanupEndsAt: at(40),
  };
  if (fault === "missing-window") delete window.startsAt;
  const planSha256 = sha(readFileSync(path.join(scopeDir, "plan.json")));
  const scopeSha256 = sha(readFileSync(path.join(scopeDir, "scope.json")));
  const approval = put("approval.json", {
    ...context,
    result: "APPROVED",
    ...window,
    planSha256,
    scopeSha256,
    environmentDigest,
    materialSha256: materials.sha256,
    approvedBy: "synthetic scope reviewer",
    approvedAt: at(-10),
  });
  const preflightResult =
    packetProfile === "FORMAL"
      ? "PASS_APPROVED_SCOPE_READONLY"
      : "SYNTHETIC_PREFLIGHT";
  const preflight = put("preflight.json", {
    result: preflightResult,
    releaseScope,
    candidateSha,
    environmentDigest,
    approvalSha256: approval.sha256,
    database: resources.database,
    bucket: resources.bucket,
    tls: "verify-full",
    versioning: "DISABLED",
    initialAbsent: [
      ...resources.pdfKeys,
      ...resources.packageJobs.map((job) => job.key),
    ],
  });
  const predecessor = path.join(app, "acceptance/i0202/predecessor");
  const manifest = put("manifest.json", {
    version: 1,
    ...context,
    ...window,
    resources,
    planSha256,
    scopeSha256,
    runtimeConfig,
    ca,
    materials,
    approval,
    preflight,
    ossRoleBindings,
    previous: path.join(predecessor, "receipt.json"),
    previousRunner: path.join(predecessor, "formal-runner-receipt.json"),
  });
  mkdirSync(path.join(directory, "bundle"));
  const fCandidate = put("bundle/l1-candidate.json", {
    sourceSha: candidateSha,
    sourceDigest,
  });
  const fRunner = put("bundle/receipt.json", {
    sha: candidateSha,
    sourceDigest,
    stage: "F",
    result: "PASS_F_CONTROLLED",
    realCloudCalls: 0,
  });
  const gate = {
    id: "L1-G-F",
    stage: "F",
    result: "PASS",
    scope: releaseScope,
    admission: "READY",
    sha: candidateSha,
    synthetic: true,
    reviewer: "synthetic gate reviewer",
    reviewedAt: at(-20),
    bundle: "bundle",
    candidateSourceDigest: sourceDigest,
    candidateSha256: fCandidate.sha256,
    fRunnerSha256: fRunner.sha256,
  };
  if (fault === "local-same-sha") {
    gate.scope += "/LOCAL_SYNTHETIC_ONLY";
    gate.admission = "LOCAL_ONLY";
  }
  const actualLocal = process.env.RV04_ACTUAL_LOCAL_GATE;
  if (fault === "local-e98") {
    gate.scope += "/LOCAL_SYNTHETIC_ONLY";
    gate.admission = "LOCAL_ONLY";
    gate.sha = "e98b0e1d2f65397a961787b672ff5483ef4d7da8";
  }
  const fGate = put(
    "gate.json",
    fault === "local-e98" && actualLocal ? readFileSync(actualLocal) : gate,
  );
  const i01 = put("i01.json", {
    id: "L1-I01",
    result: "DONE",
    releaseScope,
    profile: packetProfile,
    sha: candidateSha,
    environmentDigest,
    configDigest: manifest.sha256,
    localBundleDigest: fCandidate.sha256,
    resourceVerification: preflightResult,
    predecessorSha256: sha(
      readFileSync(path.join(predecessor, "receipt.json")),
    ),
  });
  return path.join(
    directory,
    put("admission.json", {
      ...context,
      version: 1,
      task: "L1-I02-02",
      stage: "I",
      ...(fault === "candidate" ? { candidateSha: "0".repeat(40) } : {}),
      environmentDigest,
      configDigest: manifest.sha256,
      i0202: { manifest: manifest.file, localBundleDigest: fCandidate.sha256 },
      receipts: {
        "L1-G-F": {
          result: "PASS",
          sha: candidateSha,
          evidence: fGate.file,
          evidenceDigest: fGate.sha256,
        },
        "L1-I01": {
          result: "DONE",
          sha: candidateSha,
          evidence: i01.file,
          evidenceDigest: i01.sha256,
        },
      },
    }).file,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (process.argv.length !== 3)
    throw Error("Usage: synthetic-packet.mjs <existing-output-directory>");
  console.log(materialPacket(path.resolve(process.argv[2])));
}
