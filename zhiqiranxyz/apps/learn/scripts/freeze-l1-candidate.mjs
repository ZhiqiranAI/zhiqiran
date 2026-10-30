import { fileURLToPath } from "node:url";
import { verifyFrozen } from "./l1-closure.mjs";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3)
      throw Error("USAGE: freeze-l1-candidate.mjs runner-directory");
    console.log(JSON.stringify(verifyFrozen(process.argv[2])));
  } catch (e) {
    console.error(
      JSON.stringify({
        result: "FAIL_CLOSED",
        code: e.message,
        gate: "NOT_RUN",
      }),
    );
    process.exitCode = 1;
  }
}
