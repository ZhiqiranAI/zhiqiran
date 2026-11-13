import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rv07ClosedScope } from "../../scripts/i0202-rv04-admission.mjs";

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

export function syntheticPdf(version) {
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

export function materialPacket(directory, fault, packetProfile = profile, formalShape, packetScope = releaseScope) {
  if (formalShape && packetProfile !== "FORMAL") throw Error("TEST_FORMAL_PROFILE");
  function put(file, value) {
    const bytes = Buffer.isBuffer(value)
      ? value
      : Buffer.from(JSON.stringify(value));
    writeFileSync(path.join(directory, file), bytes);
    return { file, sha256: sha(bytes) };
  }
  if (![releaseScope, rv07ClosedScope].includes(packetScope)) throw Error("TEST_DOCUMENT_SCOPE");
  const rv07 = packetScope === rv07ClosedScope;
  const scopeDir = path.join(app, rv07 ? "acceptance/i0202-rv07-closed" : "acceptance/i0202-rv04");
  const scope = JSON.parse(readFileSync(path.join(scopeDir, "scope.json")));
  const database = fault === "sibling-db" ? "learn_i0202_rv04" : scope.database;
  const objectRoot = scope.inputPrefix + "synthetic-run/";
  let ossRoleBindings = put("oss-role-bindings.json", { fixture: true });
  const resources = {
    database,
    rdsHost: "rds.synthetic.invalid",
    rdsTls: "verify-full",
    bucket: "rv04-synthetic-bucket",
    runId: "synthetic-run",
    courseId:
      packetProfile === profile ? "rv04-synthetic" : "d02-formal-contract",
    offeringId: "rv04-offline",
    dbLogins: {
      owner: database + "_owner",
      web: database + "_web",
      zipWorker: database + "_zip_worker",
    },
    ossRoleBindingsSha256: ossRoleBindings.sha256,
    cohorts: ["active-1", "active-2", "alumni"].map((slot, i) => ({
      slot,
      classId: "rv04-" + ["a", "b", "c"][i],
    })),
    pdfKeys: ["a", "b"].map(
      (v) => objectRoot + "guide-" + v + ".pdf",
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
  const context = { releaseScope: packetScope, candidateSha, profile: packetProfile };
  function syntheticSignoffs(use, version) {
    const useDigest = sha(JSON.stringify(use));
    return Object.fromEntries(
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
  }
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
    const signoffs = syntheticSignoffs(use, version);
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
  let runtimeFields = {};
  if (formalShape) {
    const actors = Object.fromEntries(
      ["editor","reviewer","publisher","teacher","active-1","active-2","alumni"].map(s => [s, "rv04-" + s]));
    runtimeFields = {
      actors, origin: "https://learn.example.test", authOrigin: "https://auth.example.test",
      ossRegion: "oss-cn-shanghai", ossEndpoint: "https://oss-cn-shanghai.aliyuncs.com",
      resourceMarker: `${packetScope}:${resources.runId}:${candidateSha}`,
      historicalPageSha256: sha("test placeholder"), allowScratchFormalPublications: true,
    };
    const bytes = syntheticPdf(fault === "teacher-duplicates-a" ? "A" : "teacher probe");
    const pdf = { ...put("teacher.pdf", bytes), bytes: bytes.length };
    const source = put("teacher.source.md", Buffer.from("Synthetic teacher source"));
    const use = {
      ...context, status: fault === "teacher-unsigned" ? "PENDING" : "SIGNED",
      version: "teacher", channel: "NON_PRODUCTION_RV04", courseId: resources.courseId,
      offeringId: resources.offeringId, phase: "initial", audience: "teacher",
      fileSha256: pdf.sha256, sourceSha256: source.sha256, teacherId: actors.teacher,
      validFrom: at(-60), validUntil: at(120), actions: ["original_file"],
    };
    const key = objectRoot + "teacher-probe.pdf";
    resources.teacherProbe = { key, pdf, source, license: put("teacher.license.json", {
      ...use, signoffs: syntheticSignoffs(use, "teacher"),
    }) };
    const zip = resources.packageJobs.map(job => job.key);
    const pdfs = [...resources.pdfKeys, key];
    const all = [...resources.pdfKeys, ...zip, key];
    ossRoleBindings = put("oss-role-bindings.json", {
      identities: Object.fromEntries(["intake","web","zipWorker","cleanup"].map(s => [s, "test-" + s])),
      access: {
        intake: { get: pdfs, put: pdfs, inspectBucket: ["GetBucketAcl", "GetBucketVersioning"] },
        web: { get: all, put: [] },
        zipWorker: { get: fault === "teacher-worker-readable" ? pdfs : resources.pdfKeys, put: zip },
        cleanup: { get: all, delete: all },
      },
    });
    resources.ossRoleBindingsSha256 = ossRoleBindings.sha256;
  }
  const runtimeConfig = put("runtime.json", {
    ...context,
    previewDisabled: true,
    ...runtimeFields,
  });
  const ca = put("ca.pem", Buffer.from(formalShape?.ca ?? "SYNTHETIC_OFFLINE_NO_TLS"));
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
    releaseScope: packetScope,
    candidateSha,
    environmentDigest,
    approvalSha256: approval.sha256,
    database: resources.database,
    bucket: resources.bucket,
    tls: "verify-full",
    versioning: "DISABLED",
    ...(formalShape ? { bucketAcl: "private", nonProduction: true } : {}),
    initialAbsent: [
      ...resources.pdfKeys,
      ...resources.packageJobs.map((job) => job.key),
      ...(formalShape ? [resources.teacherProbe.key] : []),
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
    scope: fault === "sibling-gate" ? (rv07 ? releaseScope : rv07ClosedScope) : packetScope,
    ...(rv07 && formalShape ? { canAdmitFormalRV07Closed: true } : {}),
    admission: "READY",
    sha: candidateSha,
    synthetic: !formalShape,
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
    releaseScope: packetScope,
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
  const flag = process.argv[3];
  if (!process.argv[2] || process.argv.length > 4 || (flag && flag !== "--rv07-closed"))
    throw Error("Usage: synthetic-packet.mjs <existing-output-directory> [--rv07-closed]");
  console.log(materialPacket(
    path.resolve(process.argv[2]), undefined, profile, undefined,
    flag ? rv07ClosedScope : releaseScope,
  ));
}
