import { DownloadPanel } from "./download-panel";
import type { DownloadPanelData } from "@zhiqiranxyz/core/courses/downloads";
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
            offlineNotes: [],
            checkpointRequirements: [],
          });
        if (r.status >= 400 && r.status < 500) setFailed(null);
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
          offlineNotes: [],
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
              {s.opened && (
                <p>
                  <a
                    href={
                      "/teach/classes/" +
                      current.classId +
                      "/sessions/" +
                      s.id +
                      "/presenter"
                    }
                  >
                    打开教师个人演示与投屏
                  </a>
                </p>
              )}
              <button
                disabled={!s.opened}
                onClick={() =>
                  void send({ ...base(), action: "close", sessionId: s.id })
                }
              >
                停止本课次后续访问
              </button>
              {(current.checkpointRequirements ?? [])
                .filter((r) => r.sessionId === s.id)
                .map((r) => (
                  <form
                    key={r.checkpointKey}
                    onSubmit={(event) => {
                      event.preventDefault();
                      const f = new FormData(event.currentTarget);
                      void send({
                        ...base(),
                        action: "record_checkpoint",
                        sessionId: s.id,
                        checkpointKey: r.checkpointKey,
                        enrollmentId: String(f.get("enrollmentId")),
                        fileName: String(f.get("fileName")),
                        fileSha256: String(f.get("fileSha256")),
                        attested: true,
                      });
                    }}
                  >
                    <h4>{r.label}</h4>
                    <p>
                      只登记教师核对的已保存文件，不上传正文、不计成绩。登记后仍须另行确认发放。
                    </p>
                    <label>
                      核对学员
                      <select name="enrollmentId" required>
                        {r.participants.map((p) => (
                          <option key={p.enrollmentId} value={p.enrollmentId}>
                            {p.userId} · {p.saved ? "已核对" : "待核对"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      已保存文件名
                      <input name="fileName" required maxLength={160} />
                    </label>
                    <label>
                      文件 SHA256
                      <input
                        name="fileSha256"
                        required
                        pattern="[a-f0-9]{64}"
                      />
                    </label>
                    <label>
                      <input type="checkbox" required />
                      我已核对该学员保存的文件与本环节要求
                    </label>
                    <button disabled={!s.opened || !r.participants.length}>
                      登记教师核对记录
                    </button>
                  </form>
                ))}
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
                    disabled={
                      !s.opened ||
                      (current.checkpointRequirements ?? []).some(
                        (r) =>
                          r.sessionId === s.id &&
                          r.stageKey === stage &&
                          (!r.participants.length ||
                            r.participants.some((p) => !p.saved)),
                      )
                    }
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
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const bindingIds = [
                    ...new Set([
                      ...form.getAll("bindingId").map(String),
                      ...String(form.get("historicalIds") ?? "")
                        .split(/[\s,，]+/)
                        .filter(Boolean),
                    ]),
                  ];
                  if (!bindingIds.length || form.get("attested") !== "on") {
                    setError("请选择或填写资料编号，并确认仅补记事实。");
                    return;
                  }
                  try {
                    void send({
                      ...base(),
                      action: "record_offline",
                      sessionId: s.id,
                      bindingIds,
                      occurredAt: new Date(
                        String(form.get("occurredAt")),
                      ).toISOString(),
                      note: String(form.get("note")),
                      attested: true,
                    });
                  } catch {
                    setError("请填写实际发放时间、说明并选择资料。");
                  }
                }}
              >
                <h4>线下发放补记 · {s.title}</h4>
                <p>
                  仅保存教师自述事实，不证明当时许可，不创建或恢复线上开放、下载许可。
                </p>
                {bindings.map((b) => (
                  <label key={b.id}>
                    <input type="checkbox" name="bindingId" value={b.id} />
                    {b.title}（{b.purpose}，编号 {b.id}）
                  </label>
                ))}
                <label>
                  原线下清单资料编号（当前列表无此项时填写，逗号分隔）
                  <input name="historicalIds" maxLength={2000} />
                </label>
                <label>
                  实际线下发放时间
                  <input name="occurredAt" type="datetime-local" required />
                </label>
                <label>
                  过程说明
                  <textarea name="note" required maxLength={1000} />
                </label>
                <label>
                  <input name="attested" type="checkbox" required />
                  确认仅补记实际发生的线下发放，许可仍独立核验
                </label>
                <button>保存线下事实</button>
              </form>
            </section>
          );
        })}
      </fieldset>
      <h3>线下发放事实（不产生许可）</h3>
      <ul>
        {(current.offlineNotes ?? []).map((n) => (
          <li key={n.id}>
            {n.actorId} · {n.sessionId} · 实际发放 {n.occurredAt} · 补记{" "}
            {n.recordedAt} · 资料 {n.bindingIds.join("、")} · {n.note}
          </li>
        ))}
      </ul>
      <h3>线上操作记录</h3>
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
export function SessionMaterialList({
  data,
  refresh,
}: {
  data: SessionMaterials & { delivery?: DownloadPanelData };
  refresh?: () => Promise<unknown>;
}) {
  const [checking, setChecking] = useState(false),
    [failed, setFailed] = useState(false);
  async function update() {
    setChecking(true);
    setFailed(false);
    try {
      await refresh?.();
      setChecking(false);
    } catch {
      setFailed(true);
    }
  }
  if (checking)
    return (
      <main role="status">
        {failed ? "无法确认当前许可，旧材料已隐藏。" : "正在重新核验当前材料…"}
        {failed && <button onClick={() => void update()}>重试刷新</button>}
      </main>
    );
  return (
    <main>
      <h1>
        {data.classTitle} · {data.sessionTitle}
      </h1>
      <p>
        当前内容 {data.currentDigest}
        ；刷新时重新检查课程、成员、课次、发放及下载许可。
      </p>
      {data.delivery && (
        <p>
          <a
            href={
              "/learn/courses/" +
              data.subjectId +
              "?" +
              new URLSearchParams({
                context: JSON.stringify(data.delivery.context),
              })
            }
          >
            阅读本课目录、实训与项目续作
          </a>
        </p>
      )}
      {data.delivery &&
        data.materials.some(
          (m) => m.kind === "content" && m.purpose === "read",
        ) &&
        "enrollmentId" in data.delivery.context && (
          <p>
            <a
              href={
                "/workspace/attempts?" +
                new URLSearchParams({
                  offlineSubject: data.subjectId,
                  offlineEnrollment: data.delivery.context.enrollmentId,
                  offlineSession: data.sessionId,
                })
              }
            >
              开始本人课次尝试
            </a>
          </p>
        )}
      {refresh && <button onClick={() => void update()}>刷新当前材料</button>}
      {data.materials.map((m) => (
        <section key={m.bindingId}>
          <h2>{m.title}</h2>
          {m.kind === "content" ? (
            <SafeMarkdown source={m.body ?? ""} />
          ) : (
            <p>
              {m.mime} · 用途 {m.purpose} ·
              下载许可已确认；文件入口见当前材料下载清单。
            </p>
          )}
        </section>
      ))}
      {data.delivery && (
        <DownloadPanel data={data.delivery} surface="learner" />
      )}
      {!data.materials.length && <p>当前没有可获取的材料。</p>}
      <a href="/workspace/classes">返回学习班级</a>
    </main>
  );
}
