import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Workspace } from "../src/workspace";
const { invalidate } = vi.hoisted(() => ({
  invalidate: vi.fn(async () => {}),
}));
vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ invalidate }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("shows unopened entries without inventing course or teacher permissions", () => {
  render(
    <Workspace
      data={{
        user: { userId: "u", displayName: "学习者" },
        csrfToken: "csrf",
        entries: [{ title: "课程学习", state: "尚未开放" }],
      }}
    />,
  );
  expect(screen.getByRole("heading", { name: "你好，学习者" })).toBeTruthy();
  expect(screen.getByText("尚未开放")).toBeTruthy();
  expect(screen.getByRole("button", { name: "退出登录" })).toBeTruthy();
  expect(document.querySelector("form")?.action).toContain("/api/auth/logout");
});
it("revalidates the server loader after a logout relay signal", async () => {
  render(
    <Workspace
      data={{
        user: { userId: "u", displayName: "学习者" },
        csrfToken: "csrf",
        entries: [],
      }}
    />,
  );
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "zhiqiranxyz.auth.frontchannel-logout",
      newValue: "revoked",
    }),
  );
  await waitFor(() => expect(invalidate).toHaveBeenCalled());
});
