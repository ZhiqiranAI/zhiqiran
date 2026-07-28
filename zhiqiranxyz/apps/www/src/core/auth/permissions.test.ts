import { describe, expect, it } from "vitest";

import { createDemoIdentity } from "./demo-session";
import { canAccessLevel } from "./permissions";

describe("canAccessLevel", () => {
  it("allows guests to access public skills only", () => {
    const guest = createDemoIdentity("guest");

    expect(canAccessLevel(guest, "public")).toBe(true);
    expect(canAccessLevel(guest, "authenticated")).toBe(false);
    expect(canAccessLevel(guest, "admin")).toBe(false);
  });

  it("allows admin to access all levels", () => {
    const admin = createDemoIdentity("admin");

    expect(canAccessLevel(admin, "public")).toBe(true);
    expect(canAccessLevel(admin, "authenticated")).toBe(true);
    expect(canAccessLevel(admin, "admin")).toBe(true);
  });
});
