import { useEffect, useRef, useState } from "react";
import type { Resource } from "@zhiqiranxyz/tool-contracts";

type Asset = {
  id: string;
  name: string;
  size: number;
  sha256: string;
  revision: number;
};
export type DocumentQaPage = {
  ready: boolean;
  assets: Asset[];
  courseRef: string | null;
};
const endpoint = "/api/tools/document-qa";
const messages: Record<string, string> = {
  DOCUMENT_TOO_LARGE: "单份资料最多 5 MiB。",
  DOCUMENT_TOTAL_TOO_LARGE: "资料合计最多 12 MiB。",
  DOCUMENT_CONTEXT_LIMIT: "资料超过当前上下文范围，请减少资料或缩小选段。",
  INVALID_DOCUMENT_ENCODING: "请使用有效的 UTF-8 TXT 或 Markdown 文件。",
  UNSUPPORTED_DOCUMENT_FORMAT: "只支持 UTF-8 TXT 和 Markdown 文件。",
  COURSE_SOURCE_UNAVAILABLE: "课程资料当前不可用，请返回课程核对许可。",
  NOT_FOUND: "资料或运行不可访问。",
};

export function DocumentQa({
  page,
  section,
  items,
  csrf,
  onAccessChanged,
}: {
  page: DocumentQaPage;
  section: string | null;
  items: Resource[];
  csrf: string;
  onAccessChanged: () => void;
}) {
  const [assets, setAssets] = useState(page.assets);
  const [selected, setSelected] = useState<string[]>([]);
  const [texts, setTexts] = useState(["", "", ""]);
  const [question, setQuestion] = useState("");
  const [course, setCourse] = useState(!!page.courseRef);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const pending = useRef<string | null>(null);
  useEffect(() => {
    setReady(true);
  }, []);

  async function send(
    path: string,
    method: string,
    body: BodyInit,
    contentType: string,
  ) {
    const response = await fetch(endpoint + path, {
      method,
      body,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "x-csrf-token": csrf, "content-type": contentType },
    });
    const value = await response.json();
    if (response.status === 401) onAccessChanged();
    if (!response.ok) {
      const error = Error(
        messages[value.error?.code] ??
          value.error?.code ??
          "请求未完成，请检查资料和权限。",
      );
      throw Object.assign(error, { definitive: response.status < 500 });
    }
    return value.data;
  }

  async function action(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "请求未确认。");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!pending.current) {
      const sources = [
        ...texts
          .filter((text) => text.trim())
          .map((text) => ({ kind: "text", text })),
        ...selected.map((id) => ({ kind: "asset", id })),
        ...(course && page.courseRef
          ? [{ kind: "course", ref: page.courseRef }]
          : []),
      ];
      if (!question.trim() || sources.length < 1 || sources.length > 3) {
        setMessage("请填写问题并选择 1 到 3 份资料。");
        return;
      }
      pending.current = JSON.stringify({
        operation: "qa",
        idempotencyKey: crypto.randomUUID(),
        input: { question, sources },
      });
    }
    await action(async () => {
      try {
        const result = await send(
          "/runs",
          "POST",
          pending.current!,
          "application/json",
        );
        if (
          result.toolId !== "document-qa" ||
          !/^[a-zA-Z0-9_-]{1,80}$/.test(result.id)
        )
          throw Error("入队状态未确认。");
        pending.current = null;
        location.assign("/document-qa/runs/" + result.id);
      } catch (error) {
        if ((error as { definitive?: boolean }).definitive) {
          pending.current = null;
          setUnknown(false);
          throw error;
        }
        setUnknown(true);
        throw Error("入队状态未知。可先查看运行记录，或确认重试同一请求。");
      }
    });
  }

  if (section === "runs")
    return (
      <section>
        <h2>我的资料问答记录</h2>
        {items.length ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <a href={"/document-qa/runs/" + item.id}>
                  {item.label} · {item.id}
                </a>
                {item.sample && <span> · 演示</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p>暂无资料问答记录。</p>
        )}
      </section>
    );

  return (
    <section>
      {section === null && (
        <>
          <h2>选择资料并提交问题</h2>
          <p>最多 3 份资料，每份 5 MiB，合计 12 MiB。提交时校验上下文范围。</p>
          <p>提交后可在历史查看运行状态和引用。执行依赖已配置的资料问答 Worker。</p>
          <fieldset disabled={!ready || busy || unknown || !page.ready}>
            <label>
              问题
              <textarea
                maxLength={4000}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>
            {texts.map((text, i) => (
              <label key={i}>
                粘贴资料 {i + 1}
                <textarea
                  value={text}
                  onChange={(e) =>
                    setTexts((values) =>
                      values.map((v, index) =>
                        index === i ? e.target.value : v,
                      ),
                    )
                  }
                />
              </label>
            ))}
            {page.courseRef && (
              <label>
                <input
                  type="checkbox"
                  checked={course}
                  onChange={(e) => setCourse(e.target.checked)}
                />
                引用当前获准课程资料
              </label>
            )}
            {assets.map((asset) => (
              <label key={asset.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(asset.id)}
                  onChange={(e) =>
                    setSelected((values) =>
                      e.target.checked
                        ? [...values, asset.id]
                        : values.filter((id) => id !== asset.id),
                    )
                  }
                />
                {asset.name}
              </label>
            ))}
            <button onClick={() => void submit()}>确认资料并提交</button>
          </fieldset>
          {unknown && (
            <button disabled={busy} onClick={() => void submit()}>
              确认重试同一请求
            </button>
          )}
        </>
      )}
      <h2>我的私有资料</h2>
      <label>
        TXT 或 Markdown 文件
        <input
          type="file"
          accept=".txt,.md,.markdown"
          disabled={!ready || busy || unknown}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <button
        disabled={!ready || busy || !file || unknown}
        onClick={() =>
          void action(async () => {
            if (!file) return;
            const added = await send(
              "/assets?name=" + encodeURIComponent(file.name),
              "POST",
              file,
              file.type || "application/octet-stream",
            );
            setAssets((old) => [added, ...old]);
            setFile(null);
            setMessage("私有资料已保存。");
          })
        }
      >
        上传私有资料
      </button>
      <ul>
        {assets.map((asset) => (
          <li key={asset.id}>
            <a href={endpoint + "/assets/" + asset.id} download>
              {asset.name}
            </a>{" "}
            · {asset.size} 字节
            <button
              disabled={!ready || busy || unknown}
              onClick={() =>
                void action(async () => {
                  if (
                    !window.confirm(
                      "删除此资料并回收正文？相关运行将失去访问权限。",
                    )
                  )
                    return;
                  await send(
                    "/assets/" + asset.id,
                    "DELETE",
                    JSON.stringify({ expectedRevision: asset.revision }),
                    "application/json",
                  );
                  setAssets((old) =>
                    old.filter((item) => item.id !== asset.id),
                  );
                  setSelected((old) => old.filter((id) => id !== asset.id));
                  setMessage("私有资料已删除并回收。");
                })
              }
            >
              删除 {asset.name}
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{message}</p>
    </section>
  );
}
