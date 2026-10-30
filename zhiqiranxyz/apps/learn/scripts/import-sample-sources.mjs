// Local-only explicit source import. No .env, SDK, real DB or publication path.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
if (
  process.env.NODE_ENV === "production" ||
  (process.env.LEARN_ADAPTER_MODE ?? "fixture") !== "fixture"
)
  throw new Error("SOURCE_IMPORT_FIXTURE_ONLY");
const child = process.argv[2] === "--child",
  args = process.argv.slice(child ? 3 : 2),
  options = {};
for (let i = 0; i < args.length; i += 2) {
  if (
    !["--expected-draft", "--expected-sources"].includes(args[i]) ||
    !/^[a-f0-9]{64}$/.test(args[i + 1] ?? "")
  )
    throw new Error("INVALID_SOURCE_IMPORT_ARGUMENT");
  if (options[args[i]]) throw new Error("DUPLICATE_SOURCE_IMPORT_ARGUMENT");
  options[args[i]] = args[i + 1];
}
if (!child) {
  const env = Object.fromEntries(
    ["PATH", "HOME", "TMPDIR", "LANG", "SYSTEMROOT"]
      .filter((k) => process.env[k])
      .map((k) => [k, process.env[k]]),
  );
  Object.assign(env, {
    LEARN_ADAPTER_MODE: "fixture",
    LEARN_LOCAL_FIXTURE: "1",
    LEARN_ORIGIN: "http://127.0.0.1:3020",
    LEARN_FIXTURE_DIRECTORY: path.join(app, ".artifacts/fde-source-workspace"),
    NODE_OPTIONS: `--import=${fileURLToPath(new URL("./fixture-guard.mjs", import.meta.url))} --import=${fileURLToPath(new URL("./fixture-bootstrap.mjs", import.meta.url))}`,
  });
  const r = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.url), "--child", ...args],
    { env, stdio: "inherit" },
  );
  if (r.error) throw r.error;
  process.exit(r.status ?? 1);
}
if (process.env.LEARN_LOCAL_FIXTURE !== "1" || !globalThis.__learnFixtureDriver)
  throw new Error("SOURCE_IMPORT_FIXTURE_ONLY");
const { importSourceBundle, createDatabase } =
  await import("../.output/package-worker/sources.mjs");
const driver = await globalThis.__learnFixtureDriver();
// Explicit synthetic creator provisioning, limited to this dedicated local store.
await driver.transaction((c) =>
  c.query(
    "INSERT INTO learn_course_creators VALUES('fixture-learner','2099-01-01',false) ON CONFLICT DO NOTHING",
  ),
);
const result = await importSourceBundle(
  createDatabase(driver),
  {
    userId: "fixture-learner",
    sessionId: "fixture-source-import",
    displayName: "受控来源导入员",
    expiresAt: "2099-01-01T00:00:00Z",
  },
  options["--expected-draft"] ?? null,
  options["--expected-sources"] ?? null,
);
await mkdir(".artifacts/source-import", { recursive: true });
await writeFile(
  ".artifacts/source-import/cli.json",
  JSON.stringify(
    {
      result: "PASS_FIXTURE_SOURCE_IMPORT",
      ...result,
      realCloudCalls: 0,
      publication: false,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    result: "PASS_FIXTURE_SOURCE_IMPORT",
    ...result,
    realCloudCalls: 0,
    publication: false,
  }),
);
// Fixture bootstrap closes and flushes its private PGlite store before exiting.
process.emit("SIGTERM");
