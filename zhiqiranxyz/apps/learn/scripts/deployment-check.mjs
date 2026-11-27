import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
export const app = fileURLToPath(new URL("../", import.meta.url));
export function validateDeployment(root = app) {
  const get = (file) => readFileSync(path.join(root, file), "utf8");
  const flow = JSON.parse(get("deploy/flow-contract.json"));
  if (
    flow.version !== 2 ||
    flow.enabled !== false ||
    flow.mode !== "real" ||
    flow.unit !== "learn-web" ||
    flow.autoDDL !== false ||
    flow.buildMode !== "fixture" ||
    flow.source.branch !== "main"
  )
    throw new Error("UNSAFE_FLOW_CONTRACT");
  const expected = [
    "scope",
    "verify-f",
    "admission-i",
    "build-image",
    "record-digest",
    "fence-candidate",
    "deploy-isolated",
    "verify-i",
  ];
  if (
    JSON.stringify(flow.steps.map((step) => step.id)) !==
      JSON.stringify(expected) ||
    flow.steps.some((step) => !step.command)
  )
    throw new Error("MISSING_FLOW_STEPS");
  if (
    flow.steps[1].command !==
      "LEARN_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08" ||
    !flow.steps[2].command.includes("--admission") ||
    !flow.steps[7].command.includes("--task L2-I01")
  )
    throw new Error("MISSING_FLOW_ADMISSION");
  if (
    flow.imageTag !== "${GIT_SHA}-${FLOW_RUN_ID}" ||
    flow.promoteBy !== "digest" ||
    !flow.runtimeEnvironment.includes("LEARN_ADAPTER_MODE=real") ||
    flow.runtimeEnvironment.some((x) => /fixture|DIRECT_DATABASE_URL/.test(x))
  )
    throw new Error("UNSAFE_FLOW_RUNTIME");
  if (
    flow.policy?.units !== "deploy/units.json" ||
    !flow.policy?.unconfigured?.length ||
    flow.steps[0].command !==
      "node scripts/delivery-cli.mjs scope <target-baselines-and-push.json> <git-root>" ||
    flow.steps[5].command !==
      "node scripts/delivery-cli.mjs validate <frozen-candidate-and-current-target.json> <evidence-root>"
  )
    throw new Error("MISSING_DELIVERY_POLICY");
  const docker = get("deploy/Dockerfile");
  const ignore = get("deploy/Dockerfile.dockerignore");
  for (const marker of [
    "ARG NODE_BASE",
    "FROM ${NODE_BASE}",
    "--frozen-lockfile",
    "scripts/run.mjs build",
    "USER node",
    "scripts/production.mjs",
    "COPY --from=builder",
  ])
    if (!docker.includes(marker))
      throw new Error("MISSING_DOCKER_BOUNDARY:" + marker);
  if (
    /(?:ARG|ENV).*?(?:DATABASE_URL|SECRET|ACCESS_KEY|SECURITY_TOKEN|DIRECT_DATABASE_URL)/i.test(
      docker,
    ) ||
    /db:apply|psql|fixture-bootstrap|fixture-seed|COPY\s+.*\.env|\blatest\b/.test(
      docker,
    )
  )
    throw new Error("UNSAFE_DOCKER");
  for (const marker of [
    "**/.env*",
    "**/node_modules",
    "**/.artifacts",
    "**/.output",
    "**/*.pem",
    ".git",
    "**/docs",
    "**/课程内容",
    "**/content/private",
  ])
    if (!ignore.split("\n").includes(marker))
      throw new Error("UNSAFE_BUILD_CONTEXT:" + marker);
  for (const step of flow.steps)
    if (
      /db:apply|psql|terraform|--if-present|passWithNoTests/.test(step.command)
    )
      throw new Error("UNSAFE_FLOW_STEP");
  const unitConfig = JSON.parse(get("deploy/units.json"));
  if (
    unitConfig.version !== 1 ||
    JSON.stringify(Object.keys(unitConfig.units).sort()) !==
      JSON.stringify([
        "learn-converter",
        "learn-web",
        "learn-worker",
        "tool-web",
        "tool-worker",
        "www",
      ])
  )
    throw new Error("INCOMPLETE_UNIT_REGISTRY");
  const tool = JSON.parse(get("../tool/deploy/units.json"));
  for (const name of ["tool-web", "tool-worker"]) {
    const fleet = unitConfig.units[name];
    const unit = tool.units.find((item) => item.id === name);
    const command = flow.steps[3].toolCommands?.[name];
    if (
      tool.deploymentEnabled !== false || fleet.implemented !== true ||
      fleet.buildContext !== "zhiqiranxyz" || fleet.buildTarget !== name ||
      fleet.dockerfile !== "apps/tool/deploy/Dockerfile" ||
      unit?.buildTarget !== name || unit.automaticDDL !== false ||
      unit.productionCommand !== "node " + fleet.entrypoints[0] ||
      !existsSync(path.join(root, "../tool", fleet.entrypoints[0])) ||
      !command?.includes("--target " + name + " -f zhiqiranxyz/" + fleet.dockerfile) ||
      !command?.includes("TOOL_NODE_BASE=<reviewed-node24.22.1-image-at-digest>") ||
      !command?.includes("--build-context workspace=.") ||
      !command?.endsWith(" zhiqiranxyz")
    ) throw new Error("INVALID_TOOL_UNIT:" + name);
  }
  for (const file of [
    "scripts/production.mjs",
    "scripts/production-policy.mjs",
    "scripts/verify.mjs",
  ])
    if (!existsSync(path.join(root, file)))
      throw new Error("MISSING_DEPLOY_SCRIPT");
  return {
    result: "PASS_STATIC_ONLY",
    flowEnabled: false,
    unit: "learn-web",
    unitRegistry: Object.keys(unitConfig.units),
    deliveryPolicy: "LOCAL_ONLY",
    imageBuilt: false,
    cloudCalls: 0,
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(JSON.stringify(validateDeployment()));
