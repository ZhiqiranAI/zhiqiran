import { createZhiqiranxyzBlueprint } from "@zhiqiranxyz/core";

export function createSandboxSummary() {
  const blueprint = createZhiqiranxyzBlueprint("zhiqiranxyz");

  return `${blueprint.name}: ${blueprint.packageDirs.join(", ")} -> ${blueprint.appDirs.join(", ")}`;
}
