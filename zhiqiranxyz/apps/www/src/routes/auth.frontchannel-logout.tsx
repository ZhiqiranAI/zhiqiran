import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AUTH_FRONTCHANNEL_LOGOUT_ENDPOINT,
  AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY,
} from "@zhiqiranxyz/core";

import { clearLocalAuthArtifacts } from "@/core/auth/local-session";

export const Route = createFileRoute("/auth/frontchannel-logout")({
  component: FrontchannelLogoutPage,
});

function FrontchannelLogoutPage() {
  const [status, setStatus] = useState<"running" | "done" | "failed">("running");
  const payload = useMemo(() => clearLocalAuthArtifacts(), []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        if (!payload) {
          throw new Error("当前环境无法执行本地登出同步。");
        }

        await fetch(AUTH_FRONTCHANNEL_LOGOUT_ENDPOINT, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            source: "auth-center",
            clearedAt: payload.clearedAt,
            signalKey: AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY,
          }),
        });

        if (!cancelled) {
          setStatus("done");
        }

        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            {
              type: "zhiqiranxyz.frontchannel-logout.complete",
              clearedAt: payload.clearedAt,
            },
            "*",
          );
        }
      } catch {
        if (!cancelled) {
          setStatus("failed");
        }
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [payload]);

  return (
    <main className="frontchannel-logout-page">
      <p className="frontchannel-logout-copy">
        {status === "running"
          ? "正在清理当前子域的本地登录态与页面缓存..."
          : status === "done"
            ? "当前子域的本地状态已清理完成。"
            : "本地状态清理未完全成功，请刷新页面后重新登录。"}
      </p>
    </main>
  );
}
