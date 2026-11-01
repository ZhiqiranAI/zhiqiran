import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
const pipeline = JSON.parse(readFileSync("deploy/pipeline.json")),
  units = JSON.parse(readFileSync("deploy/units.json")),
  docker = readFileSync("deploy/Dockerfile", "utf8");
if (
  pipeline.enabled ||
  units.deploymentEnabled ||
  pipeline.automaticDDL ||
  pipeline.automaticCloudCreation ||
  pipeline.automaticPublication ||
  pipeline.imageBuilt ||
  pipeline.imageDigest !== "NOT_RUN_I"
)
  throw Error("F_DEPLOYMENT_MUST_REMAIN_DISABLED");
if (
  pipeline.units.join() !== "tool-web,tool-worker" ||
  !pipeline.installBoundary.includes("--ignore-workspace --frozen-lockfile") ||
  !docker.includes("scripts/worker.config.mjs") ||
  !docker.includes("USER node") ||
  !docker.includes("scripts/production.mjs") ||
  /fixture|seed|initialization/i.test(docker.replace(/^#.*$/gm, ""))
)
  throw Error("INVALID_TOOL_DELIVERY_CONFIGURATION");
for (const unit of units.units) {
  if (
    !["tool-web", "tool-worker"].includes(unit.id) ||
    !readFileSync(unit.artifact) ||
    !unit.productionCommand.includes("production")
  )
    throw Error("MISSING_RUNTIME_ARTIFACT");
}
const receipt = {
  result: "PASS_STATIC_CONFIGURATION_ONLY",
  verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
  units: pipeline.units,
  enabled: false,
  imageBuilt: false,
  cloudCalls: 0,
  automaticDDL: false,
  baseImage: "tag only; digest/build verification NOT_RUN_I",
  cleanInstall: "NOT_RUN",
  gate: "NOT_RUN",
};
mkdirSync(".artifacts", { recursive: true });
writeFileSync(
  ".artifacts/deployment-check.json",
  JSON.stringify(receipt, null, 2) + "\n",
);
console.log(JSON.stringify(receipt));
