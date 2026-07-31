import { AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY } from "@zhiqiranxyz/core";
import { useEffect } from "react";

import { useAppStore } from "@/core/state/app-store";

export function AppBootstrap() {
  const authStatus = useAppStore((state) => state.authStatus);
  const initializeSession = useAppStore((state) => state.initializeSession);

  useEffect(() => {
    if (authStatus === "idle") {
      void initializeSession();
    }
  }, [authStatus, initializeSession]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY) {
        return;
      }

      void useAppStore.getState().initializeSession();
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return null;
}
