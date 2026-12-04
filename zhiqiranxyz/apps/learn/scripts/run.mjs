import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { withoutVideo } from "./video-gate-policy.mjs";
const require = createRequire(import.meta.url);
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
if (process.env.NODE_ENV === "production")
  throw new Error(
    "F_LAUNCHER_REFUSES_PRODUCTION: use start:production with explicit real mode",
  );
if ((process.env.LEARN_ADAPTER_MODE ?? "fixture") !== "fixture")
  throw new Error("This F-stage launcher only accepts fixture mode");
const commands = {
  "generate-routes": [
    "@tanstack/router-cli/package.json",
    "bin/tsr.cjs",
    "generate",
  ],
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
  "test:markdown-course": [
    "vitest/package.json",
    "vitest.mjs",
    "run",
    "--config",
    "vitest.config.ts",
    "tests/markdown-course.test.ts",
  ],
  "test:online-reader": [
    "vitest/package.json",
    "vitest.mjs",
    "run",
    "--config",
    "vitest.config.ts",
    "tests/online-course-reader.test.ts",
  ],
  "test:online-reader:browser": [null, "scripts/online-course-browser.mjs"],
  "test:online-stages": [
    "vitest/package.json", "vitest.mjs", "run", "--config", "vitest.config.ts",
    "tests/online-stage-policy.test.ts", "tests/course-release.test.ts", "tests/online-course-reader.test.ts",
  ],
  "test:course-release": [
    "vitest/package.json", "vitest.mjs", "run", "--config", "vitest.config.ts",
    "tests/course-release.test.ts",
  ],
  "test:course-release:browser": [null, "scripts/course-release-browser.mjs"],
  "test:course-orders": [
    "vitest/package.json", "vitest.mjs", "run", "--config", "vitest.config.ts",
    "tests/course-orders.test.ts",
  ],
  "test:payment-reconciliation": [
    "vitest/package.json", "vitest.mjs", "run", "--config", "vitest.config.ts",
    "tests/course-payment-reconciliation.test.ts",
  ],
  "test:course-orders:browser": [null, "scripts/course-orders-browser.mjs"],
  "test:course-payments:browser": [null, "scripts/course-orders-browser.mjs", "confirm-payment"],
  "test:payment-reconciliation:browser": [null, "scripts/course-orders-browser.mjs", "reconcile-payment"],
  build: ["vite/package.json", "bin/vite.js", "build"],
  dev: ["vite/package.json", "bin/vite.js"],
  start: [null, ".output/server/index.mjs"],
  "test:reviews": [null, "scripts/reviews-browser.mjs"],
  "test:attempt-transitions": [
    null,
    "scripts/attempts-browser.mjs",
    "--transitions",
  ],
  "test:attempts": [null, "scripts/attempts-browser.mjs"],
  "test:continuation:recovery": [
    null,
    "scripts/continuation-recovery-browser.mjs",
  ],
  "test:continuation": [null, "scripts/continuation-browser.mjs"],
  "test:goals": [null, "scripts/personal-goals-browser.mjs"],
  "test:prerequisites": [null, "scripts/prerequisites-browser.mjs"],
  "test:study": [null, "scripts/study-media-browser.mjs"],
  "test:adp-media": [null, "scripts/adp-study-video-browser.mjs"],
  "test:self": [null, "scripts/self-entitlements-browser.mjs"],
  "test:smoke": [null, "scripts/smoke.mjs"],
};
const name = process.argv[2];
if (!Object.hasOwn(commands, name)) throw new Error("Unknown learn command");
// An allowlist prevents inherited credentials/NODE_OPTIONS from entering children.
const env = Object.fromEntries(
  [
    "PATH",
    "HOME",
    "TMPDIR",
    "SYSTEMROOT",
    "LANG",
    "CI",
    "TERM",
    "LEARN_VERIFICATION_ID",
    "LEARN_OWNER_EXPORT_PROOF_ID",
    "LEARN_RELEASE_RECEIPT",
    "LEARN_FIRST_BATCH_EVIDENCE",
  ]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);
