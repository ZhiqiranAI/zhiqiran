import { useEffect, useRef, useState } from "react";
import type {
  GoalIndex,
  GoalDetail,
  GoalProfile,
  ManualBaseline,
} from "../../../packages/core/src/courses/personal-goals";
const blankProfile = (): GoalProfile => ({
  objective: "",
  minutesPerWeek: null,
  scenario: "",
  audience: "",
  deliverable: "",
  criteria: "",
  timeNotes: "",
});
const blankEntry = () => ({
  prompt: "",
  state: "",
  work: "",
  elapsedMinutes: "",
  allowedTools: "",
  usedTools: "",
  attested: false,
});
const stateLabels = {
  completed: "本人自述已完成",
  unable: "不会",
  incomplete: "未完成",
};
export function PersonalGoals({
  initial,
}: {
  initial: GoalIndex & { csrfToken: string };
}) {
  const [index, setIndex] = useState(initial),
    [detail, setDetail] = useState<GoalDetail | null>(null),
    [profile, setProfile] = useState(blankProfile),
    [enrollment, setEnrollment] = useState(""),
    [entry, setEntry] = useState(blankEntry),
    [profileDirty, setProfileDirty] = useState(false),
    [entryDirty, setEntryDirty] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [denied, setDenied] = useState(false),
    [unknown, setUnknown] = useState(false);
  const epoch = useRef(0),
    mounted = useRef(true),
    pending = useRef<unknown>(null);
  const dirty = profileDirty || entryDirty;
  function deny() {
    epoch.current++;
    pending.current = null;
    setUnknown(false);
    setIndex({ ...initial, goals: [], courses: [] });
    setDetail(null);
    setProfile(blankProfile());
    setEntry(blankEntry());
    setEnrollment("");
    setDenied(true);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      epoch.current++;
      pending.current = null;
    };
  }, []);
  async function read(url: string, token = epoch.current) {
    const r = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if ([401, 403].includes(r.status)) {
      if (mounted.current && token === epoch.current) deny();
      throw Error("DENIED");
    }
    if (!r.ok) throw Error("READ_FAILED");
    return (await r.json()).data;
  }
  async function refreshIndex(before: string | null = null) {
    const token = epoch.current,
      data = (await read(
        "/api/personal/goals" +
          (before ? "?before=" + encodeURIComponent(before) : ""),
      )) as GoalIndex;
    if (!mounted.current || token !== epoch.current) return false;
    if (data.userId !== initial.userId) {
      deny();
      return false;
    }
    setIndex((prev) =>
      before
        ? {
            ...data,
            csrfToken: initial.csrfToken,
            goals: [...prev.goals, ...data.goals],
          }
        : { ...data, csrfToken: initial.csrfToken },
    );
    return true;
  }
  async function open(
    id: string,
    keepDraft = false,
    before: number | null = null,
  ) {
    if (busy || unknown) return;
    if (!keepDraft && dirty) {
      setNotice("当前有未保存内容，请先保存或清空未保存填写后再切换。");
      return;
    }
    const token = ++epoch.current;
    setBusy(true);
    try {
      const data = (await read(
        "/api/personal/goals/" +
          encodeURIComponent(id) +
          (before ? "?before=" + before : ""),
      )) as GoalDetail;
      if (!mounted.current || token !== epoch.current) return;
      setDetail((prev) =>
        before && prev?.id === id
          ? { ...data, baselines: [...prev.baselines, ...data.baselines] }
          : data,
      );
      if (!keepDraft) {
        setProfile(
          data.profile ?? { ...blankProfile(), objective: data.objective },
        );
        setEnrollment(data.enrollmentId ?? "");
        setEntry(blankEntry());
        setProfileDirty(false);
        setEntryDirty(false);
        setNotice("");
      }
    } catch {
      if (mounted.current && token === epoch.current)
        setNotice("读取未完成，请重新查询。");
    } finally {
      if (mounted.current && token === epoch.current) setBusy(false);
    }
  }
  useEffect(() => {
    const token = epoch.current;
    const timer = setInterval(async () => {
      try {
        const data = await read(
          detail
            ? "/api/personal/goals/" + encodeURIComponent(detail.id)
            : "/api/personal/goals",
          token,
        );
        if (!mounted.current || token !== epoch.current) return;
        if (!detail && data.userId !== initial.userId) deny();
        else if (
          detail &&
          (data.revision !== detail.revision ||
            data.baselineCount !== detail.baselineCount)
        )
          setNotice("当前记录已有更新；请读取最新修订，未保存填写会保留。");
      } catch {
        /*read() masks denied identity; a transport failure does not discard drafts*/
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [detail?.id, detail?.revision, detail?.baselineCount]);
  async function save(kind: "goal" | "baseline" | "confirm") {
    if (busy) return;
    const token = epoch.current;
    try {
      if (!pending.current) {
        if (kind === "confirm") return;
        pending.current =
          kind === "goal"
            ? {
                action: detail ? "update" : "create",
                requestId: crypto.randomUUID(),
                ...(detail
                  ? { goalId: detail.id, expectedRevision: detail.revision }
                  : {}),
                enrollmentId: enrollment || null,
                profile,
              }
            : {
                action: "baseline",
                requestId: crypto.randomUUID(),
                goalId: detail?.id,
                expectedRevision: detail?.revision,
                entry: {
                  ...entry,
                  elapsedMinutes:
                    entry.elapsedMinutes === ""
                      ? null
                      : Number(entry.elapsedMinutes),
                },
              };
      }
      setBusy(true);
      const payload = pending.current as { action: string };
      const r = await fetch("/api/personal/goals", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": initial.csrfToken,
        },
        body: JSON.stringify(pending.current),
      });
      if (!mounted.current || token !== epoch.current) return;
      if ([401, 403].includes(r.status)) {
        deny();
        return;
      }
      if (!r.ok) {
        if (r.status < 500) {
          pending.current = null;
          setUnknown(false);
        } else setUnknown(true);
        setNotice(
          r.status === 409
            ? "修订已变化，填写保留；请显式读取最新修订后再保存。"
            : r.status >= 500
              ? "结果未确认，请确认原请求；填写保留。"
              : "未通过校验，填写保留；请核对目标、时间、状态与本人声明。",
        );
        return;
      }
      const result = (await r.json()).data;
      pending.current = null;
      setUnknown(false);
      if (payload.action === "baseline") {
        setEntry(blankEntry());
        setEntryDirty(false);
      } else setProfileDirty(false);
      if (!(await refreshIndex())) return;
      const latest = (await read(
        "/api/personal/goals/" + encodeURIComponent(result.goalId),
      )) as GoalDetail;
      if (!mounted.current || token !== epoch.current) return;
      setDetail(latest);
      if (payload.action !== "baseline") {
        setProfile(latest.profile!);
        setEnrollment(latest.enrollmentId ?? "");
      }
      setNotice(
        payload.action === "baseline"
          ? "已保存本人原始基线；自述状态不代表能力通过。"
          : "目标与可用时间已保存；未创建课程授权。",
      );
    } catch {
      if (mounted.current && token === epoch.current) {
        setUnknown(!!pending.current);
        setNotice(
          pending.current
            ? "结果未确认，请确认原请求；填写保留。"
            : "读取未完成，请重新查询。",
        );
      }
    } finally {
      if (mounted.current && token === epoch.current) setBusy(false);
    }
  }
  function fresh() {
    if (busy || unknown) return;
    if (dirty) {
      setNotice("当前有未保存内容，请先保存或清空未保存填写后再切换。");
      return;
    }
    epoch.current++;
    setDetail(null);
    setProfile(blankProfile());
    setEnrollment("");
    setEntry(blankEntry());
    setNotice("");
  }
  function clear() {
    if (busy || unknown) return;
    setProfile(
      detail?.profile ??
        (detail
          ? { ...blankProfile(), objective: detail.objective }
          : blankProfile()),
    );
    setEnrollment(detail?.enrollmentId ?? "");
    setEntry(blankEntry());
    setProfileDirty(false);
    setEntryDirty(false);
    setNotice("未保存填写已清空；已保存原始记录不变。");
  }
  function field(k: Exclude<keyof GoalProfile, "minutesPerWeek">, v: string) {
    setProfile((p) => ({ ...p, [k]: v }));
    setProfileDirty(true);
  }
  if (denied)
    return (
      <main role="status">
        当前身份或目标访问已变化，已清除页面内的个人填写。请重新进入。
      </main>
    );
  return (
    <main className="personal-goals">
      <h1>个人目标与原始基线</h1>
      <p>
        先记录想解决的问题；时间和其他信息可以逐步补齐。无需课程授权，不用AI代填起点。
      </p>
      <p>
        未保存填写仅保留在当前页面，离开前请保存。基线自述、任务达标与复测分别记录。
      </p>
      <section aria-label="我的目标列表">
        <h2>我的目标</h2>
        <button disabled={busy || unknown} onClick={fresh}>
          新建个人目标
        </button>
        {index.goals.length === 0 && <p>尚无目标，可以先建立独立个人目标。</p>}
        <ul>
          {index.goals.map((g) => (
            <li key={g.id}>
              <button
                disabled={busy || unknown}
                onClick={() => void open(g.id)}
              >
                打开目标：{g.objective}
              </button>
              <span> 原始基线 {g.baselineCount} 条</span>
            </li>
          ))}
        </ul>
        {index.nextCursor && (
          <button
            disabled={busy || unknown}
            onClick={() => {
              void refreshIndex(index.nextCursor).catch(() =>
                setNotice("目标列表读取未完成，请重新查询。"),
              );
            }}
          >
            加载更多目标
          </button>
        )}
      </section>
      {notice && <p role="status">{notice}</p>}
      {unknown && (
        <button disabled={busy} onClick={() => void save("confirm")}>
          确认原保存请求
        </button>
      )}
      <fieldset disabled={busy || unknown}>
        <legend>{detail ? "编辑当前目标" : "建立个人目标"}</legend>
        <label>
          目标
          <textarea
            aria-label="目标"
            value={profile.objective}
            maxLength={2000}
            onChange={(e) => field("objective", e.target.value)}
          />
        </label>
        <label>
          每周可用分钟
          <input
            aria-label="每周可用分钟"
            type="number"
            min={0}
            max={10080}
            value={profile.minutesPerWeek ?? ""}
            onChange={(e) => {
              setProfile((p) => ({
                ...p,
                minutesPerWeek:
                  e.target.value === "" ? null : Number(e.target.value),
              }));
              setProfileDirty(true);
            }}
          />
        </label>
        <p>留空表示尚未确定，0表示当前没有可用时间；不会自动生成欠课或失败。</p>
        <label>
          关联自学课程
          <select
            aria-label="关联自学课程"
            value={enrollment}
            onChange={(e) => {
              setEnrollment(e.target.value);
              setProfileDirty(true);
            }}
          >
            <option value="">不关联课程，仅个人目标</option>
            {detail?.enrollmentId &&
              !index.courses.some(
                (c) => c.enrollmentId === detail.enrollmentId,
              ) && (
                <option value={detail.enrollmentId}>
                  保留原课程关联（当前权益可能已变化）
                </option>
              )}
            {index.courses.map((c) => (
              <option key={c.enrollmentId} value={c.enrollmentId}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <details>
          <summary>补充场景、受众与完成标准（可稍后填写）</summary>
          {(
            [
              ["scenario", "使用场景"],
              ["audience", "面向受众"],
              ["deliverable", "希望形成的成果"],
              ["criteria", "本人完成标准"],
              ["timeNotes", "可用时间说明"],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label}
              <textarea
                aria-label={label}
                value={profile[k]}
                onChange={(e) => field(k, e.target.value)}
              />
            </label>
          ))}
        </details>
        <button onClick={() => void save("goal")}>保存目标与时间</button>
      </fieldset>
      {detail && (
        <>
          <p>
            当前目标修订 {detail.revision}。课程失效不删除个人目标和原始基线。
          </p>
          <button
            disabled={busy || unknown}
            onClick={() => void open(detail.id, true)}
          >
            读取最新修订，保留填写
          </button>
          <fieldset disabled={busy || unknown}>
            <legend>追加本人原始基线</legend>
            <p>
              本项保存本人原始文本、耗时与工具说明，不上传或抓取附件，也不执行评价。
            </p>
            <label>
              本人基线任务
              <textarea
                aria-label="本人基线任务"
                value={entry.prompt}
                maxLength={4000}
                onChange={(e) => {
                  setEntry((v) => ({ ...v, prompt: e.target.value }));
                  setEntryDirty(true);
                }}
              />
            </label>
            <label>
              本人基线状态
              <select
                aria-label="本人基线状态"
                value={entry.state}
                onChange={(e) => {
                  setEntry((v) => ({ ...v, state: e.target.value }));
                  setEntryDirty(true);
                }}
              >
                <option value="">请选择本人状态</option>
                <option value="completed">本人自述已完成</option>
                <option value="unable">不会</option>
                <option value="incomplete">未完成</option>
              </select>
            </label>
            <label>
              本人原始文本
              <textarea
                aria-label="本人原始文本"
                value={entry.work}
                maxLength={20000}
                onChange={(e) => {
                  setEntry((v) => ({ ...v, work: e.target.value }));
                  setEntryDirty(true);
                }}
              />
            </label>
            <label>
              本人记录耗时（分钟）
              <input
                aria-label="本人记录耗时（分钟）"
                type="number"
                min={0}
                max={10080}
                value={entry.elapsedMinutes}
                onChange={(e) => {
                  setEntry((v) => ({ ...v, elapsedMinutes: e.target.value }));
                  setEntryDirty(true);
                }}
              />
            </label>
            <p>
              不会或未完成可以不填原始文本和耗时；不把空白当作零耗时或通过。
            </p>
            {(["allowedTools", "usedTools"] as const).map((k) => (
              <label key={k}>
                {k === "allowedTools"
                  ? "允许使用的工具"
                  : "实际使用的工具（可留空）"}
                <textarea
                  aria-label={
                    k === "allowedTools" ? "允许使用的工具" : "实际使用的工具"
                  }
                  value={entry[k]}
                  maxLength={2000}
                  onChange={(e) => {
                    setEntry((v) => ({ ...v, [k]: e.target.value }));
                    setEntryDirty(true);
                  }}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={entry.attested}
                onChange={(e) => {
                  setEntry((v) => ({ ...v, attested: e.target.checked }));
                  setEntryDirty(true);
                }}
              />
              以上为本人原始基线记录，未由AI代写或回填；工具使用按本人情况记录。
            </label>
            <button onClick={() => void save("baseline")}>
              保存本人原始基线
            </button>
          </fieldset>
          <section aria-label="已保存原始基线">
            <h2>已保存原始基线</h2>
            {detail.baselines.length === 0 && (
              <p>尚未保存基线，不预填能力或完成状态。</p>
            )}
            {detail.baselines.map((b) => (
              <Baseline key={b.id} data={b} />
            ))}
            {detail.nextBefore && (
              <button
                disabled={busy || unknown}
                onClick={() => void open(detail.id, true, detail.nextBefore)}
              >
                加载更早基线
              </button>
            )}
          </section>
        </>
      )}
      {dirty && (
        <button disabled={busy || unknown} onClick={clear}>
          清空未保存填写
        </button>
      )}
      <a href="/workspace/account">本人数据导出、删除与恢复</a>
    </main>
  );
}
function Baseline({ data: b }: { data: ManualBaseline }) {
  return (
    <article>
      <h3>{stateLabels[b.state]}</h3>
      <p>
        本人声明人工录入 · {b.createdAt} · 当时目标修订 {b.goalRevision}
      </p>
      <p>基线任务：{b.prompt}</p>
      <pre aria-label={"基线原始文本 " + b.id}>
        {b.work || "未填写原始文本"}
      </pre>
      <p>
        本人记录耗时：
        {b.elapsedMinutes === null ? "未填写" : b.elapsedMinutes + "分钟"}
      </p>
      <p>
        允许工具：{b.allowedTools}；实际使用：{b.usedTools || "未填写"}
      </p>
      <details>
        <summary>查看当时目标与时间</summary>
        <p>{b.goalSnapshot.objective}</p>
        <p>每周可用分钟：{b.goalSnapshot.minutesPerWeek ?? "未填写"}</p>
      </details>
      <p>该条原始记录不被目标修改覆盖，不代表能力通过或课程解锁。</p>
    </article>
  );
}
