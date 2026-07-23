import { describe, expect, it } from "vitest";

import { createLoginHref, createLogoutHref } from "@/lib/auth";

describe("auth link helpers", () => {
  it("builds relative login and logout urls without browser globals", () => {
    expect(createLoginHref()).toBe("/api/auth/login");
    expect(createLoginHref("https://shu.zhiqiran.ai")).toBe(
      "/api/auth/login?returnTo=https%3A%2F%2Fshu.zhiqiran.ai",
    );
    expect(createLogoutHref("https://www.zhiqiran.ai")).toBe(
      "/api/auth/logout?returnTo=https%3A%2F%2Fwww.zhiqiran.ai",
    );
  });
});
