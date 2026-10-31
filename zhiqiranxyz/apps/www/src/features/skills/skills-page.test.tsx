import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { toolLinkOrigin } from "@/core/skill/tool-links";
import { SkillsPage } from "./skills-page";
it("F0901-WWW offers ordinary tool links with unopened status and no execution control", () => {
  for (const value of [
    "javascript:alert(1)",
    "https://user:secret@tool.invalid",
    "http://remote.invalid",
    "https://tool.invalid/path",
  ])
    expect(() => toolLinkOrigin(value)).toThrow();
  render(<SkillsPage />);
  expect(
    screen.getByRole("link", { name: "进入提示词工作坊" }).getAttribute("href"),
  ).toMatch(/\/prompt-optimizer$/);
  expect(
    screen
      .getByRole("link", { name: "进入资料问答实验台" })
      .getAttribute("href"),
  ).toMatch(/\/document-qa$/);
  expect(
    screen.queryByRole("button", { name: /启动/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/主站只提供导航/)).toBeInTheDocument();
});
