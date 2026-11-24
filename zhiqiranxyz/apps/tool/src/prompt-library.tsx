import { useEffect, useRef, useState } from "react";
import type {
  PromptAsset,
  PromptSave,
} from "../../../packages/prompt-optimizer-adapter/src/asset-contract";
const query = "?expectedToolId=prompt-optimizer";
export const promptUrl = (id: string, version?: string) =>
  "/prompt-optimizer/prompts/" +
  encodeURIComponent(id) +
  (version ? "?version=" + encodeURIComponent(version) : "");
export async function privateRequest(
  url: string,
  deny: () => void,
  csrf?: string,
  method = "GET",
  value?: unknown,
) {
  const r = await fetch(url, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: csrf
      ? { "content-type": "application/json", "x-csrf-token": csrf }
      : {},
    ...(value ? { body: JSON.stringify(value) } : {}),
  });
  if ([401, 403, 404].includes(r.status)) {
    deny();
    throw Error("访问权限已变化");
  }
  const v = await r.json();
  if (!r.ok)
    throw Object.assign(
      Error(
        v.error?.code === "ASSET_REVISION_CONFLICT"
          ? "版本冲突，草稿已保留；刷新版本后可从所选旧版创建分支。"
          : (v.error?.code ?? "请求未确认，请使用同一标识核对"),
      ),
      { status: r.status },
    );
  return v.data;
}
export function PromptSaveForm({
  value,
  csrf,
  onAccessChanged,
  ready = true,
}: {
  value: Omit<PromptSave, "idempotencyKey" | "name" | "tags">;
  csrf: string;
  onAccessChanged: () => void;
  ready?: boolean;
}) {
  const [name, setName] = useState(""),
    [tags, setTags] = useState(""),
    [notice, setNotice] = useState(""),
    [saved, setSaved] = useState<{ id: string; versionId: string } | null>(
      null,
    ),
    [busy, setBusy] = useState(false);
  const pending = useRef<PromptSave | null>(null),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function save() {
    if (busy) return;
    pending.current ??= {
      ...value,
      name,
      tags: tags
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      idempotencyKey: crypto.randomUUID(),
    };
    setBusy(true);
    try {
      const v = await privateRequest(
        "/api/prompts" + query,
        onAccessChanged,
        csrf,
        "POST",
        pending.current,
      );
      if (mounted.current) {
        setSaved(v);
        setNotice("私有提示词已保存。");
        pending.current = null;
      }
    } catch (e) {
      if (mounted.current) {
        if (
          (e as { status?: number }).status &&
          (e as { status: number }).status < 500
        )
          pending.current = null;
        setNotice((e as Error).message);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section className="workshop-next">
      <h2>保留为自己的提示词</h2>
      <p>可直接保存当前输入或完成的改写，无需先试跑A/B。保存不会调用模型。</p>
      <label>
        提示词名称
        <input
          value={name}
          disabled={busy || !!pending.current}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        标签（逗号分隔）
        <input
          value={tags}
          disabled={busy || !!pending.current}
          onChange={(e) => setTags(e.target.value)}
        />
      </label>
      <button
        disabled={!ready || busy || !name.trim() || !value.text.trim()}
        onClick={() => void save()}
      >
        {pending.current ? "确认保存" : "保存为私有提示词"}
      </button>
      {notice && <p role="status">{notice}</p>}
      {saved && (
        <a href={promptUrl(saved.id, saved.versionId)}>打开已保存版本</a>
      )}
    </section>
  );
}
type Item = {
  id: string;
  name: string;
  tags: string[];
  resourceRevision: number;
  restoreUntil: number | null;
  accessible: boolean;
};
export function PromptLibrary({
  id,
  csrf,
  onAccessChanged,
}: {
  id: string | null;
  csrf: string;
  onAccessChanged: () => void;
}) {
  const [asset, setAsset] = useState<PromptAsset | null>(null),
    [items, setItems] = useState<Item[]>([]),
    [trash, setTrash] = useState(false),
    [cursor, setCursor] = useState<string | null>(null),
    [draft, setDraft] = useState<{
      name: string;
      tags: string;
      text: string;
      mode: "system" | "user";
      variables: string;
    } | null>(null),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(() =>
      typeof window === "undefined"
        ? ""
        : (new URLSearchParams(window.location.search).get("version") ?? ""),
    ),
    [tick, setTick] = useState(0);
  const mounted = useRef(true),
    generation = useRef(0),
    pending = useRef<unknown>(null);
  useEffect(
    () => () => {
      mounted.current = false;
      generation.current++;
    },
    [],
  );
  const deny = () => {
    generation.current++;
    setAsset(null);
    setDraft(null);
    setItems([]);
    onAccessChanged();
  };
  function fill(a: PromptAsset) {
    setDraft({
      name: a.name,
      tags: a.tags.join(", "),
      text: a.selected.text,
      mode: a.selected.mode,
      variables: JSON.stringify(a.selected.variables, null, 2),
    });
  }
  async function load(append = false, keepDraft = false, validateOnly = false) {
    const token = ++generation.current;
    try {
      const v = await privateRequest(
        id
          ? "/api/prompts/" +
              id +
              query +
              (version ? "&versionId=" + version : "")
          : "/api/prompts" +
              query +
              "&deleted=" +
              trash +
              (append && cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
        deny,
      );
      if (!mounted.current || token !== generation.current) return;
      if (id) {
        if (validateOnly) return;
        setAsset(v);
        if (!keepDraft) fill(v);
      } else {
        setItems((x) => (append ? [...x, ...v.items] : v.items));
        setCursor(v.nextCursor);
      }
    } catch (e) {
      if (mounted.current && token === generation.current) {
        setAsset(null);
        setItems([]);
        setNotice((e as Error).message);
      }
    }
  }
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(false, true, true), 5000);
    return () => {
      generation.current++;
      clearInterval(t);
    };
  }, [id, version, trash, tick]);
  async function mutate(url: string, method: string, value: unknown) {
    if (busy) return;
    const token = generation.current;
    setBusy(true);
    try {
      await privateRequest(url, deny, csrf, method, value);
      if (mounted.current && token === generation.current) {
        pending.current = null;
        setNotice("操作已保存。");
        setTick((x) => x + 1);
        return true;
      }
    } catch (e) {
      if (mounted.current) {
        if (
          (e as { status?: number }).status &&
          (e as { status: number }).status < 500
        )
          pending.current = null;
        setNotice((e as Error).message);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  function selectVersion(versionId: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("version", versionId);
    window.history.replaceState(window.history.state, "", url);
    setVersion(versionId);
  }
  async function save() {
    if (!asset || !draft || busy) return;
    const token = generation.current;
    setBusy(true);
    try {
      pending.current ??= {
        idempotencyKey: crypto.randomUUID(),
        name: draft.name,
        tags: draft.tags
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        mode: draft.mode,
        text: draft.text,
        variables: JSON.parse(draft.variables),
        baseRevision: asset.revision,
        baseVersionId: asset.selected.id,
      };
      const v = await privateRequest(
        "/api/prompts/" + id + "/versions" + query,
        deny,
        csrf,
        "POST",
        pending.current,
      );
      if (mounted.current && token === generation.current) {
        pending.current = null;
        selectVersion(v.versionId);
        setTick((x) => x + 1);
        setNotice("新版本已保存，旧版本保持不变。");
      }
    } catch (e) {
      if (mounted.current) {
        setNotice((e as Error).message);
        if ((e as Error).message.startsWith("版本冲突")) pending.current = null;
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  if (!id)
    return (
      <section>
        <h2>本人私有提示词</h2>
        <button
          onClick={() => {
            setItems([]);
            setTrash((x) => !x);
          }}
        >
          {trash ? "查看资产" : "查看回收站"}
        </button>
        <ul>
          {items.map((x) => (
            <li key={x.id}>
              <strong>{x.name}</strong> · {x.tags.join(", ")}{" "}
              {trash ? (
                <button
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      "/api/prompts/" + x.id + "/restore" + query,
                      "POST",
                      { expectedRevision: x.resourceRevision },
                    )
                  }
                >
                  恢复 {x.name}
                </button>
              ) : x.accessible ? (
                <a href={promptUrl(x.id)}>打开资产</a>
              ) : (
                <span>来源已不可访问</span>
              )}
              {trash && (
                <p>可恢复至 {new Date(x.restoreUntil!).toLocaleString()}</p>
              )}
            </li>
          ))}
        </ul>
        {!items.length && <p>暂无可读取的私有提示词。</p>}
        {cursor && <button onClick={() => void load(true)}>加载更多</button>}
        {notice && <p role="status">{notice}</p>}
        <a href="/prompt-optimizer">开始独立使用</a>
      </section>
    );
  return (
    <section>
      <h2>提示词资产详情</h2>
      {notice && <p role="status">{notice}</p>}
      {asset && draft && (
        <>
          <p>
            {asset.name} · 内容修订 {asset.revision} · 当前查看 v
            {asset.selected.ordinal}
          </p>
          <label>
            不可变版本
            <select
              value={asset.selected.id}
              onChange={(e) => {
                pending.current = null;
                selectVersion(e.target.value);
              }}
            >
              {asset.versions.map((v) => (
                <option key={v.id} value={v.id} disabled={!v.accessible}>
                  v{v.ordinal}
                  {v.accessible ? "" : " · 来源不可用"}
                </option>
              ))}
            </select>
          </label>
          <p>
            父版本：{asset.selected.parentId ?? "初始版本"} · 来源：
            {asset.selected.origin.type} {asset.selected.origin.id}
          </p>
          <label>
            名称
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            标签
            <input
              value={draft.tags}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
            />
          </label>
          <label>
            提示词类型
            <select
              value={draft.mode}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  mode: e.target.value as "system" | "user",
                })
              }
            >
              <option value="system">系统提示词</option>
              <option value="user">用户提示词</option>
            </select>
          </label>
          <label>
            版本草稿
            <textarea
              rows={10}
              value={draft.text}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            />
          </label>
          <label>
            变量（JSON对象）
            <textarea
              value={draft.variables}
              onChange={(e) =>
                setDraft({ ...draft, variables: e.target.value })
              }
            />
          </label>
          <button disabled={busy} onClick={() => void save()}>
            {pending.current ? "确认版本提交" : "从所选版本创建新版本"}
          </button>
          <button onClick={() => void load(false, true)}>
            刷新版本，保留草稿
          </button>
          <button
            onClick={() =>
              void privateRequest(
                "/api/prompts/" +
                  id +
                  query +
                  "&versionId=" +
                  asset.selected.id,
                deny,
              )
                .then(() => navigator.clipboard.writeText(draft.text))
                .then(() => setNotice("已复制草稿正文。"))
                .catch(() => setNotice("请手动选择草稿复制。"))
            }
          >
            复制草稿
          </button>
          <p>
            <a
              href={
                "/prompt-optimizer?asset=" +
                id +
                "&version=" +
                asset.selected.id
              }
            >
              以此固定版本开始任务
            </a>{" "}
            ·{" "}
            <a
              href={
                "/api/prompts/" +
                id +
                "/export" +
                query +
                "&versionId=" +
                asset.selected.id +
                "&format=json"
              }
            >
              导出所选版本JSON
            </a>{" "}
            ·{" "}
            <a
              href={
                "/api/prompts/" +
                id +
                "/export" +
                query +
                "&versionId=" +
                asset.selected.id +
                "&format=txt"
              }
            >
              导出所选正文TXT
            </a>
          </p>
          <button
            disabled={busy}
            onClick={() =>
              void mutate("/api/prompts/" + id + query, "DELETE", {
                expectedRevision: asset.resourceRevision,
              }).then((ok) => {
                if (ok) window.location.assign("/prompt-optimizer/prompts");
              })
            }
          >
            删除资产（30天内可恢复）
          </button>
        </>
      )}
    </section>
  );
}
