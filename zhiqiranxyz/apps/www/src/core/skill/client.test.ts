import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDemoIdentity } from "@/core/auth/demo-session";
import { useAppStore } from "@/core/state/app-store";

import { SkillClient } from "./client";
import { fallbackSkillCatalog } from "./catalog";

describe("SkillClient", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useAppStore.setState({
      availableSkills: fallbackSkillCatalog,
      selectedSkillId: fallbackSkillCatalog[0]?.id ?? null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("rejects restricted skills for guest users", async () => {
    const client = new SkillClient();

    const result = await client.launch(
      {
        skillId: "skill-ops-console",
        skillName: "ops-console",
        input: {},
        accessLevel: "admin",
      },
      {
        identity: createDemoIdentity("guest"),
      },
    );

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/无权访问/);
  });

  it("launches public skills for authenticated users and emits completion events", async () => {
    const client = new SkillClient();
    const completed = vi.fn();
    client.on("completed", completed);

    const launchPromise = client.launch(
      {
        skillId: "skill-writing-mentor",
        skillName: "writing-mentor",
        input: {},
        accessLevel: "public",
      },
      {
        identity: createDemoIdentity("teacher"),
      },
    );

    await vi.runAllTimersAsync();
    const result = await launchPromise;

    expect(result.status).toBe("success");
    expect(result.data?.result.manifest.skillName).toBe("writing-mentor");
    expect(completed).toHaveBeenCalledTimes(1);
  });

  it("launches agent-skill bundles through the local compatibility route", async () => {
    const client = new SkillClient();

    useAppStore.setState({
      availableSkills: [
        ...fallbackSkillCatalog,
        {
          id: "skill-template",
          skillName: "skill-template",
          title: "第三方 Skill 模板",
          summary: "兼容 Claude Code 和 Codex 的目录式 Skill。",
          category: "planning",
          accessLevel: "authenticated",
          status: "preview",
          highlights: ["SKILL.md"],
          sourceFormat: "agent-skill",
          compatibility: ["claude-code", "codex"],
        },
      ],
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          requestId: "agent-skill-request",
          skillName: "skill-template",
          attempts: 1,
          durationMs: 12,
          result: {
            manifest: {
              id: "skill-template",
              skillName: "skill-template",
              title: "第三方 Skill 模板",
              summary: "兼容 Claude Code 和 Codex 的目录式 Skill。",
              category: "planning",
              accessLevel: "authenticated",
              status: "preview",
              highlights: ["SKILL.md"],
              sourceFormat: "agent-skill",
              compatibility: ["claude-code", "codex"],
            },
            content: "Prompt 预览",
            metadata: {
              source: "www-agent-skill-route",
            },
          },
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await client.launch(
      {
        skillId: "skill-template",
        skillName: "skill-template",
        input: {
          prompt: "请执行检查",
        },
        accessLevel: "authenticated",
      },
      {
        identity: createDemoIdentity("teacher"),
      },
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/skills/launch",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      }),
    );
    expect(result.status).toBe("success");
    expect(result.data?.result.manifest.sourceFormat).toBe("agent-skill");
  });
});
