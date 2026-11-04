import { CertificationOperationsPanel } from "./certification-feedback";
import type { QuestionImpact } from "../../../packages/core/src/courses/question-blueprint";
import { useState } from "react";
import { useReviewIO } from "./review-io";

type Entry = { id: string; revision: number; state: string; pool: string };
type Detail = Entry & { row: { pool: string }; reviews: { role: string; decision: string }[] };
type Result = { issues?: { row: number; field: string; code: string }[] };
const columns = ["id","type","stem","options","answer","explanation","pointId","pool","difficulty","cognition","source"];

function tableRows(raw: string): unknown[] {
  if (raw.trimStart().startsWith("[")) return JSON.parse(raw);
  const [header, ...rows] = raw.trim().split(/\r?\n/);
  if (header !== columns.join("\t")) throw Error("表头与模板列不一致。");
  return rows.map((row) => {
    const cells = row.split("\t");
    if (cells.length !== columns.length) return null;
    return Object.fromEntries(columns.map((column, index) => {
      const cell = cells[index];
      if (["options","answer","source"].includes(column)) {
        try { return [column, JSON.parse(cell)]; } catch { return [column, null]; }
      }
      return [column, cell];
    }));
  });
}

export function QuestionBankManager({ subjectId, csrf }: { subjectId: string; csrf: string }) {
  const io = useReviewIO(csrf);
  const [list, setList] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [draft, setDraft] = useState("");
  const [batch, setBatch] = useState("");
  const [retirement, setRetirement] = useState("");
  const [reason, setReason] = useState("");
  const [impact, setImpact] = useState<QuestionImpact | null>(null);
  const [blueprintDraft, setBlueprintDraft] = useState("");
  const [blueprint, setBlueprint] = useState<{ revision: number; state: string } | null>(null);
  const [note, setNote] = useState("");
  const [role, setRole] = useState("technical");
  const [issues, setIssues] = useState<Result["issues"]>([]);
  const endpoint = "/api/manage/courses/" + encodeURIComponent(subjectId) + "/prerequisites?questionBank=1";
  async function refresh() {
    setList((await io.read<{ bank: Entry[] }>(endpoint)).bank);
  }
  async function open(id: string) {
    const { bank } = await io.read<{ bank: Detail }>(endpoint + "&id=" + encodeURIComponent(id));
    setSelected(bank);
    setDraft(JSON.stringify(bank.row, null, 2));
  }
  async function write(body: object) {
    const result = await io.write(endpoint, body) as Result;
    setIssues(result.issues ?? []);
    if (!result.issues?.length) {
      await refresh();
      const id = "id" in body ? String(body.id)
        : "row" in body ? (body.row as { id: string }).id : null;
      if (id) await open(id);
    }
  }
  const blueprintEndpoint = endpoint + "&blueprint=1";
  async function refreshBlueprint() {
    const data = await io.read<{ blueprint: { revision: number; state: string } | null }>(blueprintEndpoint);
    setBlueprint(data.blueprint);
  }
  async function readImpact() {
    const ref = JSON.parse(retirement) as QuestionImpact["ref"];
    const data = await io.read<{ impact: QuestionImpact }>(blueprintEndpoint +
      "&impact=" + encodeURIComponent(ref.id) + "&revision=" + encodeURIComponent(ref.revision));
    setImpact(data.impact);
  }
  if (io.blocked) return <p>题库访问已停止。</p>;
  const transition = (action: string, extra: object = {}) => {
    if (!selected) return;
    void io.act(() => write({ action, id: selected.id, expectedRevision: selected.revision, ...extra }));
  };
  return (
    <section aria-label="认证题库管理">
      <h2>认证题库</h2>
      <CertificationOperationsPanel subject={subjectId} csrf={csrf} />
      <fieldset disabled={io.busy || io.pending}>
        <button onClick={() => void io.act(refresh)}>查询题目列表</button>
        <ul>{list.map((q) => <li key={q.id}>
          <button onClick={() => void io.act(() => open(q.id))}>{q.id} · {q.state} · r{q.revision}</button>
        </li>)}</ul>
        <button onClick={() => { setSelected(null); setDraft(""); }}>新建题目</button>
        <label>单题 JSON
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={32000} />
        </label>
        <button onClick={() => void io.act(() => write({
          action: "edit", expectedRevision: selected?.revision ?? null, row: JSON.parse(draft),
        }))}>保存单题修订</button>
        {selected && <>
          <p>当前状态 {selected.state}</p>
          <ul>{selected.reviews.map((r) => <li key={r.role}>{r.role} · {r.decision}</li>)}</ul>
          <button onClick={() => transition("submit")}>提交审核</button>
          <label>审核角色
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="technical">技术</option><option value="teaching">教学</option>
              <option value="independent">模考独立审题</option>
            </select>
          </label>
          <label>审核依据 <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1200} /></label>
          <button onClick={() => transition("review", { role, note, decision: "approve" })}>审核通过</button>
          <button onClick={() => transition("review", { role, note, decision: "reject" })}>审核退回</button>
          <button onClick={() => transition("publish")}>发布到题库</button>
          <button onClick={() => transition("retire")}>下架题目</button>
        </>}
        <h3>用途池与试卷蓝图</h3>
        <button onClick={() => void io.act(refreshBlueprint)}>查询当前蓝图</button>
        {blueprint && <p>蓝图 r{blueprint.revision} · {blueprint.state}</p>}
        <label>蓝图清单 JSON
          <textarea value={blueprintDraft} onChange={(e) => setBlueprintDraft(e.target.value)} maxLength={128000} />
        </label>
        <button onClick={() => void io.act(async () => {
          await io.write(blueprintEndpoint, {
            action: "publish_blueprint", expectedRevision: blueprint?.revision ?? null,
            manifest: JSON.parse(blueprintDraft),
          });
          await refreshBlueprint();
        })}>确认发布蓝图</button>
        <h3>题目纠错与影响清单</h3>
        <label>纠错题目修订 JSON
          <input value={retirement} onChange={(e) => { setRetirement(e.target.value); setImpact(null); }} maxLength={256} />
        </label>
        <button disabled={!retirement.trim()} onClick={() => void io.act(readImpact)}>查询修订影响</button>
        {impact && <>
          <p>{impact.ref.id} · r{impact.ref.revision} · {impact.retired ? "已下架" : "未下架"}</p>
          <p>已交卷 {impact.counts.submitted} · 未交卷 {impact.counts.unsubmitted} · 练习 {impact.counts.practice}
            {" · "}补弱计划 {impact.counts.plans}</p>
          <p>受影响蓝图 {impact.blueprints.map((b) => "r" + b.revision + "/" + b.pool).join("、") || "无"}</p>
          <details><summary>受影响记录（每类最多 100 条）</summary><ul>
            {impact.attempts.map((a) => <li key={a.id}>模考 {a.id} · {a.paper.toUpperCase()} · {a.validity}</li>)}
            {impact.practice.map((a) => <li key={a.id}>练习 {a.id} · {a.mode}</li>)}
            {impact.plans.map((a) => <li key={a.id}>补弱 {a.id} · {a.state}</li>)}
          </ul></details>
          {impact.correction ? <>
            <p>复核 {impact.correction.reviewer} · {impact.correction.recordedAt}
              {" · "}{impact.correction.reason ?? "恢复记录摘要 " + impact.correction.reasonDigest}</p>
            {impact.correction.impactAtCorrection && <p>确认时影响
              {" · "}已交卷 {impact.correction.impactAtCorrection.submitted}
              {" · "}未交卷 {impact.correction.impactAtCorrection.unsubmitted}
              {" · "}练习 {impact.correction.impactAtCorrection.practice}
              {" · "}补弱计划 {impact.correction.impactAtCorrection.plans}
            </p>}
          </> : <>
            <label>独立复核原因 <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1200} /></label>
            <button disabled={!reason.trim()} onClick={() => void io.act(async () => {
              await io.write(blueprintEndpoint, {
                action: "correct_revision", ref: impact.ref, reason: reason.trim(), correctionId: crypto.randomUUID(),
              });
              await readImpact();
              await refreshBlueprint();
              await refresh();
            })}>确认纠错并紧急下架</button>
          </>}
        </>}
        <p>制表符表格列顺序如下。选项、答案、来源使用单行 JSON。</p>
        <code>{columns.join(" · ")}</code>
        <label>批量表格或 JSON 数组
          <textarea value={batch} onChange={(e) => setBatch(e.target.value)} maxLength={256000} />
        </label>
        <button onClick={() => void io.act(() => write({ action: "preview", rows: tableRows(batch) }))}>校验批次</button>
        <button onClick={() => void io.act(() => write({ action: "import", rows: tableRows(batch) }))}>导入为草稿</button>
      </fieldset>
      {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
        await refresh();
        await io.retry();
        if (impact) await readImpact();
        await refresh();
      })}>查询后重试原请求</button>}
      <ul aria-label="行级错误">{issues?.map((i, index) => <li key={index}>第 {i.row} 行 · {i.field} · {i.code}</li>)}</ul>
      {io.notice && <p role="status">{io.notice}</p>}
    </section>
  );
}
