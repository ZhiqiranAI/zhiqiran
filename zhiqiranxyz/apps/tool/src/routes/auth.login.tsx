import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
export const Route = createFileRoute("/auth/login")({
  component: Login,
  server: {
    handlers: {
      GET: async ({ request, next }) => {
        const { runtime } = await import("../server/runtime.server");
        return runtime.config.mode === "fixture"
          ? next()
          : runtime.api(request);
      },
    },
  },
});
function Login() {
  const [info, setInfo] = useState<{
      csrfToken: string;
      returnTo: string;
    } | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    void fetch("/api/login-info" + window.location.search, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((v) => {
        if (v.data?.fixture) setInfo(v.data);
        else if (v.data?.loginUrl) window.location.assign(v.data.loginUrl);
        else setError("登录暂不可用");
      })
      .catch(() => setError("登录暂不可用"));
  }, []);
  async function login(userId: string) {
    if (!info) return;
    const response = await fetch("/api/auth/fixture-login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-csrf-token": info.csrfToken,
      },
      body: JSON.stringify({ userId }),
    });
    if (response.ok) window.location.assign(info.returnTo);
    else setError("登录未完成");
  }
  return (
    <main>
      <h1>登录工具应用</h1>
      {info ? (
        <section>
          <h2>仅本地测试身份</h2>
          <p>不连接真实账号服务。</p>
          <button onClick={() => login("u1")}>使用测试账号一</button>
          <button onClick={() => login("u2")}>使用测试账号二</button>
          {new URL(info.returnTo).pathname === "/document-qa" && (
            <button onClick={() => login("fixture-learner")}>
              使用本地课程账号
            </button>
          )}
        </section>
      ) : (
        <p>{error || "正在确认登录入口…"}</p>
      )}
    </main>
  );
}
