import { useState } from "react";
import type { StudyVideoManagement, VideoCommand, VideoPart } from "../../../packages/core/src/courses/study-video";

const parts = [
  { id: "video", label: "视频", accept: "video/webm,video/mp4", fallback: "video/webm" },
  { id: "caption", label: "WebVTT 字幕", accept: ".vtt", fallback: "text/vtt" },
  { id: "poster", label: "封面", accept: "image/png,image/jpeg", fallback: "image/png" },
] as const;

function partUrl(base: string, version: string, part: VideoPart) {
  return base + "?" + new URLSearchParams({ media: version, part });
}

export function StudyVideoManager({ data, base, csrf, refresh }: {
  data: StudyVideoManagement;
  base: string;
  csrf: string;
  refresh: () => Promise<void>;
}) {
  const [selection, setSelection] = useState(data.lessons[0]?.id ?? "");
  const [selectedVersion, setSelectedVersion] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<VideoCommand | null>(null);
  const versions = data.versions.filter((v) => v.lessonId === selection);
  const version = versions.find((v) => v.id === selectedVersion);
  const history = data.history.filter((item) => item.lessonId === selection);
  const current = history[0];
  async function perform(request: () => Promise<Response>, success: string) {
    setBusy(true);
    try {
      const response = await request();
      await refresh();
      if (response.ok) {
        setPending(null);
        setNotice(success);
      } else {
        if (response.status < 500) setPending(null);
        setNotice(response.status === 403 ? "当前账号没有这项媒体权限。"
          : response.status === 409 ? "媒体状态或课节修订已变化，请核对当前记录。"
          : response.status === 400 ? "文件格式、时长或审核资料未通过校验。"
          : "结果尚未确认，请核对记录后确认原请求。");
      }
    } catch {
      setNotice("请求结果尚未确认，请刷新核对后再继续。");
    } finally {
      setBusy(false);
    }
  }
  function command(body: VideoCommand, message: string) {
    setPending(body);
    return perform(() => fetch(base, {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json", "x-csrf-token": csrf },
      body: JSON.stringify(body),
    }), message);
  }
  function upload(file: File, versionId: string, part: typeof parts[number]) {
    return perform(() => fetch(partUrl(base, versionId, part.id), {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": part.id === "caption" ? part.fallback : file.type || part.fallback, "x-csrf-token": csrf },
      body: file,
    }), part.label + "已上传。");
  }
  if (!data.lessons.length) return null;
  return (
    <section aria-label="图文课视频管理">
      <h2>图文课视频</h2>
      <p>视频通过独立审核后可挂接。图文、阅读进度和既有作答保留。补充视频只记本设备播放位置。</p>
      <label>图文课节
        <select value={selection} disabled={busy || !!pending} onChange={(e) => {
          setSelection(e.target.value);
          setSelectedVersion("");
          setNotice("");
        }}>
          {data.lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}
        </select>
      </label>
      <p>当前修订 {current?.revision ?? 0} · {
        versions.find((v) => v.id === current?.versionId && v.state === "approved")?.id ?? "图文可用"
      }</p>
      <fieldset disabled={busy || !!pending}>
        <legend>媒体版本</legend>
        {data.canEdit && <button type="button" onClick={() => {
          const versionId = crypto.randomUUID();
          setSelectedVersion(versionId);
          void command({ action: "create", lessonId: selection, versionId }, "草稿已创建，可逐项上传。");
        }}>新建视频草稿</button>}
        <label>选择版本
          <select value={selectedVersion} onChange={(e) => setSelectedVersion(e.target.value)}>
            <option value="">请选择</option>
            {versions.map((v) => <option value={v.id} key={v.id}>{v.id} · {({
              draft: "草稿", submitted: "待审核", approved: "已审核", rejected: "退回", withdrawn: "已撤回",
            })[v.state]}</option>)}
          </select>
        </label>
        {version?.state === "draft" && version.uploadedByMe && data.canEdit && (
          <>
            {parts.map((part) => version.parts[part.id]
              ? <p key={part.id}>{part.label}已上传 · {version.parts[part.id]?.size} 字节</p>
              : <label key={part.id}>{part.label}
                <input type="file" accept={part.accept} onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void upload(file, version.id, part);
                }} />
              </label>)}
            <button type="button" disabled={parts.some((part) => !version.parts[part.id])} onClick={() =>
              void command({ action: "submit", versionId: version.id }, "已提交独立审核。")
            }>提交审核</button>
          </>
        )}
        {version && !["draft", "withdrawn"].includes(version.state) && <MediaPreview key={version.id} version={version} base={base}
          canReview={data.canReview && !version.uploadedByMe} command={command} />}
        {version?.state === "approved" && data.canEdit && version.id !== current?.versionId && (
          <button type="button" onClick={() => void command({
            action: "attach", lessonId: selection, versionId: version.id,
            expectedRevision: current?.revision ?? 0, requestId: crypto.randomUUID(),
          }, "媒体修订已生效。")}>{current?.versionId ? "替换当前视频" : "挂接到课节"}</button>
        )}
      </fieldset>
      {data.canEdit && history.length > 0 && (
        <details>
          <summary>挂接历史与回退</summary>
          <ul>
            {history.map((edit) => (
              <li key={edit.revision}>
                修订 {edit.revision} · {edit.versionId ?? "图文"}
                {edit !== current && (edit.versionId === null || versions.some((v) => v.id === edit.versionId && v.state === "approved"))
                  && <button type="button" disabled={busy || !!pending} onClick={() => void command({
                    action: "rollback", lessonId: selection, expectedRevision: current.revision,
                    targetRevision: edit.revision, requestId: crypto.randomUUID(),
                  }, "已回退并生成新修订。")}>回退至修订 {edit.revision}</button>}
              </li>
            ))}
          </ul>
          <button type="button" disabled={busy || !!pending || current.versionId === null} onClick={() => void command({
            action: "rollback", lessonId: selection, expectedRevision: current.revision,
            targetRevision: 0, requestId: crypto.randomUUID(),
          }, "已回退为图文。")}>回退为图文</button>
        </details>
      )}
      {pending && <button type="button" disabled={busy} onClick={() => void command(pending, "已确认原请求。")}>确认原媒体请求</button>}
      <button type="button" disabled={busy} onClick={() => void refresh()}>刷新媒体状态</button>
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
function MediaPreview({ version, base, canReview, command }: {
  version: StudyVideoManagement["versions"][number];
  base: string;
  canReview: boolean;
  command: (body: VideoCommand, message: string) => Promise<void>;
}) {
  const [duration, setDuration] = useState<number | null>(null);
  const [evidence, setEvidence] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  return (
    <section aria-label="媒体复核">
      <video aria-label="审核视频预览" preload="metadata" controls
        src={partUrl(base, version.id, "video")} poster={partUrl(base, version.id, "poster")}
        onLoadedMetadata={(event) => {
          const ms = Math.round(event.currentTarget.duration * 1000);
          setDuration(Number.isFinite(ms) && ms > 0 && ms <= 3600000 ? ms : null);
        }} onError={() => { setDuration(null); setConfirmed(false); }}>
        <track kind="subtitles" srcLang="zh" label="中文字幕" src={partUrl(base, version.id, "caption")} default />
      </video>
      {version.evidence && <p>审核记录：{version.evidence}</p>}
      {canReview && version.state === "submitted" && (
        <>
          <p>浏览器读取时长 {duration === null ? "待确认" : duration + " 毫秒"}</p>
          <label>审核记录<textarea maxLength={1000} value={evidence} onChange={(e) => setEvidence(e.target.value)} /></label>
          <label><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            已核对实际播放、字幕、封面、内容和使用权限
          </label>
          <button type="button" disabled={!confirmed || !duration || !evidence.trim()} onClick={() => void command({
            action: "review", versionId: version.id, approved: true, durationMs: duration, evidence,
          }, "审核通过，可由编辑挂接。")}>审核通过</button>
          <button type="button" disabled={!evidence.trim()} onClick={() => void command({
            action: "review", versionId: version.id, approved: false, durationMs: null, evidence,
          }, "已退回。")}>退回媒体</button>
        </>
      )}
      {canReview && version.state === "approved" && (
        <button type="button" onClick={() => {
          if (window.confirm("撤回后，所有使用该版本的播放链接将失效。")) {
            void command({ action: "withdraw", versionId: version.id }, "媒体已撤回，图文仍可学习。");
          }
        }}>撤回媒体授权</button>
      )}
    </section>
  );
}
