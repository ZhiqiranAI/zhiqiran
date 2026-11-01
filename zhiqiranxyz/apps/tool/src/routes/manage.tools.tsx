import type { ManagedTool } from "../server/management.server";
import { useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime, failureCode } = await import("../server/runtime.server");
  try {
    return { data: await runtime.managePage(getRequest()), code: null };
  } catch (e) {
    return { data: null, code: failureCode(e) };
  }
});
export const Route = createFileRoute("/manage/tools")({
  loader: async () => {
    const r = await load();
    if (r.code === "AUTH_REQUIRED")
      throw redirect({ href: "/auth/login?returnTo=%2Fmanage%2Ftools" });
    return r;
  },
  component: Management,
});
function Management() {
  const data = Route.useLoaderData(),
    [items, setItems] = useState<ManagedTool[]>(data.data?.items ?? []),
    [notice, setNotice] = useState(""),
    [pending, setPending] = useState(false);
  async function update(
    id: string,
    revision: number,
    action: "publish" | "disable" | "reorder",
    order?: number,
  ) {
    setPending(true);
    try {
      const r = await fetch("/api/manage/tools/" + encodeURIComponent(id), {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": data.data!.csrfToken,
        },
        body: JSON.stringify({
          action,
          expectedRevision: revision,
          ...(action === "reorder" ? { order } : {}),
        }),
      });
      if (!r.ok)
        throw Error(
          [409, 501].includes(r.status)
            ? "配置未就绪或清单已更新，请刷新后核对。"
            : "管理操作未获准。",
        );
      const fresh = await fetch("/api/manage/tools", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!fresh.ok) throw Error("访问已变化");
      setItems((await fresh.json()).data);
      setNotice("清单已更新。");
    } catch (e) {
      setNotice((e as Error).message);
      setItems([]);
    } finally {
      setPending(false);
    }
  }
  return (
    <main>
      <h1>工具管理</h1>
      <p>
        只有获授工具管理职责的账号可变更目录；发布仍要求已配置的工具适配器。
      </p>
      <a href="/">返回工具目录</a>
      {!data.data ? (
        <p role="alert">当前账号无工具管理职责。</p>
      ) : (
        <>
          {notice && <p role="status">{notice}</p>}
          <ul>
            {items.map((t) => (
              <li key={t.id}>
                <h2>{t.title}</h2>
                <p>
                  {{
                    preparing: "准备中",
                    enabled: "已开放",
                    disabled: "已停用",
                  }[t.status] ?? "待确认"}{" "}
                  · {t.published ? "已列入目录" : "未列入目录"} · 修订{" "}
                  {t.revision}
                </p>
                <label>
                  目录顺序
                  <input
                    aria-label={t.title + "目录顺序"}
                    type="number"
                    min="0"
                    defaultValue={t.order}
                    onBlur={(e) => {
                      const n = Number(e.currentTarget.value);
                      if (n !== t.order)
                        void update(t.id, t.revision, "reorder", n);
                    }}
                  />
                </label>
                <button
                  disabled={pending}
                  onClick={() => update(t.id, t.revision, "publish")}
                >
                  发布工具
                </button>
                <button
                  disabled={pending}
                  onClick={() => update(t.id, t.revision, "disable")}
                >
                  停用工具
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
