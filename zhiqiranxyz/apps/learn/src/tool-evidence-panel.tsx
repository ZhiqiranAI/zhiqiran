import { useEffect, useRef, useState } from "react";
import {
  evidenceSlots,
  type Artifact,
  type EvidenceSlot,
} from "../../../packages/tool-contracts/src/evidence";
import type { ReviewFeedback } from "../../../packages/core/src/courses/reviews";
import { compareEvidence, compareText } from "./evidence-comparison";

type Practice = {
  kind: "retest" | "transfer";
  state: "missing" | "available";
  attemptId?: string;
  text?: string;
  sourceText?: string;
  assistance?: Comparison["assistance"];
  feedback?: ReviewFeedback[];
  conditionsChanged?: boolean;
  historical?: boolean;
};
type Comparison = {
  practice?: Practice[];
  items: {
    slot: EvidenceSlot;
    state: "missing" | "available";
    artifact?: Artifact;
  }[];
  conditionDigest: string;
  assistance: {
    aiUsed?: boolean;
    toolsUsed?: string;
    helpNotes?: string;
    sourceKind?: string;
    elapsedMinutes?: number;
  };
};
const labels = {
  first: "首版",
  revision: "修订",
  retest: "复测",
  transfer: "迁移",
};

export function ToolEvidencePanel({
  attemptId,
  mentor = false,
  revision,
  csrf,
  onConfirmed,
}: {
  attemptId: string;
  mentor?: boolean;
  revision?: number;
  csrf?: string;
  onConfirmed?: () => Promise<void>;
}) {
  const path =
    (mentor ? "/api/mentor/reviews/" : "/api/personal/attempts/") + attemptId;
  const [view, setView] = useState<Comparison | null>(null);
  const [notice, setNotice] = useState("");
  const [raw, setRaw] = useState("");
  const [slot, setSlot] = useState<"first" | "revision">("first");
  const [agreed, setAgreed] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    const clear = () => {
      pending.current?.abort();
      setView(null);
    };
    window.addEventListener("blur", clear);
    return () => {
      pending.current?.abort();
      window.removeEventListener("blur", clear);
    };
  }, []);
  async function run(save = false) {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setView(null);
    setNotice("");
    try {
      if (save) {
        const response = await fetch(path, {
          method: "POST",
          signal: request.signal,
          headers: {
            "content-type": "application/json",
            "x-csrf-token": csrf!,
          },
          body: JSON.stringify({
            action: "confirm_artifact",
            expectedRevision: revision,
            confirmed: true,
            slot,
            ref: JSON.parse(raw),
          }),
        });
        if (!response.ok) throw Error();
        await onConfirmed?.();
        setRaw("");
        setAgreed(false);
      }
      const response = await fetch(path + "?evidence=1", {
        signal: request.signal,
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const { data } = await response.json();
      if (!request.signal.aborted) setView(data);
    } catch {
      if (!request.signal.aborted)
        setNotice("无法核对当前引用。请重新查询权限、成果版本和草稿修订。");
    }
  }
  const item = (slot: EvidenceSlot) => {
    const artifact = view?.items.find((x) => x.slot === slot)?.artifact;
    return artifact && view
      ? { artifact, learningConditions: view.conditionDigest }
      : undefined;
  };
  return (
    <section aria-label="工具成果比较">
      <h3>工具成果比较</h3>
      <button type="button" onClick={() => void run()}>
        核对固定引用
      </button>
      {notice && <p role="status">{notice}</p>}
      {revision !== undefined && (
        <fieldset>
          <legend>确认固定工具版本</legend>
          <label>
            成果阶段{" "}
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as typeof slot)}
            >
              <option value="first">首版</option>
              <option value="revision">修订</option>
            </select>
          </label>
          <label>
            工具成果引用{" "}
            <textarea
              value={raw}
              maxLength={1024}
              onChange={(e) => setRaw(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            确认关联此版本到当前草稿，提交后纳入导师复核范围
          </label>
          <button
            type="button"
            disabled={!agreed || !raw.trim()}
            onClick={() => void run(true)}
          >
            确认关联
          </button>
        </fieldset>
      )}
      {view && (
        <>
          <p>
            条件摘要 {view.conditionDigest.slice(0, 12)} · 辅助声明{" "}
            {view.assistance?.aiUsed ? "使用 AI" : "未声明使用 AI"}{" "}
            {view.assistance?.toolsUsed} {view.assistance?.helpNotes}{" "}
            {view.assistance?.elapsedMinutes != null
              ? view.assistance.elapsedMinutes + " 分钟"
              : ""}
          </p>
          {evidenceSlots.map((slot) => {
            const practice = view.practice?.find((p) => p.kind === slot);
            if (practice) {
              const diff = compareText(practice.sourceText ?? "", practice.text ?? "");
              return (
              <section key={slot} aria-label={labels[slot]}>
                <h4>{labels[slot]}</h4>
                {practice.state === "missing" ? <p>缺失或当前不可访问</p> : <>
                  <p>本人提交 {practice.attemptId}</p>
                  {practice.historical && <p>原计划已变化，保留历史成果。</p>}
                  <pre aria-label="原尝试">{practice.sourceText}</pre>
                  <pre aria-label="本次成果">{practice.text}</pre>
                  {diff.state === "changed" && <p>文本从第 {diff.line} 行起有差异。</p>}
                  <p>{practice.conditionsChanged ? "评价或材料条件有变化，仅并列核对。" : "并列核对实际成果，评价以有效反馈为准。"}</p>
                  <p>辅助声明 {practice.assistance?.toolsUsed} {practice.assistance?.helpNotes}</p>
                  {practice.feedback?.map((f) => <p key={f.id}>{f.valid ? "有效反馈" : "历史反馈"} · {f.publicFeedback}</p>)}
                </>}
              </section>
            );
            }
            const current = item(slot);
            const comparison =
              slot === "first"
                ? undefined
                : compareEvidence(item("first"), current);
            return (
              <section key={slot} aria-label={labels[slot]}>
                <h4>{labels[slot]}</h4>
                {current ? (
                  <>
                    <p>
                      {current.artifact.ref.toolId} · 运行{" "}
                      {current.artifact.ref.runId} · 版本{" "}
                      {current.artifact.ref.version}
                    </p>
                    <pre>{current.artifact.content}</pre>
                  </>
                ) : (
                  <p>缺失或当前不可访问</p>
                )}
                {comparison?.state === "incomparable" && (
                  <p>来源、格式或评价条件不同，仅并列核对。</p>
                )}
                {comparison?.state === "equal" && <p>内容一致。</p>}
                {comparison?.state === "changed" && (
                  <>
                    <p>从第 {comparison.line} 行开始的差异</p>
                    <pre aria-label="原文差异">
                      {comparison.before.join("\n")}
                    </pre>
                    <pre aria-label="新版本差异">
                      {comparison.after.join("\n")}
                    </pre>
                  </>
                )}
              </section>
            );
          })}
        </>
      )}
    </section>
  );
}
