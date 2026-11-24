import { useState } from "react";
import type { AccountData, OperationsData } from "./server/operations.server";
import { PaymentOperationsPanel } from "./payment-operations-panel";
export function OperationsPanel({
  data,
  surface,
}: {
  data: (AccountData | OperationsData) & { csrfToken: string; testPayments?: true };
  surface: "account" | "operator";
}) {
  const [current, setCurrent] = useState(data),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [blocked, setBlocked] = useState(false);
  const url = surface === "account" ? "/api/account" : "/api/manage/operations";
  async function act(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": current.csrfToken,
          },
          body: JSON.stringify(body),
        }),
        b = await r.json();
      if (!r.ok)
        throw Error(
          "请求未完成；请求标识 " +
            (b.requestId ?? "未取得") +
            "。请重新确认状态，未自动重试。",
        );
      const fresh = await fetch(url, { cache: "no-store" });
      if (!fresh.ok) {
        setCurrent({ ...current, tickets: [] } as typeof current);
        throw Error("当前权限无法确认，请刷新。");
      }
      setCurrent((await fresh.json()).data);
    } catch (e) {
      setBlocked(true);
      setError(e instanceof Error ? e.message : "请求未完成");
    } finally {
      setBusy(false);
    }
  }
  const submit = (
    e: React.FormEvent<HTMLFormElement>,
    build: (f: FormData) => unknown,
  ) => {
    e.preventDefault();
    void act(build(new FormData(e.currentTarget)));
  };
  const account = surface === "account" ? (current as AccountData) : null,
    ops = surface === "operator" ? (current as OperationsData) : null;
  if (blocked)
    return (
      <main>
        <p role="alert">{error}</p>
        <p>当前内容已隐藏，请刷新重新确认权限。</p>
        <a href="/workspace">返回工作台</a>
      </main>
    );
  return (
    <main>
      <h1>{account ? "本人数据与问题处理" : "运营与审计"}</h1>
      {ops && data.testPayments && <PaymentOperationsPanel csrfToken={data.csrfToken} />}
      {error && <p role="alert">{error}</p>}
      {account && (
        <>
          <section>
            <h2>导出与保留期限</h2>
            <p>
              个人记录可导出；个人文件逐件重新授权。课程原件和教师资料不在本人数据导出内。删除后立即停止展示，30天内可恢复；恢复不恢复已撤销的课程权益。运行日志保留90天，备份滚动保留30天。
            </p>
            {account.active && (
              <a href="/api/account/export">导出本人记录 JSON</a>
            )}
            {(account.assets ?? []).map((a) => (
              <p key={a.id}>
                <a href={"/api/account/assets/" + encodeURIComponent(a.id)}>
                  下载本人文件 {a.id}
                </a>
              </p>
            ))}
          </section>
          <section>
            <h2>个人目标</h2>
            {account.goals.map((g) => (
              <article key={g.id}>
                <h3>{g.id}</h3>
                <p>{g.objective}</p>
                <form
                  onSubmit={(e) =>
                    submit(e, () => ({
                      action: "delete_goal",
                      id: g.id,
                      revision: g.revision,
                      confirm: "DELETE_AFTER_30_DAYS",
                    }))
                  }
                >
                  <label>
                    <input type="checkbox" required />
                    确认立即移除并在30天后清理
                  </label>
                  <button disabled={busy || !account.active}>删除此目标</button>
                </form>
              </article>
            ))}
          </section>
          <section>
            <h2>删除与恢复记录</h2>
            {account.deletions.map((d) => (
              <article key={d.id}>
                <p>
                  {d.kind} · {d.state} · 清理时间 {d.purgeAt}
                </p>
                {d.state === "pending" && (
                  <button
                    disabled={busy}
                    onClick={() => void act({ action: "restore", id: d.id })}
                  >
                    恢复 {d.targetId}
                  </button>
                )}
              </article>
            ))}
          </section>
          <section>
            <h2>账号注销</h2>
            <p>
              先导出需要保留的本人记录。确认后立即停止课程、文件和后台处理；30天恢复期后清理个人内容及可识别学习记录。中央账号停用时不能自行恢复。
            </p>
            <form
              onSubmit={(e) =>
                submit(e, () => ({
                  action: "close_account",
                  confirm: "DELETE_AFTER_30_DAYS",
                }))
              }
            >
              <label>
                <input type="checkbox" required />
                我已了解停止处理和30天清理的后果
              </label>
              <button disabled={busy || !account.active}>
                确认注销学习数据
              </button>
            </form>
          </section>
          <section>
            <h2>最近失败请求</h2>
            {account.failures.map((f) => (
              <p key={f.requestId}>
                请求标识 {f.requestId} · {f.code} · {f.status}
              </p>
            ))}
          </section>
          <section>
            <h2>登记问题</h2>
            <p>
              只描述问题，勿填写密钥、作品全文或完整教师资料。处理人员默认仅见分类和状态。
            </p>
            <form
              onSubmit={(e) =>
                submit(e, (f) => ({
                  action: "create",
                  category: f.get("category"),
                  description: f.get("description"),
                  requestId: f.get("requestId") || null,
                }))
              }
            >
              <label>
                分类
                <select name="category">
                  <option value="access">访问权限</option>
                  <option value="download">文件下载</option>
                  <option value="content">教材</option>
                  <option value="account">账号</option>
                  <option value="other">其他</option>
                </select>
              </label>
              <label>
                失败请求
                <select name="requestId">
                  <option value="">未关联</option>
                  {account.failures.map((f) => (
                    <option key={f.requestId}>{f.requestId}</option>
                  ))}
                </select>
              </label>
              <label>
                问题描述
                <textarea name="description" required maxLength={1000} />
              </label>
              <button disabled={busy || !account.active}>登记问题</button>
            </form>
          </section>
        </>
      )}
      {ops?.firstBatch && <section aria-label="首批自学汇总">
        <h2>首批自学汇总</h2>
        <p>已开始 {ops.firstBatch.started} / 名单内报名学员 {ops.firstBatch.learners} 人</p>
        <p>复测已记录 {ops.firstBatch.recordedRetests} / 已确认 {ops.firstBatch.confirmedRetests} 项
          {" · "}当前待复测 {ops.firstBatch.scheduledRetests} 项</p>
        <p>最近 30 天首次保存学习记录或建立课程实践（北京时间）</p>
        <ul>{ops.firstBatch.startsByDay.map((item) =>
          <li key={item.day}>{item.day} · {item.learners} 人</li>)}</ul>
      </section>}
      {ops && (
        <>
          <section>
            <h2>运行与职责概况</h2>
            <p>
              后台作业 {JSON.stringify(ops.jobs)}；文件包{" "}
              {JSON.stringify(ops.packages)}
            </p>
            <p>
              课程管理职责 {ops.roles.coursePeople}；文件审核职责{" "}
              {ops.roles.fileReviewers}；恢复边界 {ops.recovery}
            </p>
            <a href="/manage/enrollments">线上学习权益</a> ·{" "}
            <a href="/manage/courses">课程与独立审批入口</a>
            <p>运营职责本身不授予上述课程或教师权限。</p>
          </section>
          <section>
            <h2>每日维护状态</h2>
            {(ops.maintenance ?? []).map((m) => (
              <p key={m.day}>
                {m.day} · {m.state} · 尝试 {m.attempts}/3
              </p>
            ))}
            <h2>最小化操作审计</h2>
            {ops.audit.map((a) => (
              <p key={a.id}>
                {a.action} · {a.at} · 记录 {a.id} · 主体 {a.actor.slice(0, 12)}{" "}
                · 目标 {a.target.slice(0, 12)}
              </p>
            ))}
          </section>
        </>
      )}
      <section>
        <h2>问题处理状态</h2>
        {current.tickets.map((t) => (
          <article key={t.id}>
            <h3>问题 {t.id}</h3>
            <p>
              {t.category} · {t.state} · 请求标识 {t.requestId ?? "未关联"}
            </p>
            {t.description !== null && <p>{t.description}</p>}
            {ops ? (
              <form
                onSubmit={(e) =>
                  submit(e, (f) => ({
                    action: "status",
                    id: t.id,
                    revision: t.revision,
                    state: f.get("state"),
                  }))
                }
              >
                <label>
                  处理状态
                  <select name="state" defaultValue={t.state}>
                    <option value="open">待处理</option>
                    <option value="processing">处理中</option>
                    <option value="resolved">已处理</option>
                  </select>
                </label>
                <button disabled={busy}>更新处理状态</button>
              </form>
            ) : (
              <form
                onSubmit={(e) =>
                  submit(e, (f) => ({
                    action: "share",
                    id: t.id,
                    revision: t.revision,
                    readerId: f.get("readerId") || null,
                  }))
                }
              >
                <p>
                  明确授权指定运营人员查看本条问题描述，有效期7天；留空撤销。
                </p>
                <label>
                  处理人员标识
                  <input name="readerId" defaultValue={t.readerId ?? ""} />
                </label>
                <label>
                  <input required type="checkbox" />
                  确认本条描述的查看范围
                </label>
                <button disabled={busy}>保存描述查看授权</button>
              </form>
            )}
          </article>
        ))}
      </section>
      <a href="/workspace">返回工作台</a>
    </main>
  );
}
