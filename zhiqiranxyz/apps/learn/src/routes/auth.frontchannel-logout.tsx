import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/auth/frontchannel-logout")({
  component: Relay,
});
function Relay() {
  useEffect(() => {
    localStorage.setItem(
      "zhiqiranxyz.auth.frontchannel-logout",
      String(Date.now()),
    );
    window.location.replace("/workspace");
  }, []);
  return (
    <main>
      <h1>正在重新确认登录状态</h1>
      <p>以认证中心当前会话为准。</p>
    </main>
  );
}
