import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const [label, report] = process.argv.slice(2);
if (process.env.LEARN_ADAPTER_MODE !== "fixture" || process.env.TOOL_ADAPTER_MODE !== "fixture" ||
    !["api", "shared", "profiles"].includes(label) || !path.isAbsolute(report ?? ""))
  throw Error("FIRST_BATCH_LOCAL_ONLY");

const cwd = fileURLToPath(new URL(label === "api" ? "../../api/" : "../../../", import.meta.url));
const require = createRequire(path.join(cwd, "package.json"));
const env = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "LANG", "CI"].filter((key) => process.env[key]).map((key) => [key, process.env[key]]),
);
env.XYZ_ADAPTER_MODE = "fixture";
env.NODE_OPTIONS = "--import=" + fileURLToPath(new URL("fixture-guard.mjs", import.meta.url));
function execute(executable, args) {
  const child = spawnSync(process.execPath, [executable, ...args], { cwd, env, stdio: "inherit" });
  if (child.error || child.status !== 0) throw Error("FIRST_BATCH_LOCAL_FAILED:" + label + ":" + executable);
}
function run(packageName, bin, ...args) {
  execute(path.join(path.dirname(require.resolve(packageName + "/package.json")), bin), args);
}
if (label === "profiles") {
  execute(fileURLToPath(new URL("first-batch-profiles.mjs", import.meta.url)), [report]);
  process.exit(0);
}
if (label === "api") {
  run("@tanstack/router-cli", "bin/tsr.cjs", "generate");
  run("typescript", "bin/tsc", "--noEmit", "-p", "tsconfig.json");
} else {
  for (const project of ["core", "skill-template"]) {
    run("typescript", "bin/tsc", "--noEmit", "-p", "packages/" + project + "/tsconfig.json");
  }
}
run("vitest", "vitest.mjs", "run", "--config", "vitest.config.ts",
  ...(label === "shared" ? ["packages"] : []), "--reporter=json", "--outputFile=" + report);
if (label === "api") run("vite", "bin/vite.js", "build");
