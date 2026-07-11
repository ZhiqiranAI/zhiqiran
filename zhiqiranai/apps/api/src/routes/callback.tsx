import { useEffect } from "react";

import { createFileRoute } from "@tanstack/react-router";

import { getCallbackFailureMeta } from "#/lib/callback-failure";

export const Route = createFileRoute("/callback")({
  validateSearch: (search: Record<string, unknown>) => ({
    status: typeof search.status === "string" ? search.status : "",
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
    code: typeof search.code === "string" ? search.code : "",
    state: typeof search.state === "string" ? search.state : "",
    errorCode: typeof search.errorCode === "string" ? search.errorCode : "",
    requestId: typeof search.requestId === "string" ? search.requestId : "",
    error: typeof search.error === "string" ? search.error : "",
    error_description:
      typeof search.error_description === "string"
        ? search.error_description
        : "",
  }),
  component: CallbackPage,
});

function CallbackPage() {
  const search = Route.useSearch();
  const isFailure = search.status === "failed" || Boolean(search.errorCode);
  const retryHref = search.returnTo
    ? `/api/auth/login?returnTo=${encodeURIComponent(search.returnTo)}`
    : "/api/auth/login";

  if (isFailure) {
    const meta = getCallbackFailureMeta(search.errorCode);

    return (
      <main
        style={{
          fontFamily:
            "ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
          maxWidth: "560px",
          margin: "48px auto",
          padding: "24px",
          lineHeight: 1.6,
        }}
      >
        <h1>{meta.title}</h1>
        <p>{meta.description}</p>
        {search.errorCode ? <p>错误码：{search.errorCode}</p> : null}
        {search.requestId ? <p>请求 ID：{search.requestId}</p> : null}
        <p>
          <a href={retryHref}>重新发起登录</a>
        </p>
        {search.returnTo ? (
          <p>
            <a href={search.returnTo}>返回业务页面</a>
          </p>
        ) : null}
      </main>
    );
  }

  const params = new URLSearchParams();
  if (search.returnTo) {
    params.set("returnTo", search.returnTo);
  }
  if (search.code) {
    params.set("code", search.code);
  }
  if (search.state) {
    params.set("state", search.state);
  }
  if (search.error) {
    params.set("error", search.error);
  }
  if (search.error_description) {
    params.set("error_description", search.error_description);
  }
  const callbackHref = `/api/auth/callback?${params.toString()}`;

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.location.replace(callbackHref);
    }
  }, [callbackHref]);

  return (
    <main
      style={{
        fontFamily:
          "ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
        maxWidth: "480px",
        margin: "48px auto",
        padding: "24px",
        lineHeight: 1.6,
      }}
    >
      <h1>认证回调处理中</h1>
      <p>正在继续完成统一认证回调并建立 `.zhiqiran.ai` 会话。</p>
      <p>
        <a href={callbackHref}>继续完成登录</a>
      </p>
    </main>
  );
}
