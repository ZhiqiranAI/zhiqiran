import { readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { assertToolNode } from "./runtime-policy.mjs";
assertToolNode();
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
const require = createRequire(import.meta.url);
if (
  process.env.NODE_ENV === "production" ||
  (process.env.TOOL_ADAPTER_MODE ?? "fixture") !== "fixture"
)
  throw Error("TOOL_F_REQUIRES_FIXTURE");
const commands = {
  diagnose: [null, "scripts/fixture-env.mjs"],
  routes: ["@tanstack/router-cli/package.json", "bin/tsr.cjs", "generate"],
  check: [
    "typescript/package.json",
    "bin/tsc",
    "--noEmit",
    "-p",
    "tsconfig.json",
  ],
  test: [
    "vitest/package.json",
    "vitest.mjs",
    "run",
    "--config",
    "vitest.config.ts",
  ],
  build: ["vite/package.json", "bin/vite.js", "build"],
  dev: ["vite/package.json", "bin/vite.js"],
  start: [null, ".output/server/index.mjs"],
  worker: [null, "scripts/fixture-worker.mjs"],
  "test:document-qa": [null, "scripts/document-qa-browser.mjs"],
  "test:document-qa-execution": [null, "scripts/document-qa-browser.mjs", "--execute"],
  "test:smoke": [null, "scripts/smoke.mjs"],
  "test:persistence": [null, "scripts/persistence-smoke.mjs"],
  "test:control": [null, "scripts/control-smoke.mjs"],
  "check:deployment": [null, "scripts/deployment-check.mjs"],
  "test:prompt": [null, "scripts/prompt-smoke.mjs"],
  "test:upgrade": [null, "scripts/upgrade-smoke.mjs"],
  "test:workshop": [null, "scripts/workshop-smoke.mjs"],
  "test:assets-browser": [null,"scripts/assets-browser.mjs"],
  "test:assets-process": [null,"scripts/assets-process.mjs"],
  "test:quality": [null,"scripts/quality-check.mjs"],
  "test:comparison-process": [null, "scripts/comparison-process.mjs"],
  "test:comparison-browser": [null, "scripts/comparison-browser.mjs"],
};
const name = process.argv[2];
if (!Object.hasOwn(commands, name)) throw Error("UNKNOWN_TOOL_COMMAND");
const extra = process.argv.slice(3);
if (
  extra.some((x) => !/^--(?:reporter=json|outputFile=\/[^\n]+)$/.test(x)) ||
  (extra.length && name !== "test")
)
  throw Error("UNKNOWN_TOOL_ARGUMENT");
const env = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "LANG", "CI", "TERM", "TOOL_VERIFICATION_ID"]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);
Object.assign(env, {
  TOOL_ADAPTER_MODE: "fixture",
  TOOL_LOCAL_FIXTURE: "1",
  ...(env.TOOL_VERIFICATION_ID
    ? {
        TOOL_FIXTURE_DIRECTORY: path.join(
          app,
          ".artifacts/fixture-db",
          createHash("sha256").update(env.TOOL_VERIFICATION_ID).digest("hex"),
        ),
      }
    : {}),
  TOOL_ORIGIN: "http://127.0.0.1:3040",
  HOST: "127.0.0.1",
  PORT: "3040",
  NODE_OPTIONS: `--import=${fileURLToPath(new URL("fixture-guard.mjs", import.meta.url))} --import=${fileURLToPath(new URL("fixture-bootstrap.mjs", import.meta.url))}`,
});
function run([pkg, rel, ...args]) {
  const file = pkg
    ? path.join(path.dirname(require.resolve(pkg)), rel)
    : path.join(app, rel);
  const child = spawnSync(process.execPath, [file, ...args], {
    cwd: app,
    env,
    stdio: "inherit",
  });
  if (child.error || child.status !== 0) process.exit(child.status ?? 1);
}
if (["check", "build", "test"].includes(name)) run(commands.routes);
run([...commands[name], ...extra]);
if (name === "check")
  for (const f of readdirSync(path.join(app, "scripts")).filter((f) =>
    f.endsWith(".mjs"),
  )) {
    const checked = spawnSync(
      process.execPath,
      ["--check", path.join(app, "scripts", f)],
      { cwd: app, env, stdio: "inherit" },
    );
    if (checked.error || checked.status !== 0)
      process.exit(checked.status ?? 1);
  }
if (name === "build")
  run([
    "vite/package.json",
    "bin/vite.js",
    "build",
    "--config",
    "scripts/worker.config.mjs",
  ]);
