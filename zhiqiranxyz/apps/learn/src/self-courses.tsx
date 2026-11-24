import { useEffect, useRef, useState } from "react";
import type { SelfIndex } from "../../../packages/core/src/courses/self-entitlements";
type Data = SelfIndex & { manage: boolean; csrfToken: string; userId: string };
const statusNames = {
  active: "有效",
  expired: "已到期",
  revoked: "已撤销",
  scheduled: "尚未生效",
};
export function SelfCourses({ initial }: { initial: Data }) {
  const [data, setData] = useState<Data | null>(initial),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [user, setUser] = useState(""),
    [from, setFrom] = useState(""),
    [until, setUntil] = useState(""),
    [mode, setMode] = useState<"manual_only" | "login_claim">("manual_only"),
    [days, setDays] = useState(30);
  const mounted = useRef(true),
    pending = useRef<{ url: string; value: unknown } | null>(null),
    epoch = useRef(0);
  const url = initial.manage ? "/api/manage/enrollments" : "/api/self/courses";
  function deny() {
    epoch.current++;
    setData(null);
    setNotice("访问权限已变化，请重新登录或确认课程授权。");
    pending.current = null;
    setUser("");
    setFrom("");
    setUntil("");
  }
  async function refresh() {
    const current = epoch.current;
    try {
      const r = await fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if ([401, 403, 404].includes(r.status)) {
        deny();
        return;
      }
      if (!r.ok) throw Error();
      const v = await r.json();
      if (v.data.userId !== initial.userId) {
        deny();
        return;
      }
      if (mounted.current && current === epoch.current) setData(v.data);
    } catch {
      if (mounted.current) setData(null);
    }
  }
  useEffect(() => {
    mounted.current = true;
    const t = setInterval(() => void refresh(), 5000);
    return () => {
      mounted.current = false;
      epoch.current++;
      clearInterval(t);
    };
  }, []);
  async function write(target: string, value: unknown) {
    if (busy) return;
    pending.current ??= { url: target, value };
    setBusy(true);
    const current = epoch.current;
    try {
      const r = await fetch(pending.current.url, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": initial.csrfToken,
        },
        body: JSON.stringify(pending.current.value),
      });
      if (!mounted.current || current !== epoch.current) return;
      if ([401, 403].includes(r.status)) {
        deny();
        return;
      }
      const v = await r.json();
      if (!r.ok) {
        if (r.status < 500) {
          pending.current = null;
          setNotice("操作未保存，请刷新权益状态后重试。");
          await refresh();
          return;
        }
        throw Error();
      }
      pending.current = null;
      setNotice(
        v.data.replayed
          ? "已确认原操作。当前状态以下方重新查询为准。"
          : "操作已保存。",
      );
      await refresh();
    } catch {
      if (mounted.current && current === epoch.current)
        setNotice("结果未确认，请使用“确认原操作”核对，不要另建请求。");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  if (!data)
    return (
      <main>
        <h1>请重新确认自学访问权限</h1>
        <p>{notice || "连接未确认，已清除当前列表。"}</p>
        <a href="/workspace/courses">重新进入</a>
      </main>
    );
  return (
    <main>
      <p>
        <a href="/workspace">我的工作台</a>
      </p>
      <h1>{data.manage ? "自学权益管理" : "自学课程与个人权益"}</h1>
      {!data.manage && <a href="/learn/assessments">本人模考历史</a>}
      <p>
        个人领取，无需班级或课次；到期/撤销停止受限学习，保留本人原创记录。恢复授权由管理员处理，重复领取不会延长有效期。
      </p>
      {notice && <p role="status">{notice}</p>}
      {pending.current && (
        <button
          disabled={busy}
          onClick={() =>
            void write(pending.current!.url, pending.current!.value)
          }
        >
          确认原操作
        </button>
      )}
      {data.manage && (
        <fieldset disabled={busy || !!pending.current}>
          <legend>授权与领取规则</legend>
          <label>
            目标账号
            <input value={user} onChange={(e) => setUser(e.target.value)} />
          </label>
          <label>
            生效时间（ISO，含时区）
            <input
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="2026-11-01T00:00:00Z"
            />
          </label>
          <label>
            到期时间（ISO，含时区）
            <input value={until} onChange={(e) => setUntil(e.target.value)} />
          </label>
          <label>
            领取方式
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option value="manual_only">仅人工授权</option>
              <option value="login_claim">登录领取</option>
            </select>
          </label>
          <label>
            领取后有效天数
            <input
              type="number"
              min="1"
              max="3650"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            />
          </label>
          <p>修改领取规则只影响未来领取，不改写已有个人期限。</p>
        </fieldset>
      )}
      {!data.offerings.length && <p>暂无当前可用的自学课程权益入口。</p>}
      {data.offerings.map((o) => (
        <section key={o.id}>
          <h2>{o.title}</h2>
          <p>
            {o.available ? "已有获准自学起点" : "当前内容未开放"} ·{" "}
            {o.claimMode === "login_claim"
              ? `首次领取起有效 ${o.durationDays} 天`
              : "仅接受管理员授权"}
            。到期时间按个人计算。
          </p>
          {data.manage ? (
            <>
              <button
                disabled={busy || !!pending.current}
                onClick={() =>
                  void write(url, {
                    action: "policy",
                    offeringId: o.id,
                    requestId: crypto.randomUUID(),
                    expectedRevision: o.policyRevision,
                    claimMode: mode,
                    durationDays: days,
                  })
                }
              >
                保存 {o.title} 领取规则
              </button>
              <button
                disabled={busy || !!pending.current || !user || !from || !until}
                onClick={() =>
                  void write(url, {
                    action: "grant",
                    offeringId: o.id,
                    requestId: crypto.randomUUID(),
                    expectedRevision:
                      o.enrollments.find((e) => e.userId === user)?.revision ??
                      0,
                    userId: user,
                    validFrom: from,
                    validUntil: until,
                  })
                }
              >
                授予或恢复 {o.title}
              </button>
            </>
          ) : (
            !o.enrollments.length &&
            o.available &&
            o.claimMode === "login_claim" && (
              <button
                disabled={busy || !!pending.current}
                onClick={() =>
                  void write("/api/self/claim", {
                    offeringId: o.id,
                    expectedPolicyRevision: o.policyRevision,
                  })
                }
              >
                领取 {o.title}
              </button>
            )
          )}
          {o.enrollments.map((e) => (
            <article key={e.id}>
              <h3>
                {data.manage ? e.userId : "本人权益"} · {statusNames[e.status]}
              </h3>
              <p>
                生效{" "}
                {new Date(e.validFrom).toLocaleString("zh-CN", {
                  hour12: false,
                })}{" "}
                · {e.validUntil === "infinity"
                  ? "无固定到期日"
                  : "到期 " + new Date(e.validUntil).toLocaleString("zh-CN", { hour12: false })}
              </p>
              {data.manage ? (
                <button
                  disabled={busy || !!pending.current || !e.active}
                  onClick={() =>
                    void write(url, {
                      action: "revoke",
                      offeringId: o.id,
                      userId: e.userId,
                      requestId: crypto.randomUUID(),
                      expectedRevision: e.revision,
                    })
                  }
                >
                  撤销 {e.userId} 的自学权益
                </button>
              ) : e.status === "active" && o.available ? (
                <a
                  href={
                    "/learn/courses/" +
                    o.subjectId +
                    "?context=" +
                    encodeURIComponent(
                      JSON.stringify({
                        kind: "self_paced",
                        enrollmentId: e.id,
                      }),
                    )
                  }
                >
                  进入当前获准课程
                </a>
              ) : (
                <p>
                  当前不能进入受限内容；已有个人记录不会因到期或撤销被删除。
                </p>
              )}
            </article>
          ))}
        </section>
      ))}
      <p>
        当前提供个人授权与获准起点；完整课节与任务入口准备中。文件下载仍须单独批准。
      </p>
    </main>
  );
}
