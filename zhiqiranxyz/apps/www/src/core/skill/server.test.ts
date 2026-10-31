import { expect, it, vi } from "vitest";
import {
  discoverAgentSkillCatalog,
  executeAgentSkillLaunch,
  retiredSkillLaunchResponse,
} from "./server";
it("F0901-WWW never scans arbitrary skill directories or exposes a dynamic execution catalog", async () => {
  expect(
    await discoverAgentSkillCatalog({
      searchRoots: ["/must-not-read-production-directory"],
    }),
  ).toEqual([]);
});
it("F0901-WWW retired helper and HTTP response cannot proxy a model, even with arbitrary input", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  try {
    await expect(
      executeAgentSkillLaunch({
        skillId: "any",
        input: { secret: "not-forwarded" },
      }),
    ).rejects.toThrow("SKILL_EXECUTION_RETIRED");
    const response = retiredSkillLaunchResponse();
    expect(response.status).toBe(410);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("not-forwarded");
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
