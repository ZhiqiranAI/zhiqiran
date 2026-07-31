import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { discoverAgentSkillCatalog, executeAgentSkillLaunch } from "./server";

async function createTempBundleDirectory() {
  return fs.mkdtemp(path.join(os.tmpdir(), "zhiqiranxyz-www-skill-"));
}

async function writeSkillBundle(
  baseDirectory: string,
  relativePath: string,
  options: {
    readonly name: string;
    readonly description: string;
    readonly category: string;
    readonly accessLevel: string;
    readonly status: string;
    readonly withOpenAiAgent?: boolean;
  },
) {
  const bundleDirectory = path.join(baseDirectory, relativePath);

  await fs.mkdir(path.join(bundleDirectory, "references"), { recursive: true });
  await fs.writeFile(
    path.join(bundleDirectory, "SKILL.md"),
    `---
name: ${options.name}
description: ${options.description}
category: ${options.category}
accessLevel: ${options.accessLevel}
status: ${options.status}
metadata:
  id: ${options.name}
  inputExample:
    prompt: 请执行一次标准任务
---

Use this skill when the user asks for a structured workflow.
`,
    "utf8",
  );

  await fs.writeFile(
    path.join(bundleDirectory, "references", "guide.md"),
    "# Guide\n\nFollow the workflow strictly.\n",
    "utf8",
  );

  if (options.withOpenAiAgent) {
    await fs.mkdir(path.join(bundleDirectory, "agents"), { recursive: true });
    await fs.writeFile(
      path.join(bundleDirectory, "agents", "openai.yaml"),
      `display_name: ${options.name}
short_description: ${options.description}
default_prompt: 请按技能流程执行。
`,
      "utf8",
    );
  }

  return bundleDirectory;
}

describe("skill server helpers", () => {
  const tempDirectories: string[] = [];

  afterEach(async () => {
    await Promise.all(
      tempDirectories.splice(0).map((directory) =>
        fs.rm(directory, { recursive: true, force: true }),
      ),
    );
  });

  it("discovers compatible skill bundles from configured roots", async () => {
    const packagesDirectory = await createTempBundleDirectory();
    const claudeDirectory = await createTempBundleDirectory();
    tempDirectories.push(packagesDirectory, claudeDirectory);

    await writeSkillBundle(packagesDirectory, "skill-template", {
      name: "skill-template",
      description: "Package-based skill bundle",
      category: "planning",
      accessLevel: "authenticated",
      status: "preview",
      withOpenAiAgent: true,
    });
    await writeSkillBundle(claudeDirectory, "lesson-planner", {
      name: "lesson-planner",
      description: "Claude-style skill bundle",
      category: "writing",
      accessLevel: "public",
      status: "ready",
    });

    const catalog = await discoverAgentSkillCatalog({
      searchRoots: [packagesDirectory, claudeDirectory],
    });

    expect(catalog).toHaveLength(2);
    expect(catalog.map((item) => item.id)).toEqual([
      "lesson-planner",
      "skill-template",
    ]);
    expect(catalog[0]?.sourceFormat).toBe("agent-skill");
    expect(catalog[0]?.compatibility).toEqual(["claude-code", "codex"]);
  });

  it("executes a discovered bundle through prompt preview mode", async () => {
    const packagesDirectory = await createTempBundleDirectory();
    tempDirectories.push(packagesDirectory);

    await writeSkillBundle(packagesDirectory, "skill-template", {
      name: "skill-template",
      description: "Package-based skill bundle",
      category: "planning",
      accessLevel: "authenticated",
      status: "preview",
      withOpenAiAgent: true,
    });

    const result = await executeAgentSkillLaunch({
      skillId: "skill-template",
      input: {
        prompt: "请生成接入检查清单",
        target: "新接入的 Skill",
      },
      searchRoots: [packagesDirectory],
    });

    expect(result.skillName).toBe("skill-template");
    expect(result.result.manifest.sourceFormat).toBe("agent-skill");
    expect(result.result.content).toMatch(/Prompt 预览/);
    expect(result.result.content).toMatch(/请生成接入检查清单/);
  });
});
