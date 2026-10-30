// Offline planner. No network, credential loading, build/push/deploy or DDL path.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { analyzeScope, localGit } from "./delivery-scope.mjs";
import { validateCandidate, readLocalEvidence } from "./delivery-policy.mjs";
export function main(args) {
  const [command, input, root, ...extra] = args;
  if (
    extra.length ||
    !input ||
    !root ||
    !["scope", "validate"].includes(command)
  )
    throw new Error(
      "USAGE: delivery-cli.mjs scope|validate input.json repository-or-evidence-root",
    );
  const data = JSON.parse(readFileSync(input, "utf8"));
  if (command === "scope")
    return analyzeScope(data, localGit(path.resolve(root)));
  return validateCandidate(data.manifest, {
    ...data.context,
    readEvidence: (file) => readLocalEvidence(root, file),
    isAncestor: (a, b) => localGit(root).isAncestor(a, b),
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (e) {
    console.error(
      JSON.stringify({
        result: "FAIL_CLOSED",
        code: e.message,
        externalActions: false,
      }),
    );
    process.exitCode = 1;
  }
}