Object.assign(env, {
  LEARN_ADAPTER_MODE: "fixture",
  LEARN_LOCAL_FIXTURE: "1",
  LEARN_ORIGIN: "http://127.0.0.1:3020",
  HOST: "127.0.0.1",
  PORT: "3020",
  NODE_OPTIONS: `--import=${fileURLToPath(new URL("./fixture-guard.mjs", import.meta.url))}`,
});
if (
  [
    "dev",
    "start",
    "test:smoke",
    "test:self",
    "test:goals",
    "test:continuation",
    "test:continuation:recovery",
    "test:attempts",
    "test:attempt-transitions",
    "test:reviews",
    "test:prerequisites",
    "test:study",
    "test:adp-media",
    "test:online-reader:browser",
    "test:course-release:browser",
    "test:course-orders:browser",
    "test:course-payments:browser",
    "test:payment-reconciliation:browser",
  ].includes(name)
) {
  env.NODE_OPTIONS += ` --import=${fileURLToPath(new URL("./fixture-bootstrap.mjs", import.meta.url))}`;
  env.LEARN_FIXTURE_DIRECTORY =
    process.env.LEARN_FIXTURE_DIRECTORY ??
    path.join(app, ".artifacts/development-db");
}
const adpVariants = ["LEARN_ADP_FDE_SAMPLE", "LEARN_ADP_FDE_COURSE"].filter((flag) => process.env[flag] === "1");
if (adpVariants.length) {
  if (adpVariants.length !== 1 || !["dev", "start"].includes(name))
    throw new Error("ADP_FDE_SELECT_ONE_LOCAL_COURSE");
  const flag = adpVariants[0];
  env[flag] = "1";
  env.LEARN_FIXTURE_DIRECTORY = path.join(app,
    flag === "LEARN_ADP_FDE_COURSE" ? ".artifacts/adp-fde-full-db" : ".artifacts/adp-fde-sample-db");
  if (process.env.LEARN_FIXTURE_DIRECTORY)
    throw new Error("ADP_FDE_SAMPLE_USES_ITS_OWN_DATABASE");
  if (name === "dev") commands.dev.push("--host", env.HOST, "--port", env.PORT, "--strictPort");
}
if (process.env.LEARN_TEST_CHECKOUT === "1" && ["dev", "start"].includes(name)) {
  if (adpVariants.length) throw new Error("Test checkout uses the Markdown sample");
  env.LEARN_MARKDOWN_READER = "1";
  env.LEARN_TEST_CHECKOUT = "1";
  env.LEARN_FIXTURE_DIRECTORY = process.env.LEARN_FIXTURE_DIRECTORY ?? path.join(app, ".artifacts/course-orders-db");
  env.NODE_OPTIONS = "--import=tsx " + env.NODE_OPTIONS;
} else if (process.env.LEARN_MARKDOWN_READER === "1" && ["dev", "start"].includes(name)) {
  if (adpVariants.length || process.env.LEARN_FIXTURE_DIRECTORY)
    throw new Error("Markdown reader uses its own local fixture database");
  env.LEARN_MARKDOWN_READER = "1";
  env.LEARN_FIXTURE_DIRECTORY = path.join(app, ".artifacts/markdown-reader-db");
  env.NODE_OPTIONS += " --import=tsx";
}
function run(command) {
  const [pkg, rel, ...args] = command;
  const file = pkg
    ? path.join(path.dirname(require.resolve(pkg)), rel)
    : path.join(app, rel);
  const result = spawnSync(process.execPath, [file, ...args], {
    stdio: "inherit",
    env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const extra = process.argv.slice(3).filter((x) => x !== "--");
if (extra.length) {
  if (
    name !== "test" ||
    extra.some((arg) => arg !== "--without-video" && !/^--(?:reporter=(?:json|default)|outputFile=\/[^\n]+)$/.test(arg))
  )
    throw new Error("Unknown command arguments");
  commands.test.push(...extra.flatMap((arg) => arg === "--without-video"
    ? ["--testNamePattern", withoutVideo]
    : [arg]));
}
if (["check", "build", "test"].includes(name)) run(commands["generate-routes"]);
run(commands[name]);
if (name === "build")
  run([
    "vite/package.json",
    "bin/vite.js",
    "build",
    "--config",
    "scripts/worker.config.mjs",
  ]);
