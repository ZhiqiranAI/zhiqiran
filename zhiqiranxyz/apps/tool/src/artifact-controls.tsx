import { useRef, useState } from "react";
import type { Artifact } from "../../../packages/tool-contracts/src/evidence";

export function ArtifactControls({
  id,
  tool,
  csrf,
}: {
  id: string;
  tool: string;
  csrf: string;
}) {
  const [base, setBase] = useState<Artifact | null>(null);
  const [selected, setSelected] = useState<Artifact | null>(null);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const intent = useRef<{ content: string; version: string } | null>(null);
  const endpoint =
    "/api/runs/" +
    encodeURIComponent(id) +
    "/artifact?expectedToolId=" +
    encodeURIComponent(tool);
  async function action(save = false) {
    setBusy(true);
    setNotice("");
    setSelected(null);
    try {
      if (save && intent.current?.content !== text)
        intent.current = { content: text, version: crypto.randomUUID() };
      const response = await fetch(endpoint, {
        cache: "no-store",
        ...(save
          ? {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "x-csrf-token": csrf,
              },
              body: JSON.stringify({ ...intent.current, original: base?.ref }),
            }
          : {}),
      });
      if (!response.ok) throw Error();
      const { data } = await response.json();
      if (!save) {
        setBase(data);
        setText(data.content);
      }
      setSelected(data);
    } catch {
      setNotice("成果暂不可读或保存未确认，请核对权限并查询原运行。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="固定成果版本">
      <h3>固定成果版本</h3>
      <button disabled={busy} onClick={() => void action()}>
        读取工具原输出引用
      </button>
      {base && (
        <>
          <label>
            人工修订{" "}
            <textarea
              value={text}
              maxLength={24000}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <button
            disabled={busy || !text.trim()}
            onClick={() => void action(true)}
          >
            保存独立修订版本
          </button>
        </>
      )}
      {selected && (
        <label>
          复制固定引用到学习应用
          <textarea readOnly value={JSON.stringify(selected.ref)} />
        </label>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
