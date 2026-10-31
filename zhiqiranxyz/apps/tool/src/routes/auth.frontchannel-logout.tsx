import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
export const Route = createFileRoute("/auth/frontchannel-logout")({
  component: () => {
    useEffect(() => {
      const c = new BroadcastChannel("tool-auth");
      c.postMessage({ type: "tool:logout" });
      window.parent.postMessage(
        { type: "tool:logout" },
        window.location.origin,
      );
      c.close();
    }, []);
    return <main>登录状态已更新，请重新确认权限。</main>;
  },
});
