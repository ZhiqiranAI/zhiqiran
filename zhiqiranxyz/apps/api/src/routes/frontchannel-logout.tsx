import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { AuthPageShell, LinkRow, mutedTextStyle } from "@/features/auth/auth-page-shell";

export const Route = createFileRoute("/frontchannel-logout")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo:
      typeof search.returnTo === "string" && search.returnTo.trim()
        ? search.returnTo
        : "/logged-out",
    relay: Array.isArray(search.relay)
      ? search.relay.filter((item): item is string => typeof item === "string")
      : typeof search.relay === "string"
        ? [search.relay]
        : [],
  }),
  component: FrontchannelLogoutPage,
});

function FrontchannelLogoutPage() {
  const search = Route.useSearch();

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      window.location.replace(search.returnTo);
    }, 1500);

    return () => window.clearTimeout(timeoutId);
  }, [search.returnTo]);

  return (
    <AuthPageShell
      title="正在同步全站登出状态"
      description="认证中心已经撤销共享会话，接下来会通知近期活跃的业务子域清理本地内存态、缓存态与演示残留状态。"
    >
      <p style={mutedTextStyle}>
        当前共需同步 {search.relay.length} 个子域页面。同步完成后会自动返回目标页面。
      </p>
      {search.relay.map((relayUrl) => (
        <iframe
          aria-hidden="true"
          key={relayUrl}
          sandbox="allow-scripts allow-same-origin"
          src={relayUrl}
          style={{ display: "none" }}
          title={relayUrl}
        />
      ))}
      <LinkRow>
        如页面未自动跳转，可直接继续前往 <a href={search.returnTo}>目标页面</a>。
      </LinkRow>
    </AuthPageShell>
  );
}
