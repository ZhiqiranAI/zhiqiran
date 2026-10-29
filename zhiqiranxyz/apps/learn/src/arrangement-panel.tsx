import { useState } from "react";
import {
  orderedNodes,
  type ArrangementOperation,
} from "@zhiqiranxyz/core/courses/arrangement";
import type { ManagementCourseDTO } from "@zhiqiranxyz/core/courses";
export function ArrangementPanel({
  draft,
  csrfToken,
  canEdit,
  unsaved,
  onSaved,
}: {
  draft: ManagementCourseDTO;
  csrfToken: string;
  canEdit: boolean;
  unsaved: boolean;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function edit(operation: ArrangementOperation) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/manage/courses/${encodeURIComponent(draft.course.subject.id)}/arrangement`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            expectedDigest: draft.draftDigest,
            operation,
          }),
        },
      );
      if (!response.ok) {
        setMessage(
          response.status === 409
            ? "工作稿已变化，请重新读取后编辑。"
            : "无法保存，请检查目录层级、稳定引用与编辑职责。",
        );
        return;
      }
      await onSaved();
    } catch {
      setMessage("无法确认保存结果，请重新读取工作稿。");
    } finally {
      setBusy(false);
    }
  }
  const nodes = orderedNodes(draft.course);
  return (
    <section aria-label="章节编排">
      <h2>章节编排</h2>
      <p>
        操作只保存工作稿，须重新审核发布后统一生效。移除目录引用会保留课节母稿和稳定块
        ID。
      </p>
      <p role="status" aria-label="编排操作状态">
        {message}
      </p>
      <fieldset disabled={busy || !canEdit || unsaved}>
        <legend>添加章节或分组</legend>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void edit({
              action: "add",
              title: String(f.get("title")),
              code: String(f.get("code")),
              lessonId: String(f.get("lesson")) || null,
              parentId: String(f.get("parent")) || null,
              audience: f.get("audience") === "teacher" ? "teacher" : "learner",
            });
          }}
        >
          <label>
            新章节标题
            <input name="title" required />
          </label>
          <label>
            新章节编号
            <input name="code" required />
          </label>
          <label>
            引用课节
            <select name="lesson">
              <option value="">只建分组</option>
              {draft.course.lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} {l.title} · {l.id}
                </option>
              ))}
            </select>
          </label>
          <label>
            所属分组
            <select name="parent">
              <option value="">顶层</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            目录受众
            <select name="audience">
              <option value="learner">学员目录</option>
              <option value="teacher">教师目录</option>
            </select>
          </label>
          <button>添加目录引用</button>
        </form>
      </fieldset>
      {nodes.map((n) => (
        <fieldset key={n.id} disabled={busy || !canEdit || unsaved}>
          <legend>
            {n.code} {n.title} {n.hidden ? "（隐藏）" : ""}
          </legend>
          <p>
            稳定 ID：{n.id}；
            {n.lessonId
              ? `同一课节被 ${nodes.filter((x) => x.lessonId === n.lessonId).length} 处目录引用`
              : "分组"}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void edit({
                action: "rename",
                nodeId: n.id,
                title: String(f.get("title")),
                code: String(f.get("code")),
              });
            }}
          >
            <label>
              标题
              <input
                aria-label={`${n.id} 标题`}
                name="title"
                defaultValue={n.title}
                required
              />
            </label>
            <label>
              编号
              <input name="code" defaultValue={n.code} required />
            </label>
            <button>保存名称 {n.code}</button>
          </form>
          <button
            onClick={() =>
              void edit({ action: "move", nodeId: n.id, direction: "up" })
            }
          >
            上移 {n.code}
          </button>
          <button
            onClick={() =>
              void edit({ action: "move", nodeId: n.id, direction: "down" })
            }
          >
            下移 {n.code}
          </button>
          <button
            onClick={() =>
              void edit({
                action: "visibility",
                nodeId: n.id,
                hidden: !n.hidden,
              })
            }
          >
            {n.hidden ? "恢复显示" : "隐藏"} {n.code}
          </button>
          <button onClick={() => void edit({ action: "remove", nodeId: n.id })}>
            移除目录引用 {n.code}
          </button>
          <label>
            移动到分组
            <select
              aria-label={`${n.id} 所属分组`}
              value={n.parentId ?? ""}
              onChange={(e) =>
                void edit({
                  action: "reparent",
                  nodeId: n.id,
                  parentId: e.target.value || null,
                })
              }
            >
              <option value="">顶层</option>
              {nodes
                .filter((x) => x.id !== n.id)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
            </select>
          </label>
        </fieldset>
      ))}
      {draft.course.lessons.map((l) => (
        <fieldset key={l.id} disabled={busy || !canEdit || unsaved}>
          <legend>{l.code} 必需依赖</legend>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                ids = (key: string) =>
                  String(f.get(key) ?? "")
                    .split(/\s+/)
                    .filter(Boolean);
              void edit({
                action: "requirements",
                lessonId: l.id,
                lessons: ids("lessons"),
                assets: ids("assets"),
              });
            }}
          >
            <label>
              依赖课节 ID（逐行）
              <textarea
                aria-label={`${l.id} 依赖课节`}
                name="lessons"
                defaultValue={l.requirements?.lessons.join("\n") ?? ""}
              />
            </label>
            <label>
              必需输入文件 ID（逐行）
              <textarea
                aria-label={`${l.id} 必需输入`}
                name="assets"
                defaultValue={l.requirements?.assets.join("\n") ?? ""}
              />
            </label>
            <button>保存必需依赖 {l.code}</button>
          </form>
        </fieldset>
      ))}
      {unsaved && <p>请先保存或重新读取 JSON 编辑区，再使用编排操作。</p>}
    </section>
  );
}
