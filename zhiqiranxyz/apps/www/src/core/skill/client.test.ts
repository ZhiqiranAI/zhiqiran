import { expect, it, vi, afterEach } from "vitest";
import { createDemoIdentity } from "@/core/auth/demo-session";
import { useAppStore } from "@/core/state/app-store";
import { SkillClient } from "./client";
import { fallbackSkillCatalog } from "./catalog";
afterEach(() => vi.unstubAllGlobals());
it("F0901-WWW guest remains denied", async () => {
  useAppStore.setState({ availableSkills: fallbackSkillCatalog });
  const r = await new SkillClient().launch(
    {
      skillId: "skill-ops-console",
      skillName: "ops-console",
      input: {},
      accessLevel: "admin",
    },
    { identity: createDemoIdentity("guest") },
  );
  expect(r.status).toBe("error");
  expect(r.message).toMatch(/无权访问/);
});
it("F0901-WWW authenticated old clients cannot execute network or mock fallback", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  useAppStore.setState({ availableSkills: fallbackSkillCatalog });
  const c = new SkillClient(),
    completed = vi.fn();
  c.on("completed", completed);
  const r = await c.launch(
    {
      skillId: "skill-writing-mentor",
      skillName: "writing-mentor",
      input: {},
      accessLevel: "public",
    },
    { identity: createDemoIdentity("teacher") },
  );
  expect(r.status).toBe("error");
  expect(r.message).toMatch(/迁移/);
  expect(fetch).not.toHaveBeenCalled();
  expect(completed).not.toHaveBeenCalled();
});
it("F0901-WWW agent-skill identifiers never revive the compatibility route", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  useAppStore.setState({
    availableSkills: [
      {
        ...fallbackSkillCatalog[0],
        id: "skill-template",
        sourceFormat: "agent-skill",
      },
    ],
  });
  const r = await new SkillClient().launch(
    {
      skillId: "skill-template",
      skillName: "template",
      input: {},
      accessLevel: "public",
    },
    { identity: createDemoIdentity("teacher") },
  );
  expect(r.status).toBe("error");
  expect(fetch).not.toHaveBeenCalled();
});
