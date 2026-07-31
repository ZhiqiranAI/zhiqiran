import { describe, expect, it } from "vitest";

import { createDemoIdentity } from "./demo-session";
import { canAccessLevelForPolicy } from "./permissions";

describe("canAccessLevelForPolicy", () => {
  it("requires login for all core skill access when login control is enabled", () => {
    const guest = createDemoIdentity("guest");

    expect(canAccessLevelForPolicy(guest, "public", true)).toBe(false);
    expect(canAccessLevelForPolicy(guest, "authenticated", true)).toBe(false);
    expect(canAccessLevelForPolicy(guest, "admin", true)).toBe(false);
  });

  it("allows admin to access all levels when login control is enabled", () => {
    const admin = createDemoIdentity("admin");

    expect(canAccessLevelForPolicy(admin, "public", true)).toBe(true);
    expect(canAccessLevelForPolicy(admin, "authenticated", true)).toBe(true);
    expect(canAccessLevelForPolicy(admin, "admin", true)).toBe(true);
  });

  it("bypasses all access checks when login control is disabled", () => {
    const guest = createDemoIdentity("guest");

    expect(canAccessLevelForPolicy(guest, "public", false)).toBe(true);
    expect(canAccessLevelForPolicy(guest, "authenticated", false)).toBe(true);
    expect(canAccessLevelForPolicy(guest, "admin", false)).toBe(true);
  });
});
