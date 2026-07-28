import { describe, expect, it } from "vitest";

import { useAppStore } from "./app-store";

describe("useAppStore", () => {
  it("updates sidebar and selected skill state", () => {
    useAppStore.setState({
      sidebarOpen: true,
      selectedSkillId: null,
    });

    useAppStore.getState().toggleSidebar();
    useAppStore.getState().selectSkill("skill-writing-mentor");

    expect(useAppStore.getState().sidebarOpen).toBe(false);
    expect(useAppStore.getState().selectedSkillId).toBe("skill-writing-mentor");
  });
});
