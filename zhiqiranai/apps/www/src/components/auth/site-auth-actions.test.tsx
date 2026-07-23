import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SiteAuthActions } from "@/components/auth/site-auth-actions";

vi.mock("@/lib/auth", () => ({
  createLoginHref: () => "/api/auth/login?returnTo=https%3A%2F%2Fshu.zhiqiran.ai",
  createLogoutHref: () => "/api/auth/logout?returnTo=https%3A%2F%2Fwww.zhiqiran.ai",
  fetchSiteAuthSession: () =>
    Promise.resolve({
      authenticated: false,
      userId: null,
      username: null,
    }),
  getSiteTargets: () => ({
    homeUrl: "https://www.zhiqiran.ai",
    shuAppUrl: "https://shu.zhiqiran.ai",
    wenAppUrl: "https://wen.zhiqiran.ai",
  }),
}));

afterEach(() => {
  cleanup();
});

describe("SiteAuthActions", () => {
  it("shows a coming soon toast when the header login is clicked", async () => {
    render(<SiteAuthActions />);

    fireEvent.click(await screen.findByRole("link", { name: "统一登录" }));

    expect(screen.getByRole("status")).toHaveTextContent("即将上线");
  });

  it("shows a coming soon toast when the hero login is clicked", async () => {
    render(<SiteAuthActions variant="hero" />);

    fireEvent.click(await screen.findByRole("link", { name: "统一登录后体验" }));

    expect(screen.getByRole("status")).toHaveTextContent("即将上线");
  });
});
