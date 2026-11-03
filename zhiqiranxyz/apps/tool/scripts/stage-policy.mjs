import { createHash } from "node:crypto";
export const tasks = {
  F: [
    "L2-F05-01",
    "L2-F05-02",
    "L2-F05-03",
    "L2-F05",
    "L2-F04-01",
    "L2-F04-02",
    "L2-F04-03",
    "L2-F04",
    "L2-F09",
    "L2-F09-01",
    "L2-F09-02",
    "L2-F09-03",
    "L2-F10-01",
    "L2-F10-02",
    "L2-F10-03",
    "L2-F10",
    "L2-F11-01",
    "L2-F11-02",
    "L2-F11-03",
    "L2-F11",
  ],
  I: [
    "L2-I01",
    "L2-I01-01",
    "L2-I01-02",
    "L2-I01-03",
    "L2-I02",
    "L2-I02-01",
    "L2-I02-02",
    "L2-I02-03",
  ],
  P: [
    "L2-P01",
    "L2-P01-01",
    "L2-P01-02",
    "L2-P01-03",
    "L2-P02",
    "L2-P02-01",
    "L2-P02-02",
    "L2-P02-03",
  ],
};
export function parseArguments(args) {
  const [stage, ...raw] = args;
  const rest = raw[0] === "--" ? raw.slice(1) : raw;
  if (!Object.hasOwn(tasks, stage))
    throw Error("UNKNOWN_OR_UNAUTHORIZED_STAGE");
  const values = {};
  for (let i = 0; i < rest.length; i += 2) {
    const k = rest[i];
    if (
      !["--task", "--mode", "--admission"].includes(k) ||
      Object.hasOwn(values, k) ||
      !rest[i + 1] ||
      rest[i + 1].startsWith("--")
    )
      throw Error("INVALID_RUNNER_ARGUMENT");
    values[k] = rest[i + 1];
  }
  const task = values["--task"];
  if (!tasks[stage].includes(task)) throw Error("UNKNOWN_OR_WRONG_STAGE_TASK");
  const mode = values["--mode"] ?? (stage === "F" ? "fixture" : "real");
  if (mode !== (stage === "F" ? "fixture" : "real"))
    throw Error("STAGE_MODE_MISMATCH");
  if (stage === "F" && values["--admission"])
    throw Error("F_CANNOT_USE_REAL_ADMISSION");
  return { stage, task, mode, admissionFile: values["--admission"] };
}
export function assertMode(selection, env) {
  if (
    (env.TOOL_ADAPTER_MODE ?? selection.mode) !== selection.mode ||
    (selection.stage === "F" && env.NODE_ENV === "production") ||
    (selection.stage !== "F" &&
      (env.TOOL_LOCAL_FIXTURE ||
        env.TOOL_FIXTURE_DIRECTORY ||
        env.NODE_OPTIONS))
  )
    throw Error("STAGE_ENVIRONMENT_MISMATCH");
}
export function selectedSubtasks(task) {
  if (["L2-F05","L2-F05-03"].includes(task)) return ["L2-F05-01","L2-F05-02","L2-F05-03"];
  if (["L2-F04","L2-F04-03"].includes(task)) return ["L2-F04-01","L2-F04-02","L2-F04-03"];
  if (task === "L2-F11") return ["L2-F11-01", "L2-F11-02", "L2-F11-03"];
  if (task === "L2-F10") return ["L2-F10-01", "L2-F10-02", "L2-F10-03"];
  return task === "L2-F09"
    ? tasks.F.filter((t) => t.startsWith("L2-F09-"))
    : [task];
}
export function collection(stage, files) {
  const match = files.filter((f) => /\.test\.tsx?$/.test(f));
  const isReal = (f) =>
    /(?:^|\/)(?:integration|performance)\//.test(f) ||
    /\.(?:integration|performance)\.test\./.test(f);
  return match.filter((f) =>
    stage === "F"
      ? !isReal(f)
      : stage === "I"
        ? /(?:^|\/)integration\//.test(f) && !/(?:^|\/)performance\//.test(f)
        : /(?:^|\/)performance\//.test(f),
  );
}
export function validateReport(
  report,
  expectedFiles,
  requiredNames,
  allowExtra = false,
  useCaseOrdinals = false,
) {
  if (
    !expectedFiles.length ||
    !requiredNames.length ||
    !report.success ||
    !report.numTotalTests ||
    report.numTotalTests !== report.numPassedTests ||
    report.numFailedTests ||
    report.numPendingTests ||
    report.numTodoTests ||
    !Array.isArray(report.testResults)
  )
    throw Error("EMPTY_FAILED_SKIPPED_TESTS");
  const names = [];
  const caseNames = [];
  for (const f of report.testResults) {
    if (
      !expectedFiles.includes(f.name) ||
      !f.assertionResults.length ||
      f.assertionResults.some((t) => t.status !== "passed")
    )
      throw Error("WRONG_STAGE_OR_EMPTY_TEST_FILE");
    for (const [index, t] of f.assertionResults.entries()) {
      names.push(t.fullName);
      caseNames.push(useCaseOrdinals ? f.name + "#" + index : t.fullName);
    }
  }
  if (
    expectedFiles.some((f) => !report.testResults.some((r) => r.name === f)) ||
    requiredNames.some((n) => names.filter((name) => name === n).length !== 1) ||
    (!allowExtra && names.some((n) => !requiredNames.includes(n))) ||
    new Set(caseNames).size !== caseNames.length ||
    names.length !== report.numTotalTests
  )
    throw Error("OMITTED_DUPLICATE_OR_UNREGISTERED_ASSERTIONS");
}
export function admitReal(selection, context) {
  if (selection.stage === "F") throw Error("REAL_ADMISSION_IN_F");
  if (
    !/^[a-f0-9]{40}$/.test(context.sha ?? "") ||
    context.admission?.sha !== context.sha ||
    context.admission?.sourceDigest !== context.sourceDigest ||
    context.admission?.stage !== selection.stage ||
    context.admission?.task !== selection.task
  )
    throw Error("STALE_OR_MISSING_CANDIDATE_ADMISSION");
  const required =
    selection.stage === "I" ? ["L2-G-F", "L1-RELEASE"] : ["L2-G-I"];
  if (
    required.some(
      (id) =>
        !context.admission.gates?.some(
          (g) =>
            g.id === id &&
            g.result === "PASS" &&
            (id === "L1-RELEASE"
              ? /^[a-f0-9]{40}$/.test(g.sha ?? "")
              : g.sha === context.sha),
        ),
    )
  )
    throw Error("STAGE_GATE_NOT_PASSED");
  if (!context.externalAuthorization)
    throw Error("EXTERNAL_ACTIONS_NOT_AUTHORIZED");
  if (!context.suiteFiles?.length)
    throw Error("REAL_STAGE_ASSERTIONS_NOT_IMPLEMENTED");
  if (
    !context.trustedAdmissionHash ||
    context.trustedAdmissionHash !==
      createHash("sha256").update(context.admissionBytes).digest("hex")
  )
    throw Error("UNTRUSTED_ADMISSION_ARTIFACT");
  return { mode: "real", stage: selection.stage, task: selection.task };
}
export function assertPrerequisites(registry, read, isAncestor, task) {
  const needed = ["L2-F05","L2-F05-03"].includes(task)
    ? ["L1-G-F","L2-F03","L2-F04","L2-F11","L2-F05-01","L2-F05-02"]
    : task === "L2-F05-02"
    ? ["L1-G-F","L2-F03","L2-F04","L2-F11","L2-F05-01"]
    : task === "L2-F05-01"
    ? ["L1-G-F","L2-F03","L2-F04","L2-F11"]
    : ["L2-F04","L2-F04-03"].includes(task)
    ? ["L1-G-F", "L2-F09", "L2-F02", "L2-F11", "L2-F04-01", "L2-F04-02"]
    : task === "L2-F04-02"
    ? ["L1-G-F", "L2-F09", "L2-F02", "L2-F11", "L2-F04-01"]
    : task === "L2-F04-01"
    ? ["L1-G-F", "L2-F09", "L2-F02", "L2-F11"]
    : ["L2-F11", "L2-F11-03"].includes(task)
    ? ["L1-G-F", "L2-F09", "L2-F10", "L2-F11-01", "L2-F11-02"]
    : task === "L2-F11-02"
      ? ["L1-G-F", "L2-F09", "L2-F10", "L2-F11-01"]
      : task === "L2-F11-01"
        ? ["L1-G-F", "L2-F09", "L2-F10"]
        : ["L2-F10-03", "L2-F10"].includes(task)
          ? ["L1-G-F", "L2-F09", "L2-F10-01", "L2-F10-02"]
          : task === "L2-F10-02"
            ? ["L1-G-F", "L2-F09", "L2-F10-01"]
            : task === "L2-F10-01"
              ? ["L1-G-F", "L2-F09"]
              : task === "L2-F09-01"
                ? ["L1-G-F"]
                : task === "L2-F09-02"
                  ? ["L1-G-F", "L2-F09-01"]
                  : ["L1-G-F", "L2-F09-01", "L2-F09-02"];
  for (const id of needed) {
    const p = registry.items.find((p) => p.task === id);
    if (!p) throw Error("MISSING_PREDECESSOR");
    const bytes = read(p.file);
    if (createHash("sha256").update(bytes).digest("hex") !== p.sha256)
      throw Error("PREDECESSOR_BYTES_CHANGED");
    const r = JSON.parse(bytes);
    if (
      r.sha !== p.sha ||
      r.result !== p.result ||
      !isAncestor(r.sha) ||
      (id === "L1-G-F" && r.admission !== "READY") ||
      (["L2-F09", "L2-F10", "L2-F02", "L2-F11", "L2-F04", "L2-F03"].includes(id) &&
        (!r.packageComplete || !r.sourceBound)) ||
      (["L2-F10-01", "L2-F10-02", "L2-F11-01", "L2-F11-02", "L2-F04-01", "L2-F04-02", "L2-F05-01", "L2-F05-02"].includes(id) &&
        !r.sourceBound)
    )
      throw Error("PREDECESSOR_NOT_ACCEPTED");
  }
  return needed;
}
