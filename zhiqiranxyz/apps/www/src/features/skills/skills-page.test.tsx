import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { useAppStore } from "@/core/state/app-store";

import { SkillsPage } from "./skills-page";

describe("SkillsPage", () => {
  it("filters skills and shows selected skill details", async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      selectedSkillId: null,
      skillFilter: "all",
      latestLaunchResult: { status: "idle" },
    });

    render(<SkillsPage />);

    await user.click(screen.getByRole("tab", { name: "写作" }));
    await user.click(screen.getByRole("button", { name: /写作精炼/i }));

    expect(screen.getByRole("heading", { level: 2, name: "写作精炼" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /启动 Skill/i })).toBeInTheDocument();
  });
});
