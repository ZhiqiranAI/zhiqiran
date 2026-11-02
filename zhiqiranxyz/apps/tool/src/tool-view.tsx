import { DocumentQa, type DocumentQaPage } from "./document-qa";
import { PromptLibrary } from "./prompt-library";
import { PromptHistory } from "./prompt-history";
import { PromptWorkshop, type WorkshopCapability } from "./prompt-workshop";
import { RunPanel, type RunRecord } from "./run-panel";
import { useEffect, useState } from "react";
import type { Resource, ToolDefinition } from "@zhiqiranxyz/tool-contracts";
export type PageData = {
  user: { id: string; name: string };
  tool: ToolDefinition;
  section: string | null;
  items: Resource[];
  csrfToken: string;
  fixture: boolean;
  documentQa?: DocumentQaPage | null;
  promptRoute?: { section: "prompts" | "runs"; id: string | null } | null;
  run?: RunRecord | null;
  workshop?: WorkshopCapability | null;
};
export function ToolView({ data }: { data: PageData }) {
  const [visible, setVisible] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    setVisible(true);
    let generation = 0;
    const hide = () => {
      generation++;
      setVisible(false);
    };
    const refresh = async () => {
      hide();
      const current = generation;
      try {
        const response = await fetch("/api/auth/session", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const v = await response.json();
        if (
          response.ok &&
          v.data.userId === data.user.id &&
          current === generation
        )
          window.location.reload();
      } catch {
        /* Remain masked. */
      }
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === "tool:logout")
        hide();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("focus", refresh);
    window.addEventListener("message", onMessage);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("tool-auth")
        : null;
    if (channel) channel.onmessage = hide;
    return () => {
      generation++;
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("message", onMessage);
      channel?.close();
    };
  }, [data.user.id, data.tool.id]);
  async function logout() {
    setVisible(false);
    try {
      const r = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "x-csrf-token": data.csrfToken },
        credentials: "same-origin",
      });
      if (!r.ok) throw Error();
      const v = await r.json();
      const channel = new BroadcastChannel("tool-auth");
      channel.postMessage({ type: "tool:logout" });
      channel.close();
      window.location.assign(v.data.redirectTo);
    } catch {
      setError("退出未确认，请重新核对登录状态。");
    }
  }
  if (!visible)
    return (
      <main>
        <h1>请重新确认访问权限</h1>
        <p>{error || "内容已清除，请刷新后继续。"}</p>
        <a href="/">返回目录</a>
      </main>
    );
  return (
    <main>
      <p className="eyebrow">
        <a href="/">工具目录</a> / {data.tool.title}
      </p>
      <div className="title-row">
        <h1>{data.tool.title}</h1>
        <button onClick={logout}>退出登录</button>
      </div>
      <p>
        {data.user.name} ·{" "}
        {data.documentQa ? "资料与运行记录" : data.workshop?.ready || data.promptRoute
          ? data.fixture
            ? "本地受控演练 · 合成结果，不代表模型质量"
            : data.promptRoute
              ? "本人历史与私有资产"
              : "优化与迭代"
          : "功能准备中"}
      </p>
      <nav className="tabs">
        <a href={data.tool.routeBase}>概览</a>
        {data.tool.sections.map((s) => (
          <a key={s} href={data.tool.routeBase + "/" + s}>
            {s === "runs"
              ? "运行记录"
              : s === "prompts"
                ? "提示词资产"
                : "资料附件"}
          </a>
        ))}
      </nav>
      {data.promptRoute?.section === "prompts" && (
        <PromptLibrary
          id={data.promptRoute.id}
          csrf={data.csrfToken}
          onAccessChanged={() => setVisible(false)}
        />
      )}
      {data.promptRoute?.section === "runs" && (
        <PromptHistory
          id={data.promptRoute.id}
          csrf={data.csrfToken}
          onAccessChanged={() => setVisible(false)}
        />
      )}
      {data.documentQa && !data.run && (
        <DocumentQa page={data.documentQa} section={data.section} items={data.items}
          csrf={data.csrfToken} onAccessChanged={() => setVisible(false)} />
      )}
      {data.run && (
        <RunPanel
          initial={data.run}
          csrf={data.csrfToken}
          onAccessChanged={() => setVisible(false)}
        />
      )}
      {data.tool.id === "prompt-optimizer" && !data.section && (
        <PromptWorkshop
          capability={data.workshop ?? { ready: false }}
          csrf={data.csrfToken}
          onAccessChanged={() => setVisible(false)}
        />
      )}
      {!data.documentQa && !data.promptRoute &&
        !data.run &&
        !(data.tool.id === "prompt-optimizer" && !data.section) && (
          <section>
            <h2>{data.section ? "本人演示记录" : "从公共入口开始"}</h2>
            <p>
              当前尚未开放真实工具执行。
              {data.fixture
                ? "下列是演示记录，不代表工具实际运行或真实成果。"
                : ""}
            </p>
            {data.items.length ? (
              <ul>
                {data.items.map((r) => (
                  <li key={r.id}>
                    <strong>{r.label}</strong>
                    <p>
                      示例版本 {r.revision} · {r.sample ? "演示" : "记录"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>暂无可读取的记录。</p>
            )}
          </section>
        )}
    </main>
  );
}
