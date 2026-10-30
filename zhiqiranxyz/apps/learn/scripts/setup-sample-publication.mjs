// Explicit local controlled sample setup; no real DB, cloud SDK or external release.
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
const child = process.argv[2] === "--child";
if (process.argv.length !== (child ? 3 : 2))
  throw new Error("INVALID_EDITION_ARGUMENT");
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
    LEARN_FIXTURE_DIRECTORY: path.join(
      app,
      ".artifacts/fde-publication-workspace",
    ),
    NODE_OPTIONS: `--import=${fileURLToPath(new URL("./fixture-guard.mjs", import.meta.url))} --import=${fileURLToPath(new URL("./fixture-bootstrap.mjs", import.meta.url))}`,
  });
  const r = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.url), "--child"],
    { env, stdio: "inherit" },
  );
  if (r.error) throw r.error;
  process.exit(r.status ?? 1);
}
if (process.env.LEARN_LOCAL_FIXTURE !== "1" || !globalThis.__learnFixtureDriver)
  throw new Error("SOURCE_IMPORT_FIXTURE_ONLY");
const api = await import("../.output/package-worker/publication.mjs");
const { setupEdition } = await import("./sample-edition-fixture.mjs");
const driver = await globalThis.__learnFixtureDriver();
const pg = {
  query: (sql, args) => driver.transaction((c) => c.query(sql, args)),
};
const result = await setupEdition({
  loadEdition: api.readSamplePublication,
  openSessions: false,
  pg,
  db: api.createDatabase(driver),
  api,
  directory: process.env.LEARN_FIXTURE_DIRECTORY,
  evidence: path.resolve(".artifacts/publication-cli"),
  actors: {
    editor: "fixture-learner",
    teacher: "fixture-learner",
    reviewer: "fixture-reviewer",
    publisher: "fixture-publisher",
    learners: ["fixture-other"],
  },
});
const fileLists = result.edition.resources.filter((r) =>
  r.assetId.endsWith("file-list"),
);
await mkdir(".artifacts/publication-cli/file-lists", { recursive: true });
for (const r of fileLists)
  await writeFile(
    path.join(".artifacts/publication-cli/file-lists", r.fileName),
    r.bytes,
  );
console.log(
  JSON.stringify({
    result: "PASS_FIXTURE_TEACHING_PUBLICATION_SETUP",
    scope: result.receipt.scope,
    rights: result.receipt.rights,
    resources: result.receipt.resources.length,
    independentNativeReviews: result.receipt.reviews.length,
    initialSessions: "CLOSED",
    fileLists: fileLists.length,
    realCloudCalls: 0,
  }),
);
process.emit("SIGTERM");
