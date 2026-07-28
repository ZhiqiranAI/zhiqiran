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

  return null;
}
