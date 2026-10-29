import { useState } from "react";
import type { ManagementCourseDTO } from "@zhiqiranxyz/core/courses";
import type { ManagementIndex } from "./server/courses.server";
import { SafeMarkdown } from "./content/safe-markdown";
export function CourseManager({
  data,
}: {
  data: ManagementIndex & { csrfToken: string };
}) {
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState<ManagementCourseDTO | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load(id: string) {
    setMessage("");
    setDraft(null);
    setInput("");
    try {
      const response = await fetch(
        `/api/manage/courses/${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.code ?? "READ_FAILED");
      setDraft(body.data);
      setInput(JSON.stringify(body.data.course, null, 2));
    } catch {
      setMessage("读取失败，请确认当前职责授权后重试。");
    }
  }
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const course = JSON.parse(input);
      const response = await fetch("/api/manage/courses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": data.csrfToken,
        },
        body: JSON.stringify({
          course,
          expectedDigest:
            draft && draft.course.subject.id === course.subject?.id
              ? draft.draftDigest
              : null,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setMessage(
          body.error?.code === "DATA_CONFLICT"
            ? "工作稿已变化，请重新读取后合并修改。"
            : "导入失败，请检查格式、原稿分类及当前编辑权限。",
        );
        return;
      }
      await load(body.data.subjectId);
      setMessage("工作稿已保存，尚未审核或发布。");
    } catch {
      setMessage("无法导入，请提供有效课程 JSON。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <h1>课程工作稿</h1>
      <p>导入仅保存工作稿。教学验证与网站发布独立记录，当前不提供发布操作。</p>
      <nav>
        {data.subjects.map((s) => (
          <button key={s.id} type="button" onClick={() => void load(s.id)}>
            {s.title} · 读取工作稿
          </button>
        ))}
      </nav>
      {data.canCreate && <p>你可通过配置创建新课程；新课程默认为未发布。</p>}
      <label>
        导入课程 JSON 文件
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) {
              if (file.size > 2_000_000) {
                setMessage("文件过大");
                return;
              }
              setInput(await file.text());
            }
          }}
        />
      </label>
      <label>
        课程配置
        <textarea
          aria-label="课程配置"
          rows={16}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          style={{ width: "100%" }}
        />
      </label>
      <button
        type="button"
        disabled={busy || !input}
        onClick={() => void save()}
      >
        保存工作稿
      </button>
      <p role="status">{message}</p>
      {draft && (
        <section>
          <h2>{draft.course.subject.title} · 管理预览</h2>
          <p>
            编辑：{draft.course.editorialState}；教学验证：
            {draft.course.teachingCheck.state}；网站：草稿
          </p>
          {draft.course.nodes.map((node) => (
            <article key={node.id} id={node.id}>
              <h3>
                {node.code} {node.title} {node.hidden ? "（隐藏）" : ""}
              </h3>
              <p>稳定章节 ID：{node.id}</p>
              {draft.course.lessons
                .filter((l) => l.id === node.lessonId)
                .map((lesson) => (
                  <section key={lesson.id}>
                    <p>课节形式：{lesson.format}</p>
                    {lesson.blocks.map((block) => (
                      <section key={block.id} id={block.id}>
                        <h4>
                          {block.title} · {block.audience}
                        </h4>
                        <p>
                          稳定块 ID：{block.id} · {block.release}
                        </p>
                        <SafeMarkdown source={block.markdown} />
                        {block.assetId && <p>媒体尚未开放播放</p>}
                      </section>
                    ))}
                  </section>
                ))}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
