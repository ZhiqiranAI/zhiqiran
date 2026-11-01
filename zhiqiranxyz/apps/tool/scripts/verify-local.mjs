// Compatibility alias: full registered F09 package, never an unbound PASS shim.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
if (process.argv.length !== 2)
  throw Error("UNKNOWN_LOCAL_VERIFICATION_ARGUMENT");
const r = spawnSync(
  process.execPath,
  [
    fileURLToPath(new URL("./verify.mjs", import.meta.url)),
    "F",
    "--task",
    "L2-F09",
  ],
  { env: process.env, stdio: "inherit" },
);
process.exit(r.status ?? 1);
