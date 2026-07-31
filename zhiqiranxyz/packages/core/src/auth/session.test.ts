import { describe, expect, it } from "vitest";

import {
  AUTH_FRONTCHANNEL_LOGOUT_PATH,
  buildForgotPasswordRedirectUrl,
  buildFrontchannelFanoutRedirectUrl,
  buildFrontchannelLogoutRelayUrl,
  buildLoginRedirectUrl,
  buildRegisterRedirectUrl,
  resolveAuthEntryUrl,
} from "../index";

describe("auth session helpers", () => {
  it("resolves auth entry urls from explicit url or auth base url", () => {
    expect(
      resolveAuthEntryUrl(
        undefined,
        "https://auth.zhiqiran.xyz",
        "/login",
      ),
    ).toBe("https://auth.zhiqiran.xyz/login");

    expect(
      resolveAuthEntryUrl(
        "https://auth.zhiqiran.xyz/custom-login",
        "https://auth.zhiqiran.xyz",
        "/login",
      ),
    ).toBe("https://auth.zhiqiran.xyz/custom-login");
  });

  it("builds auth entry redirect urls with returnTo", () => {
    expect(
      buildLoginRedirectUrl(
        "https://www.zhiqiran.xyz/workspace",
        "https://auth.zhiqiran.xyz/login",
      ),
    ).toBe(
      "https://auth.zhiqiran.xyz/login?returnTo=https%3A%2F%2Fwww.zhiqiran.xyz%2Fworkspace",
    );

    expect(
      buildRegisterRedirectUrl(
        "https://www.zhiqiran.xyz/workspace",
        "https://auth.zhiqiran.xyz/register",
      ),
    ).toContain("returnTo=");

    expect(
      buildForgotPasswordRedirectUrl(
        "https://www.zhiqiran.xyz/workspace",
        "https://auth.zhiqiran.xyz/forgot-password",
      ),
    ).toContain("forgot-password?returnTo=");
  });

  it("builds relay urls and auth-center fanout redirect urls", () => {
    const relayUrl = buildFrontchannelLogoutRelayUrl("https://www.zhiqiran.xyz");
    expect(relayUrl).toBe(
      `https://www.zhiqiran.xyz${AUTH_FRONTCHANNEL_LOGOUT_PATH}`,
    );

    const fanoutUrl = buildFrontchannelFanoutRedirectUrl({
      authBaseUrl: "https://auth.zhiqiran.xyz",
      returnTo: "https://www.zhiqiran.xyz/",
      relayUrls: [relayUrl, "https://a.zhiqiran.xyz/auth/frontchannel-logout"],
    });

    expect(fanoutUrl).toContain(
      "https://auth.zhiqiran.xyz/frontchannel-logout?returnTo=",
    );
    expect(fanoutUrl).toContain("relay=https%3A%2F%2Fwww.zhiqiran.xyz");
  });
});
