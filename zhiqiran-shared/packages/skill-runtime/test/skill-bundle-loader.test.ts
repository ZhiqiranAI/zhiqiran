import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { createAgentSkillDefinition, readAgentSkillBundle } from "../bundle-loader";
import { createSkillRuntime } from "../runtime";

async function createTempSkillBundle() {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), "zhiqiran-skill-bundle-"),
  );

  await fs.mkdir(path.join(directory, "agents"), { recursive: true });
  await fs.mkdir(path.join(directory, "references"), { recursive: true });

  await fs.writeFile(
    path.join(directory, "SKILL.md"),
    `---
name: writing-review
description: Review writing drafts and return structured revision advice.
category: writing
accessLevel: authenticated
status: ready
highlights:
  - SKILL.md
  - Claude/Codex
metadata:
  inputExample:
    prompt: 请审阅这段作文
    draft: 这是待审阅内容
---

Use this skill when the user asks for writing review.

1. Read the input carefully.
2. Return concise revision guidance.
`,
    "utf8",
  );

  await fs.writeFile(
    path.join(directory, "agents", "openai.yaml"),
    `display_name: Writing Review
short_description: Review drafts with a reusable skill workflow.
default_prompt: 请按技能工作流审阅这段草稿。
`,
    "utf8",
  );

  await fs.writeFile(
    path.join(directory, "references", "style-guide.md"),
    "# Style Guide\n\nPrefer concise and structured advice.\n",
    "utf8",
  );

  return directory;
}

describe("skill bundle loader", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reads SKILL.md bundles and extracts compatibility metadata", async () => {
    const directory = await createTempSkillBundle();

    try {
      const bundle = await readAgentSkillBundle(directory);

      expect(bundle.name).toBe("writing-review");
      expect(bundle.compatibility).toEqual(["claude-code", "codex"]);
      expect(bundle.openaiMetadata?.display_name).toBe("Writing Review");
      expect(bundle.manifest.category).toBe("writing");
      expect(bundle.references[0]?.name).toBe("style-guide.md");
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  });

  it("creates a runtime-executable definition from a SKILL.md bundle", async () => {
    const directory = await createTempSkillBundle();

    try {
      const bundle = await readAgentSkillBundle(directory);
      const runtime = createSkillRuntime({
        fetchImpl: vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: "Structured review result",
                },
              ],
              stop_reason: "end_turn",
              usage: {
                input_tokens: 16,
                output_tokens: 10,
              },
            }),
            {
              status: 200,
              headers: {
                "content-type": "application/json",
              },
            },
          ),
        ) as unknown as typeof fetch,
      });

      runtime.register(
        createAgentSkillDefinition({
          bundle,
          resolveModelConfig: () => ({
            provider: "claude",
            providerName: "anthropic",
            apiKey: "anthropic-key",
            baseUrl: "https://api.anthropic.com/v1",
            model: "claude-sonnet-4",
          }),
        }),
      );

      const result = await runtime.execute(bundle.name, {
        draft: "这是一段需要优化的作文。",
      });

      expect(result.skillName).toBe("writing-review");
      expect((result.result as { text: string }).text).toBe(
        "Structured review result",
      );
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  });
});
