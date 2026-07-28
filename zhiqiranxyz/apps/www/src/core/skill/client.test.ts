import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDemoIdentity } from "@/core/auth/demo-session";

import { SkillClient } from "./client";

describe("SkillClient", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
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

  it("launches public skills and emits completion events", async () => {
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
        identity: createDemoIdentity("guest"),
      },
    );

    await vi.runAllTimersAsync();
    const result = await launchPromise;

    expect(result.status).toBe("success");
    expect(result.data?.result.manifest.skillName).toBe("writing-mentor");
    expect(completed).toHaveBeenCalledTimes(1);
  });
});
