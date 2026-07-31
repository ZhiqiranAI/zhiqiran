import { AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY } from "@zhiqiranxyz/core";

import { DEMO_ROLE_STORAGE_KEY, setStoredDemoRole } from "./demo-session";

export function clearLocalAuthArtifacts() {
  if (typeof window === "undefined") {
    return null;
  }

  setStoredDemoRole("guest");
  window.localStorage.removeItem(DEMO_ROLE_STORAGE_KEY);

  const clearedAt = new Date().toISOString();
  window.localStorage.setItem(AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY, clearedAt);

  return {
    clearedAt,
    signalKey: AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY,
  };
}
