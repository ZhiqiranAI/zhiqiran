import { describe, expect, it } from "vitest";

import { createDemoIdentity } from "./demo-session";
import { buildLoginRedirectUrl, resolveProtectedRouteRedirect } from "./access-control";

describe("access control helpers", () => {
  it("builds login redirect urls with returnTo", () => {
    const redirectUrl = buildLoginRedirectUrl(
      "https://www.zhiqiran.xyz/workspace/overview",
      "https://auth.zhiqiran.xyz/login",
    );

    expect(redirectUrl).toBe(
      "https://auth.zhiqiran.xyz/login?returnTo=https%3A%2F%2Fwww.zhiqiran.xyz%2Fworkspace%2Foverview",
    );
  });

  it("forces guest users to login when control is enabled", () => {
    const guest = createDemoIdentity("guest");

    expect(
      resolveProtectedRouteRedirect(
        guest,
        "https://www.zhiqiran.xyz/workspace",
        "authenticated",
        true,
        "https://auth.zhiqiran.xyz/login",
      ),
    ).toBe(
      "https://auth.zhiqiran.xyz/login?returnTo=https%3A%2F%2Fwww.zhiqiran.xyz%2Fworkspace",
    );
  });

  it("skips redirect when control is disabled", () => {
    const guest = createDemoIdentity("guest");

    expect(
      resolveProtectedRouteRedirect(
        guest,
        "https://www.zhiqiran.xyz/workspace",
        "authenticated",
        false,
        "https://auth.zhiqiran.xyz/login",
      ),
    ).toBeNull();
  });
});
