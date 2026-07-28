import path from "node:path";
import { fileURLToPath } from "node:url";

export const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));

function target(name, relativePath) {
  return {
    name,
    cwd: path.join(workspaceRoot, relativePath),
  };
}

export const rootTaskTargets = [
  target("zhiqiran-shared", "zhiqiran-shared"),
  target("zhiqiran-components", "zhiqiran-components"),
  target("zhiqiranai", "zhiqiranai"),
  target("zhiqirancom", "zhiqirancom"),
  target("ideatone", "ideatone"),
  target("zhiqiranxyz", "zhiqiranxyz"),
  target("zhiqiran-mvp/ai-adapters", "zhiqiran-mvp/packages/ai-adapters"),
  target("zhiqiran-mvp/protocol", "zhiqiran-mvp/packages/protocol"),
  target("zhiqiran-mvp/geogebra-skill", "zhiqiran-mvp/packages/geogebra-skill"),
  target("zhiqiran-mvp/renderer-core", "zhiqiran-mvp/packages/renderer-core"),
  target("zhiqiran-mvp/agent-core", "zhiqiran-mvp/packages/agent-core"),
  target("zhiqiran-mvp/subject-config", "zhiqiran-mvp/packages/subject-config"),
  target("zhiqiran-mvp/web", "zhiqiran-mvp/apps/web"),
];
