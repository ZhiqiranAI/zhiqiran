import { useState } from "react";
import type { CompletionAdmin } from "../../../packages/core/src/courses/continuation";
export function CompletionManager({
  data,
  subjectId,
}: {
  data: CompletionAdmin & { csrfToken: string };
  subjectId: string;
}) {
  const [current, setCurrent] = useState(data),
    [id, setId] = useState(data.offerings[0]?.id ?? ""),
    [required, setRequired] = useState(""),
    [retests, setRetests] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [denied, setDenied] = useState(false),
    [pending, setPending] = useState<string | null>(null);
  const offering = current.offerings.find((o) => o.id === id),
    url = "/api/manage/courses/" + subjectId + "/continuation";
  async function refresh() {
    const r = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if ([401, 403].includes(r.status)) {
      setDenied(true);
      setRequired("");
      setRetests("");
      setPending(null);
      return;
    }
    if (!r.ok) throw Error();
    setCurrent((await r.json()).data);
  }
  async function save() {
    if (!offering || busy) return;
    setBusy(true);
    try {
      const body =
        pending ??
        JSON.stringify({
          offeringId: id,
          expectedRevision: offering.revision,
          graphFingerprint: offering.graphFingerprint,
          requestId: crypto.randomUUID(),
          requiredTaskIds: required.split(/[,\s]+/).filter(Boolean),
          retestTaskIds: retests.split(/[,\s]+/).filter(Boolean),
        });
      setPending(body);
      const r = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": current.csrfToken,
        },
        body,
      });
      if ([401, 403].includes(r.status)) {
        setDenied(true);
        setRequired("");
        setRetests("");
        setPending(null);
        return;
      }
      if (!r.ok) {
        if (r.status < 500) setPending(null);
        setNotice("条件或修订未通过，填写保留；服务异常则只确认原请求。");
        return;
      }
      setPending(null);
      setNotice("本轮必修与复测条件已保存；没有写入任何学习结果。");
      await refresh();
    } catch {
      setNotice("结果未知，只能确认原请求。");
    } finally {
      setBusy(false);
    }
  }
  if (denied) return <main>当前配置权限失效，填写已清除。</main>;
  return (
    <main>
      <h1>本轮必修与复测配置</h1>
      <p>
        将当前图的每项任务明确分到必修或复测，不能遗漏或重复；指定人工任务也必须明确归类。新增条件不删除历史结果，不授权掌握或颁证。
      </p>
      <label>
        课程授权配置
        <select
          aria-label="课程授权配置"
          disabled={!!pending || busy}
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          {current.offerings.map((o) => (
            <option key={o.id}>{o.id}</option>
          ))}
        </select>
      </label>
      <ul>
        {offering?.tasks.map((t) => (
          <li key={t.id}>
            {t.id} · {t.title} · {t.kind}
          </li>
        ))}
      </ul>
      <fieldset disabled={!!pending || busy}>
        <label>
          本轮必修任务ID
          <textarea
            aria-label="本轮必修任务ID"
            value={required}
            onChange={(e) => setRequired(e.target.value)}
          />
        </label>
        <label>
          另列复测任务ID
          <textarea
            aria-label="另列复测任务ID"
            value={retests}
            onChange={(e) => setRetests(e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            setRequired(offering?.policy?.requiredTaskIds.join("\n") ?? "");
            setRetests(offering?.policy?.retestTaskIds.join("\n") ?? "");
          }}
        >
          载入已保存分类
        </button>
      </fieldset>
      <button disabled={busy} onClick={() => void save()}>
        {pending ? "确认原配置请求" : "校验并保存完成条件"}
      </button>
      <button
        disabled={busy || !!pending}
        onClick={() =>
          void refresh().catch(() => setNotice("读取失败，填写保留。"))
        }
      >
        读取最新修订，保留填写
      </button>
      <p role="status">{notice}</p>
    </main>
  );
}
