import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  createAgentSkillDefinition,
  createSkillRuntime,
  readAgentSkillBundle,
  type AgentSkillBundle,
} from "@zhiqiran/skill-runtime";
import type { SkillExecutionResult } from "@zhiqiran/skill-runtime/types";
import type { SkillAccessLevel } from "@/core/auth/permissions";

import type {
  SkillCategory,
  SkillLaunchPayload,
  SkillManifest,
} from "./types";

function getDefaultSearchRoots() {
  if (!import.meta.url.startsWith("file:")) {
    return [] as const;
  }

  const monorepoRoot = fileURLToPath(new URL("../../../../..", import.meta.url));
  const workspaceRoot = fileURLToPath(new URL("../../../../../..", import.meta.url));

  return [
    path.join(monorepoRoot, "packages"),
    path.join(monorepoRoot, ".claude", "skills"),
    path.join(monorepoRoot, ".codex", "skills"),
    path.join(workspaceRoot, ".claude", "skills"),
    path.join(workspaceRoot, ".codex", "skills"),
  ] as const;
}

async function readDirectoryEntries(directoryPath: string) {
  try {
    return await fs.readdir(directoryPath, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

async function listBundleDirectories(searchRoot: string) {
  const entries = await readDirectoryEntries(searchRoot);
  const bundleDirectories: string[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const bundlePath = path.join(searchRoot, entry.name);

    try {
      await fs.access(path.join(bundlePath, "SKILL.md"));
      bundleDirectories.push(bundlePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    }
  }

  return bundleDirectories;
}

function normalizeCategory(value: string): SkillCategory {
  if (
    value === "writing" ||
    value === "reading" ||
    value === "planning" ||
    value === "operations"
  ) {
    return value;
  }

  return "operations";
}

function normalizeAccessLevel(value: string): SkillAccessLevel {
  if (value === "public" || value === "authenticated" || value === "admin") {
    return value;
  }

  return "authenticated";
}

function normalizeStatus(value: string): SkillManifest["status"] {
  if (value === "ready" || value === "preview" || value === "restricted") {
    return value;
  }

  return "preview";
}

function toSkillManifest(bundle: AgentSkillBundle): SkillManifest {
  return {
    id: bundle.manifest.id,
    skillName: bundle.name,
    title: bundle.manifest.title,
    summary: bundle.manifest.summary,
    category: normalizeCategory(bundle.manifest.category),
    accessLevel: normalizeAccessLevel(bundle.manifest.accessLevel),
    status: normalizeStatus(bundle.manifest.status),
    highlights: bundle.manifest.highlights,
    tags: bundle.manifest.tags,
    sourceFormat: "agent-skill",
    compatibility: bundle.compatibility,
    inputExample: bundle.manifest.inputExample,
  };
}

async function discoverBundles(searchRoots: readonly string[]) {
  const directorySet = new Set<string>();

  for (const searchRoot of searchRoots) {
    const bundleDirectories = await listBundleDirectories(searchRoot);
    for (const bundleDirectory of bundleDirectories) {
      directorySet.add(bundleDirectory);
    }
  }

  const bundles = await Promise.all(
    [...directorySet].map((bundleDirectory) => readAgentSkillBundle(bundleDirectory)),
  );

  return bundles.sort((left, right) => left.manifest.title.localeCompare(right.manifest.title));
}

export async function discoverAgentSkillCatalog(input?: {
  readonly searchRoots?: readonly string[];
}) {
  const bundles = await discoverBundles(input?.searchRoots ?? getDefaultSearchRoots());
  return bundles.map((bundle) => toSkillManifest(bundle));
}

export async function executeAgentSkillLaunch(input: {
  readonly skillId: string;
  readonly input: Record<string, unknown>;
  readonly searchRoots?: readonly string[];
}): Promise<SkillExecutionResult<SkillLaunchPayload>> {
  const bundles = await discoverBundles(input.searchRoots ?? getDefaultSearchRoots());
  const bundle =
    bundles.find(
      (candidate) =>
        candidate.manifest.id === input.skillId || candidate.name === input.skillId,
    ) ?? null;

  if (!bundle) {
    throw new Error(`未找到兼容 Skill "${input.skillId}"。`);
  }

  const manifest = toSkillManifest(bundle);
  const runtime = createSkillRuntime();

  runtime.register(
    createAgentSkillDefinition<SkillLaunchPayload>({
      bundle,
      renderResult: ({ text, promptPreview, mode }) => ({
        manifest,
        content:
          mode === "prompt-preview"
            ? [
                `${manifest.title} 已按 ${bundle.compatibility.join(" / ")} 兼容格式完成装载。`,
                "当前环境未配置模型直连，因此先返回可直接交给模型执行的 Prompt 预览。",
                "",
                promptPreview,
              ].join("\n")
            : text,
        metadata: {
          source: "www-agent-skill-route",
          sourceFormat: manifest.sourceFormat,
          compatibility: manifest.compatibility,
          mode,
          promptPreview,
          bundlePath: bundle.bundlePath,
        },
      }),
    }),
  );

  return runtime.execute(bundle.name, input.input, {
    metadata: {
      skillId: manifest.id,
      source: "www-agent-skill-route",
    },
  });
}
