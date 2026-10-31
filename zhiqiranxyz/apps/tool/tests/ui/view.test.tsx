import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { it, expect, afterEach, vi } from "vitest";
import { ToolView, type PageData } from "../../src/tool-view";
import { definitions } from "@zhiqiranxyz/tool-contracts";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const data: PageData = {
  user: { id: "u1", name: "当前用户" },
  tool: definitions[0],
  section: "runs",
  items: [
    {
      id: "r",
      kind: "run",
      toolId: "prompt-optimizer",
      ownerId: "u1",
      revision: 1,
      deleted: false,
      label: "<script>private sample</script>",
      sample: true,
    },
  ],
  csrfToken: "0".repeat(64),
  fixture: true,
};
it("F0901-UI unimplemented execution is explicit, native links stay nested, resource text cannot become HTML", () => {
  render(<ToolView data={data} />);
  expect(screen.getByText(/尚未开放真实工具执行/)).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "运行记录" }).getAttribute("href"),
  ).toBe("/prompt-optimizer/runs");
  expect(document.querySelector("script")).toBeNull();
  expect(
    screen.queryByRole("button", { name: /优化|运行/ }),
  ).not.toBeInTheDocument();
});
it("F0901-UI pagehide and cross-window logout retire old private data; untrusted origins cannot inject a role or read", () => {
  render(<ToolView data={data} />);
  fireEvent(
    window,
    new MessageEvent("message", {
      origin: "https://evil.invalid",
      data: { type: "tool:logout", role: "admin" },
    }),
  );
  expect(
    screen.getByText("<script>private sample</script>"),
  ).toBeInTheDocument();
  fireEvent(window, new Event("pagehide"));
  expect(
    screen.queryByText("<script>private sample</script>"),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "请重新确认访问权限" }),
  ).toBeInTheDocument();
});
