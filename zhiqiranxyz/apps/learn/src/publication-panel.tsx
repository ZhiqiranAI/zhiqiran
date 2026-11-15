import { useEffect, useState, useRef } from "react";
import type {
  ManagementCourseDTO,
  LearnerCourseDTO,
  Course,
} from "@zhiqiranxyz/core/courses";
import type {
  PublicationContext,
  PublicationAction,
  PublishCandidate,
} from "@zhiqiranxyz/core/courses/publishing";
import { SafeMarkdown } from "./content/safe-markdown";
export function PublicationPanel({
  draft,
  csrfToken,
  unsaved,
}: {
  draft: ManagementCourseDTO;
  csrfToken: string;
  unsaved: boolean;
}) {
  const [context, setContext] = useState<PublicationContext | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [plan, setPlan] = useState("");
  const [evidence, setEvidence] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const previewGeneration = useRef(0);
  const [preview, setPreview] = useState<Course | LearnerCourseDTO | null>(
    null,
  );
  const url = `/api/manage/courses/${encodeURIComponent(draft.course.subject.id)}/publication`;
  async function read(id?: string) {
    const response = await fetch(url, { cache: "no-store" });
    const body = await response.json();
    if (
      !response.ok ||
      !Array.isArray(body.data?.candidates) ||
      !Array.isArray(body.data?.offerings)
    )
      throw new Error("PUBLICATION_UNAVAILABLE");
    const value: PublicationContext = body.data;
    setContext(value);
    setSelected(
      id ?? value.candidates.find((c) => c.state === "prepared")?.id ?? null,
    );
    return value;
  }
  useEffect(() => {
    let active = true;
    void fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json();
        if (
          !r.ok ||
          !Array.isArray(body.data?.candidates) ||
          !Array.isArray(body.data?.offerings)
        )
          throw new Error();
        if (!active) return;
        const value: PublicationContext = body.data;
        setContext(value);
        setSelected(
          value.candidates.find((c) => c.state === "prepared")?.id ?? null,
        );
        setPlan(
          JSON.stringify(
            {
              target: "trial",
              releaseScope: "L2-self-paced-online",
              offeringIds: value.offerings
                .filter((o) => o.mode === "self_paced_online")
                .map((o) => o.id),
              trialUsers: [],
              trialUntil: new Date(Date.now() + 86400000).toISOString(),
              artifacts: [],
            },
            null,
            2,
          ),
        );
      })
      .catch(() => {
        if (active) setMessage("发布工作台读取失败，请重新读取工作稿。");
      });
    return () => {
      active = false;
      previewGeneration.current++;
    };
  }, [url]);
  async function act(action: PublicationAction) {
    previewGeneration.current++;
    setPreview(null);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(action),
      });
      const body = await response.json();
      if (!response.ok) {
        setMessage(
          response.status === 409
            ? "候选、工作稿或审核状态已变化，请重新准备并复核。"
            : "操作未完成，请检查职责、审核、受众及同候选验收记录。",
        );
        return;
      }
      setPreview(null);
      await read(body.data.candidateId ?? selected ?? undefined);
      setMessage(
        action.action === "publish"
          ? "已提交当前内容；后续读取按当前受众重新鉴权。"
          : action.action === "prepare"
            ? "候选已固定，请先预览该候选，再分别审核。"
            : "候选审核已记录，当前内容尚未改变。",
      );
    } catch {
      setMessage("无法确认操作结果，请重新读取工作稿及发布状态后再操作。");
    } finally {
      setBusy(false);
    }
  }
  async function show(candidate: PublishCandidate, view: string) {
    const generation = ++previewGeneration.current;
    setPreview(null);
    setMessage("");
    try {
      const response = await fetch(
        `${url}?${new URLSearchParams({ candidateId: candidate.id, candidateDigest: candidate.candidateDigest, view })}`,
        { cache: "no-store" },
      );
      const body = await response.json();
      if (!response.ok) throw new Error();
      if (generation === previewGeneration.current)
        setPreview(body.data.course ?? body.data.preview);
    } catch {
      if (generation === previewGeneration.current)
        setMessage("该固定候选已失效或无预览权限，请重新准备。");
    }
  }
  const candidate = context?.candidates.find((c) => c.id === selected);
  const prepared = candidate?.state === "prepared";
  return (
    <section aria-label="审核与发布">
      <h2>审核与发布</h2>
      <p>
        工作稿编辑、教学验证与网站发布独立记录。试用只面向已登记的内部测试账号；正式启用须独立登记同候选验收记录。
      </p>
      <p role="status" aria-label="发布操作状态">
        {message}
      </p>
      {context && (
        <>
          <p>
            网站发布状态：{context.siteState} · 当前摘要：
            {context.currentDigest}
          </p>
          <details>
            <summary>已登记的开课与固定产物</summary>
            <pre>
              {JSON.stringify(
                { offerings: context.offerings, assets: context.assets },
                null,
                2,
              )}
            </pre>
          </details>
          {context.canPrepare && (
            <>
              <label>
                发布配置 JSON
                <textarea
                  aria-label="发布配置 JSON"
                  rows={12}
                  value={plan}
                  onChange={(e) => {
                    setPlan(e.target.value);
                    previewGeneration.current++;
                    setSelected(null);
                    setPreview(null);
                  }}
                  style={{ width: "100%" }}
                />
              </label>
              <button
                disabled={
                  busy ||
                  unsaved ||
                  draft.course.editorialState !== "review_ready"
                }
                onClick={() => {
                  try {
                    void act({
                      action: "prepare",
                      expectedDraftDigest: draft.draftDigest,
                      expectedCurrentDigest: context.currentDigest,
                      plan: JSON.parse(plan),
                    });
                  } catch {
                    setMessage("发布配置必须是有效 JSON。");
                  }
                }}
              >
                准备固定候选
              </button>
              <p>
                须先保存 review_ready
                工作稿；配置只引用已登记开课和私有产物。教学标记不能替代审核凭据。
              </p>
            </>
          )}
          <label>
            已准备候选
            <select
              aria-label="已准备候选"
              value={selected ?? ""}
              onChange={(e) => {
                previewGeneration.current++;
                setSelected(e.target.value || null);
                setPreview(null);
              }}
            >
              <option value="">请选择</option>
              {context.candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} · {c.state}
                </option>
              ))}
            </select>
          </label>
          {candidate && (
            <>
              <p>
                候选摘要：{candidate.candidateDigest} · 目标：
                {candidate.plan.target} · 审核序号：{candidate.reviewRevision}
              </p>
              <p>发布 nonce：{candidate.publishNonce}</p>
              <button
                disabled={!prepared || busy}
                onClick={() => void show(candidate, "management")}
              >
                管理固定候选预览
              </button>
              <button
                disabled={!prepared || busy}
                onClick={() => void show(candidate, "learner")}
              >
                学员候选视角
              </button>
              <button
                disabled={!prepared || busy}
                onClick={() => void show(candidate, "teacher")}
              >
                教师候选视角
              </button>
              <details>
                <summary>本候选固定配置</summary>
                <pre>{JSON.stringify(candidate.plan, null, 2)}</pre>
              </details>
              <label>
                审核证据引用
                <input
                  aria-label="审核证据引用"
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                />
              </label>
              {(["content", "safety", "teaching"] as const).map((kind) => (
                <div key={kind}>
                  <p>
                    {kind}审核：
                    {candidate.reviews.find((r) => r.kind === kind)?.approved
                      ? "已批准"
                      : "待审核或未批准"}
                  </p>
                  {context.capabilities.includes(kind + "_review") && (
                    <>
                      <button
                        disabled={!prepared || busy || !evidence.trim()}
                        onClick={() =>
                          void act({
                            action: "review",
                            candidateId: candidate.id,
                            candidateDigest: candidate.candidateDigest,
                            kind,
                            approved: true,
                            evidence,
                          })
                        }
                      >
                        批准{kind}审核
                      </button>
                      <button
                        disabled={!prepared || busy || !evidence.trim()}
                        onClick={() =>
                          void act({
                            action: "review",
                            candidateId: candidate.id,
                            candidateDigest: candidate.candidateDigest,
                            kind,
                            approved: false,
                            evidence,
                          })
                        }
                      >
                        撤销{kind}审核
                      </button>
                    </>
                  )}
                </div>
              ))}
              {candidate.targets.map((t) => (
                <article key={t.id}>
                  <h3>固定产物 {t.assetId}</h3>
                  <p>
                    {t.audience} / {t.purpose} · {t.required ? "必需" : "可选"}{" "}
                    · {t.approved ? "已批准" : "未批准"}
                  </p>
                  <p>SHA-256：{t.fileSha256}</p>
                  <p>审批指纹：{t.fingerprint}</p>
                  <p>审批 nonce：{t.approvalNonce}</p>
                  {context.capabilities.includes("artifact_review") && (
                    <>
                      <button
                        disabled={!prepared || busy || !evidence.trim()}
                        onClick={() =>
                          void act({
                            action: "artifact-review",
                            candidateId: candidate.id,
                            candidateDigest: candidate.candidateDigest,
                            targetId: t.id,
                            fingerprint: t.fingerprint,
                            approved: true,
                            evidence,
                          })
                        }
                      >
                        批准此候选产物
                      </button>
                      <button
                        disabled={!prepared || busy || !evidence.trim()}
                        onClick={() =>
                          void act({
                            action: "artifact-review",
                            candidateId: candidate.id,
                            candidateDigest: candidate.candidateDigest,
                            targetId: t.id,
                            fingerprint: t.fingerprint,
                            approved: false,
                            evidence,
                          })
                        }
                      >
                        撤销此候选产物
                      </button>
                    </>
                  )}
                </article>
              ))}
              {context.capabilities.includes("publish") && (
                <button
                  disabled={
                    !prepared ||
                    busy ||
                    unsaved ||
                    (candidate.plan.target === "formal" &&
                      !candidate.formalAdmitted)
                  }
                  onClick={() =>
                    void act({
                      action: "publish",
                      candidateId: candidate.id,
                      candidateDigest: candidate.candidateDigest,
                      publishNonce: candidate.publishNonce,
                      expectedDraftDigest: candidate.draftDigest,
                      expectedCurrentDigest: candidate.baseDigest,
                      expectedReviewRevision: candidate.reviewRevision,
                    })
                  }
                >
                  提交
                  {candidate.plan.target === "trial" ? "内部试用" : "正式启用"}
                </button>
              )}
            </>
          )}
        </>
      )}
      {preview && (
        <article aria-label="固定候选正文预览">
          <h3>{preview.subject.title} · 仅管理职责预览</h3>
          {preview.lessons.map((l) => (
            <section key={l.id}>
              <h4>{l.title}</h4>
              {l.blocks.map((b) => (
                <section key={b.id}>
                  <h5>{b.title}</h5>
                  <SafeMarkdown source={b.markdown} />
                </section>
              ))}
            </section>
          ))}
        </article>
      )}
    </section>
  );
}
