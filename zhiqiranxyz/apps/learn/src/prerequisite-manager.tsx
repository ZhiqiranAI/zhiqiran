import { useRef, useState } from "react";
import type { PrerequisiteAdmin } from "./server/prerequisites.server";
export function PrerequisiteManager({
  data,
}: {
  data: PrerequisiteAdmin & { csrfToken: string };
}) {
  const [current, setCurrent] = useState(data),
    [selected, setSelected] = useState(data.offerings[0]?.id ?? ""),
    [draft, setDraft] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [denied, setDenied] = useState(false),
    pending = useRef<unknown>(null);
  const offering = current.offerings.find((o) => o.id === selected);
  async function refresh() {
    const r = await fetch(
      "/api/manage/courses/" + data.subjectId + "/prerequisites",
      { credentials: "same-origin", cache: "no-store" },
    );
    if (!r.ok) {
      setDenied(true);
      setDraft("");
      return;
    }
    setCurrent((await r.json()).data);
  }
  async function save() {
    if (!offering || busy) return;
    setBusy(true);
    try {
      pending.current ??= {
        expectedRevision: offering.revision,
        expectedSourceDigest: current.sourceDigest,
        requestId: crypto.randomUUID(),
        graph: JSON.parse(draft || JSON.stringify(offering.graph ?? {})),
      };
      const r = await fetch(
        "/api/manage/courses/" + data.subjectId + "/prerequisites",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "content-type": "application/json",
            "x-csrf-token": data.csrfToken,
          },
          body: JSON.stringify(pending.current),
        },
      );
      if ([401, 403].includes(r.status)) {
        setDenied(true);
        setDraft("");
        return;
      }
      if (!r.ok) {
        if (r.status < 500) pending.current = null;
        setNotice(
          "未通过当前图或来源校验；草稿保留，请核对引用、循环、输入与可达路径，显式刷新修订。",
        );
        return;
      }
      pending.current = null;
      setNotice("个人前置图已发布；仅当前契约与本人可信结果可开放入口。");
      await refresh();
    } catch {
      setNotice("结果未知，请确认原请求，不另建发布命令。");
    } finally {
      setBusy(false);
    }
  }
  if (denied) return <main>个人前置配置权限已变化，请重新进入。</main>;
  return (
    <main>
      <a href={"/manage/courses/" + data.subjectId + "/continuation"}>
        配置本轮必修与复测
      </a>
      <h1>个人前置图与结果契约</h1>
      <p>
        从尚无任何结果的新学员起点校验引用、循环和必需输入可达。提交不等于能力通过，导师确认不接受AI初评。
      </p>
      <label>
        自学开设
        <select
          aria-label="自学开设"
          value={selected}
          disabled={busy || !!pending.current}
          onChange={(e) => {
            setSelected(e.target.value);
            setDraft("");
            setNotice("");
          }}
        >
          {current.offerings.map((o) => (
            <option key={o.id} value={o.id}>
              {o.id}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>当前课节与正文引用</summary>
        <pre>{JSON.stringify(current.lessons, null, 2)}</pre>
      </details>
      {offering && (
        <>
          <p>
            修订 {offering.revision} · {offering.state ?? "未配置"}
          </p>
          <label>
            前置图（JSON）
            <textarea
              rows={22}
              value={
                draft ||
                JSON.stringify(
                  offering.graph ?? {
                    schema: "personal-prerequisites-v1",
                    offeringId: selected,
                    tasks: [],
                    lessonGates: [],
                  },
                  null,
                  2,
                )
              }
              disabled={busy || !!pending.current}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <button disabled={busy} onClick={() => void save()}>
            {pending.current ? "确认原发布请求" : "校验并发布前置图"}
          </button>
          <button
            disabled={busy || !!pending.current}
            onClick={() => void refresh()}
          >
            刷新修订，保留草稿
          </button>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </main>
  );
}
