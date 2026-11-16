import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
const pipeline = JSON.parse(readFileSync("deploy/pipeline.json")),
  units = JSON.parse(readFileSync("deploy/units.json")),
  docker = readFileSync("deploy/Dockerfile", "utf8"),
  ignore = readFileSync("deploy/Dockerfile.dockerignore", "utf8").split("\n");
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
  !docker.includes("ARG TOOL_NODE_BASE") ||
  docker.match(/^FROM \$\{TOOL_NODE_BASE\}/gm)?.length !== 2 ||
  !["**/.env*", "**/.certs", "**/*.key", "**/node_modules", "**/.artifacts"].every((file) => ignore.includes(file)) ||
  /fixture|seed|initialization/i.test(docker.replace(/^#.*$/gm, ""))
)
  throw Error("INVALID_TOOL_DELIVERY_CONFIGURATION");
if (units.units.map((unit) => unit.id).join() !== "tool-web,tool-worker")
  throw Error("MISSING_TOOL_DELIVERY_UNIT");
for (const unit of units.units) {
  const entry = unit.productionCommand.split(" ")[1];
  const target = docker.split("FROM runtime AS " + unit.id + "\n")[1]?.split("\nFROM ")[0];
  if (
    unit.buildTarget !== unit.id || !target ||
    !readFileSync(unit.artifact).length ||
    !target.includes(`CMD ["node","${entry}"]`) ||
    (unit.id === "tool-worker" && /EXPOSE|\.output\/server/.test(target))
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
  baseImage: "reviewed TOOL_NODE_BASE digest and image build NOT_RUN_I",
  cleanInstall: "NOT_RUN",
  gate: "NOT_RUN",
};
mkdirSync(".artifacts", { recursive: true });
writeFileSync(
  ".artifacts/deployment-check.json",
  JSON.stringify(receipt, null, 2) + "\n",
);
console.log(JSON.stringify(receipt));
