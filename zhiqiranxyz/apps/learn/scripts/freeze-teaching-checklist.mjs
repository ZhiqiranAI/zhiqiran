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
const { freezeTeachingAcceptance } =
  await import("../.output/package-worker/teaching.mjs");
const result = await freezeTeachingAcceptance();
const { mkdir, writeFile } = await import("node:fs/promises");
await mkdir(".artifacts/publication-teaching", { recursive: true });
await writeFile(
  ".artifacts/publication-teaching/p-freeze.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    result: "FROZEN_TEACHING_DEFINITION_ONLY",
    files: result.files.length,
    planDigest: result.planDigest,
    execution: result.execution,
    externalServiceCalls: 0,
  }),
);
