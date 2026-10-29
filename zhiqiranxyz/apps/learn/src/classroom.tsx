import { useState, type FormEvent } from "react";
import type {
  ClassroomContext,
  ClassroomCommand,
  SessionMaterials,
} from "@zhiqiranxyz/core/courses/classroom";
import { SafeMarkdown } from "./content/safe-markdown";
export function Classroom({
  data,
}: {
  data: ClassroomContext & { csrfToken: string };
}) {
  const [current, setCurrent] = useState(data),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState<ClassroomCommand | null>(null);
  async function send(input: ClassroomCommand) {
    setBusy(true);
    setError("");
    setFailed(input);
    try {
      const r = await fetch(
        "/api/teacher/classes/" + current.classId + "/classroom",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": current.csrfToken,
          },
          body: JSON.stringify(input),
        },
      );
      if (!r.ok) {
        if ([401, 403].includes(r.status))
          setCurrent({
            ...current,
            bindings: [],
            lessons: [],
            sessions: [],
            events: [],
          });
        if (r.status === 409) setFailed(null);
        throw new Error(
          r.status === 409
            ? "内容或发放安排已改变，请刷新后重新确认。"
            : "操作未完成，请重新确认当前权限和状态。",
        );
      }
      const fresh = await fetch(
        "/api/teacher/classes/" + current.classId + "/classroom",
        { cache: "no-store" },
      );
      if (!fresh.ok) {
        setCurrent({
          ...current,
          bindings: [],
          lessons: [],
          sessions: [],
          events: [],
        });
        throw new Error("无法确认当前权限，请刷新。");
      }
      setCurrent((await fresh.json()).data);
      setFailed(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作未完成，请刷新确认。");
    } finally {
      setBusy(false);
    }
  }
  const base = () => ({
    requestId: crypto.randomUUID(),
    expectedRevision: current.revision,
    expectedPolicy: current.policyFingerprint,
  });
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      void send({
        ...base(),
        action: "create_session",
        lessonId: String(f.get("lessonId")),
        title: String(f.get("title")),
        scheduledAt: new Date(String(f.get("scheduledAt"))).toISOString(),
      });
    } catch {
      setError("请填写有效时间。");
    }
  }
  return (
    <main>
      <h1>课次与环节发放</h1>
      <h2>
        {current.classTitle} · {current.subjectId}
      </h2>
      <p>
        本页只操作该班。开放课次发放初始学员内容；手动环节须明确确认，翻页不发放。文件下载仍须独立审批，教师资料不能发给学员。
      </p>
      <a href="/workspace/teaching">返回授课班级</a>
      {error && <p role="alert">{error}</p>}
      {failed && (
        <button disabled={busy} onClick={() => void send(failed)}>
          用同一请求重试
        </button>
      )}
      <fieldset disabled={busy}>
        <legend>教学安排</legend>
        <form onSubmit={create}>
          <h3>新建课次</h3>
          <label>
            所属课节
            <select name="lessonId" required>
              {current.lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            课次名称
            <input name="title" required maxLength={160} />
          </label>
          <label>
            授课时间
            <input name="scheduledAt" type="datetime-local" required />
          </label>
          <button disabled={!current.lessons.length}>创建未开放课次</button>
        </form>
        {current.sessions.map((s) => {
          const bindings = current.bindings.filter(
            (b) => b.lessonId === s.lessonId,
          );
          const stages = [
            ...new Set(
              bindings
                .filter((b) => b.releaseMode === "manual_stage")
                .map((b) => b.stageKey!),
            ),
          ];
          return (
            <section key={s.id}>
              <h3>{s.title}</h3>
              <p>
                {s.lessonId} · {s.scheduledAt ?? "未登记时间"} ·{" "}
                {s.opened ? "已开放" : "未开放"}
              </p>
              <p>
                初始清单：
                {bindings
                  .filter((b) => b.releaseMode === "inherit_lesson")
                  .map((b) => b.title + "（" + b.purpose + "）")
                  .join("、") || "暂无"}
              </p>
              {!current.lessons.find((l) => l.id === s.lessonId)
                ?.requiredInputsReady && (
                <p role="status">必需输入尚未获准，请先处理审批或来源。</p>
              )}
              <button
                disabled={
                  !current.lessons.find((l) => l.id === s.lessonId)
                    ?.requiredInputsReady
                }
                onClick={() =>
                  void send({
                    ...base(),
                    action: "open_initial",
                    sessionId: s.id,
                  })
                }
              >
                确认开放当前初始清单
              </button>
              <button
                disabled={!s.opened}
                onClick={() =>
                  void send({ ...base(), action: "close", sessionId: s.id })
                }
              >
                停止本课次后续访问
              </button>
              {stages.map((stage) => (
                <div key={stage}>
                  <h4>环节 {stage}</h4>
                  <ul>
                    {bindings
                      .filter((b) => b.stageKey === stage)
                      .map((b) => (
                        <li key={b.id}>
                          {b.title} · {b.purpose} ·{" "}
                          {s.releasedBindingIds.includes(b.id)
                            ? "已发放"
                            : "未发放"}
                          {b.purpose === "download" && !b.downloadApproved
                            ? " · 下载尚未获准"
                            : ""}
                        </li>
                      ))}
                  </ul>
                  <button
                    disabled={!s.opened}
                    onClick={() =>
                      void send({
                        ...base(),
                        action: "release_stage",
                        sessionId: s.id,
                        stageKey: stage,
                      })
                    }
                  >
                    确认向 {current.classTitle} / {s.title} 发放环节 {stage}
                  </button>
                  <button
                    disabled={!s.opened}
                    onClick={() =>
                      void send({
                        ...base(),
                        action: "revoke_stage",
                        sessionId: s.id,
                        stageKey: stage,
                      })
                    }
                  >
                    停止环节 {stage} 后续访问
                  </button>
                </div>
              ))}
            </section>
          );
        })}
      </fieldset>
      <h3>操作事实</h3>
      <ul>
        {current.events.map((e) => (
          <li key={e.id}>
            {e.createdAt} · {e.actorId} · {e.sessionId} · {e.action} ·{" "}
            {e.bindingIds.join("、") || "无材料"}
          </li>
        ))}
      </ul>
    </main>
  );
}
export function SessionMaterialList({ data }: { data: SessionMaterials }) {
  return (
    <main>
      <h1>
        {data.classTitle} · {data.sessionTitle}
      </h1>
      <p>
        当前内容 {data.currentDigest}
        ；刷新时重新检查课程、成员、课次、发放及下载许可。
      </p>
      {data.materials.map((m) => (
        <section key={m.bindingId}>
          <h2>{m.title}</h2>
          {m.kind === "content" ? (
            <SafeMarkdown source={m.body ?? ""} />
          ) : (
            <p>
              {m.mime} · 用途 {m.purpose} ·
              下载许可已确认；文件获取入口尚未开放。
            </p>
          )}
        </section>
      ))}
      {!data.materials.length && <p>当前没有可获取的材料。</p>}
      <a href="/workspace/classes">返回学习班级</a>
    </main>
  );
}
