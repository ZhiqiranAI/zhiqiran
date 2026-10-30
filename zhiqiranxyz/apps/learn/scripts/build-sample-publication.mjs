import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
if (
  process.env.NODE_ENV === "production" ||
  (process.env.LEARN_ADAPTER_MODE ?? "fixture") !== "fixture"
)
  throw Error("EDITION_FIXTURE_ONLY");
if (process.argv[2] !== "--child") {
  const env = Object.fromEntries(
    ["PATH", "HOME", "TMPDIR", "LANG", "SYSTEMROOT"]
      .filter((k) => process.env[k])
      .map((k) => [k, process.env[k]]),
  );
  Object.assign(env, {
    LEARN_ADAPTER_MODE: "fixture",
    LEARN_LOCAL_FIXTURE: "1",
    NODE_OPTIONS:
      "--import=" +
      fileURLToPath(new URL("./fixture-guard.mjs", import.meta.url)),
  });
  const r = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.url), "--child"],
    { env, stdio: "inherit" },
  );
  if (r.error) throw r.error;
  process.exit(r.status ?? 1);
}
const { buildSamplePublication } =
  await import("../.output/package-worker/publication.mjs");
const result = await buildSamplePublication();
console.log(
  JSON.stringify({
    result: "PASS_LOCAL_TEACHING_PUBLICATION",
    files: result.files.length,
    recipeDigest: result.recipeDigest,
    rights: result.rights,
    externalServiceCalls: 0,
  }),
);
