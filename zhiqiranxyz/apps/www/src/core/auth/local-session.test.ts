import { AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY } from "@zhiqiranxyz/core";
import { describe, expect, it } from "vitest";

import { clearLocalAuthArtifacts } from "./local-session";

describe("clearLocalAuthArtifacts", () => {
  it("clears demo role and emits a frontchannel logout signal", () => {
    window.localStorage.setItem("zhiqiranxyz.www.demo-role", "admin");

    const result = clearLocalAuthArtifacts();

    expect(window.localStorage.getItem("zhiqiranxyz.www.demo-role")).toBeNull();
    expect(result?.signalKey).toBe(AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY);
    expect(window.localStorage.getItem(AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY)).toBe(
      result?.clearedAt ?? null,
    );
  });
});
