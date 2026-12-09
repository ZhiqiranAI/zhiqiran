import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getRootTaskTargets as getZhiqiranaiRootTaskTargets,
} from "../zhiqiranai/scripts/app-script-targets.mjs";
import {
  getRootTaskTargets as getZhiqirancomRootTaskTargets,
} from "../zhiqirancom/scripts/app-script-targets.mjs";

export const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));

function target(name, relativePath) {
  return {
    name,
    cwd: path.join(workspaceRoot, relativePath),
  };
}

export const rootTaskTargets = [
  target("cuotiben", "cuotiben"),
  target("zhiqiran-shared", "zhiqiran-shared"),
  target("zhiqiran-components", "zhiqiran-components"),
  target("ideatone", "ideatone"),
  target("zhiqiranxyz", "zhiqiranxyz"),
  ...getZhiqiranaiRootTaskTargets().map((entry) => ({
    name: `zhiqiranai/${entry.key}`,
    cwd: entry.cwd,
  })),
  ...getZhiqirancomRootTaskTargets().map((entry) => ({
    name: `zhiqirancom/${entry.key}`,
    cwd: entry.cwd,
  })),
  target("zhiqiran-mvp/ai-adapters", "zhiqiran-mvp/packages/ai-adapters"),
  target("zhiqiran-mvp/protocol", "zhiqiran-mvp/packages/protocol"),
  target("zhiqiran-mvp/geogebra-skill", "zhiqiran-mvp/packages/geogebra-skill"),
  target("zhiqiran-mvp/renderer-core", "zhiqiran-mvp/packages/renderer-core"),
  target("zhiqiran-mvp/agent-core", "zhiqiran-mvp/packages/agent-core"),
  target("zhiqiran-mvp/subject-config", "zhiqiran-mvp/packages/subject-config"),
  target("zhiqiran-mvp/web", "zhiqiran-mvp/apps/web"),
];
