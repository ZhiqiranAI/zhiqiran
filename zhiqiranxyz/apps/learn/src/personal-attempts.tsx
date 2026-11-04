import { AssessmentRemediationPanel } from "./assessment-remediation-panel";
import { ToolEvidencePanel } from "./tool-evidence-panel";
import { AttemptFeedback } from "./attempt-feedback";
import { useEffect, useRef, useState } from "react";
import type {
  AttemptView,
  AttemptAck,
  AttemptSnapshot,
  Assistance,
} from "../../../packages/core/src/courses/attempts";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import type { PersonalGoal } from "../../../packages/core/src/courses/personal-goals";
type Initial = {
  userId: string;
  csrfToken: string;
  goals: PersonalGoal[];
  retestTodos?: { attemptId: string; dueAt: string; timezone: string }[];
  attempts: {
    id: string;
    goalId: string;
    taskId: string | null;
    state: string;
    mode?: AttemptView["mode"];
    createdAt: string;
  }[];
};
export function PersonalAttempts({ initial }: { initial: Initial }) {
  const [list, setList] = useState(initial.attempts),
    [todos, setTodos] = useState(initial.retestTodos ?? []),
    [goal, setGoal] = useState(""),
    [snapshot, setSnapshot] = useState<AttemptSnapshot | null>(null),
    [attempt, setAttempt] = useState<AttemptView | null>(null),
    [text, setText] = useState(""),
    [links, setLinks] = useState<AttemptView["links"]>([]),
    [assistance, setAssistance] = useState<Assistance>(EMPTY_ASSISTANCE),
    [confirmed, setConfirmed] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [masked, setMasked] = useState(false),
    [dirty, setDirty] = useState(false),
    [referenceId, setReferenceId] = useState(""),
    [selectedFile, setSelectedFile] = useState<File | null>(null),
    [retryable, setRetryable] = useState(false),
    [cursor, setCursor] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false),
    [courseEntry, setCourseEntry] = useState(false),
    [personalBrief, setPersonalBrief] = useState({
      instructions: "",
      requirements: "",
      rubric: "",
      allowedAssistance: "",
    });
  const pending = useRef<{ id: string | null; body: object } | null>(null),
    epoch = useRef(0);
  const task = useRef<{
    subjectId: string;
    enrollmentId: string;
    taskId: string;
    graphFingerprint: string;
    offline?: true;
  } | null>(null);
  const endpoint = (id: string | null) =>
    "/api/personal/attempts" + (id ? "/" + id : "");
  async function readJson(url: string, options: RequestInit = {}) {
    const token = epoch.current;
    const r = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
    });
    if (r.status === 401 || r.status === 403) {
      epoch.current++;
      setMasked(true);
      throw Error("访问已停止，请重新登录或查询本人记录");
    }
    const b = await r.json();
    if (token !== epoch.current) throw Error("访问已变化");
    if (!r.ok) {
      const e = Error(
        r.status === 409
          ? "记录或条件已变化，保留当前输入；请查询后手动处理。"
          : r.status === 400
            ? "请求被拒绝，请核对文件格式、外链和必填辅助声明。"
            : "操作未确认，请查询当前记录；不能据此认定已保存。",
      );
      throw Object.assign(e, { status: r.status });
    }
    if (b.data?.userId && b.data.userId !== initial.userId) {
      epoch.current++;
      setMasked(true);
      throw Error("账号已变化");
    }
    return b.data;
  }
  async function open(id: string, replace = true) {
    const a = (await readJson(endpoint(id))) as AttemptView;
    setAttempt(a);
    setSnapshot(null);
    if (replace) {
      setReferenceId(a.referenceAttemptId ?? "");
      setText(a.text);
      setLinks(a.links);
      setAssistance(a.assistance);
      setDirty(false);
      setConfirmed(false);
    }
    return a;
  }
  async function query() {
    try {
      const d = await readJson(endpoint(null));
      setList(d.attempts);
      setTodos(d.retestTodos ?? []);
      if (attempt) await open(attempt.id, false);
      setNotice(
        "已查询服务器记录。未保存输入仍留在本页；需要时可手动重载已保存原文。",
      );
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  useEffect(() => {
    let active = true;
    setHydrated(true);
    const params = new URLSearchParams(location.search),
      raw = params.get("task");
    try {
      if (raw) {
        const u = new URL(raw, location.origin),
          m =
            /^\/api\/learner\/courses\/([a-zA-Z0-9._-]+)\/prerequisites\/tasks\/([a-zA-Z0-9._-]+)$/.exec(
              u.pathname,
            ),
          c = JSON.parse(u.searchParams.get("context") ?? "null");
        if (
          u.origin === location.origin &&
          m &&
          c?.kind === "self_paced" &&
          typeof c.enrollmentId === "string"
        ) {
          setCourseEntry(true);
          task.current = {
            subjectId: m[1],
            taskId: m[2],
            enrollmentId: c.enrollmentId,
            graphFingerprint: u.searchParams.get("v") ?? "",
          };
        }
      }
      const subjectId = params.get("offlineSubject"),
        enrollmentId = params.get("offlineEnrollment"),
        taskId = params.get("offlineSession");
      if (!raw && subjectId && enrollmentId && taskId) {
        setCourseEntry(true);
        task.current = {
          subjectId,
          enrollmentId,
          taskId,
          graphFingerprint: "",
          offline: true,
        };
      }
    } catch {
      /* Invalid task links never become a writable context. */
    }
    const id = params.get("attemptId");
    if (id) void open(id).catch((e) => active && setNotice(e.message));
    const timer = setInterval(() => {
      void readJson(endpoint(null)).catch(() => {
        if (active) {
          epoch.current++;
          setMasked(true);
        }
      });
    }, 5000);
    return () => {
      active = false;
      epoch.current++;
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || pending.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function mutate(id: string | null, body: object) {
    if (pending.current)
      throw Error("上一请求尚未确认，请先查询或重试同一请求");
    pending.current = { id, body };
    setRetryable(false);
    try {
      const ack = (await readJson(endpoint(id), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": initial.csrfToken,
        },
        body: JSON.stringify(body),
      })) as AttemptAck;
      pending.current = null;
      setRetryable(false);
      return ack;
    } catch (e) {
      if ([400, 409].includes((e as { status?: number }).status ?? 0)) {
        pending.current = null;
        setRetryable(false);
      } else setRetryable(true);
      throw e;
    }
  }
  async function act(run: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await run();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function prepare() {
    if (!task.current || !goal) return;
    const { subjectId, enrollmentId, taskId } = task.current;
    const q = new URLSearchParams({
      subjectId,
      enrollmentId,
      taskId,
      goalId: goal,
    });
    const s = await readJson("/api/personal/attempt-context?" + q);
    if (
      task.current.offline
        ? !s.offlineFingerprint
        : s.graphFingerprint !== task.current.graphFingerprint
    )
      throw Error("任务条件已变化，请回课程刷新任务入口");
    setSnapshot(s);
  }
  async function create() {
    if (!snapshot || !task.current) return;
    const ack = await mutate(null, {
      action: "create",
      requestId: crypto.randomUUID(),
      subjectId: task.current.subjectId,
      enrollmentId: task.current.enrollmentId,
      taskId: task.current.taskId,
      graphFingerprint:
        snapshot.offlineFingerprint ?? snapshot.graphFingerprint,
      goalId: goal,
    });
    await open(ack.attemptId);
    history.replaceState(
      null,
      "",
      "/workspace/attempts?attemptId=" + ack.attemptId,
    );
    setList((await readJson(endpoint(null))).attempts);
    setNotice("已创建本人尝试并固定条件快照。");
  }
  async function command(
    action: "save" | "submit" | "remove" | "reset",
    extra: object = {},
  ) {
    if (!attempt) return;
    const ack = await mutate(attempt.id, {
      action,
      requestId: crypto.randomUUID(),
      expectedRevision: attempt.revision,
      ...extra,
    });
    await open(ack.attemptId);
    setNotice(
      action === "save"
        ? "原始成果草稿已保存。"
        : action === "submit"
          ? "原始成果已提交；请查看单独的判定状态。"
          : "文件状态已更新。",
    );
  }
  async function upload() {
    if (!attempt || !selectedFile) return;
    const f = selectedFile;
    if (f.size < 1 || f.size > 20 * 1024 * 1024)
      throw Error("单文件必须大于0且不超过20 MiB");
    const sha256 = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", await f.arrayBuffer()),
      ),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
    const existing = attempt.files.find(
      (x) =>
        x.state === "pending" &&
        x.name === f.name &&
        x.size === f.size &&
        x.sha256 === sha256,
    );
    let fid = existing?.id;
    if (!fid) {
      const ack = await mutate(attempt.id, {
        action: "reserve",
        requestId: crypto.randomUUID(),
        expectedRevision: attempt.revision,
        file: { name: f.name, size: f.size, sha256 },
      });
      fid = ack.fileId;
      await open(attempt.id);
    }
    if (!fid) throw Error("未确认文件预约，请查询记录");
    // A failed or ambiguous upload is queried, never resent automatically.
    await readJson(endpoint(attempt.id) + "/files/" + fid, {
      method: "PUT",
      headers: {
        "Content-Type": "application/octet-stream",
        "X-CSRF-Token": initial.csrfToken,
      },
      body: f,
    });
    await open(attempt.id);
    setSelectedFile(null);
    setNotice(
      "文件字节、大小和校验值已核验并保存；不会执行源码或主动访问外链。",
    );
  }
  if (masked)
    return (
      <main className="personal-attempts">
        <h1>个人尝试与成果</h1>
        <p role="alert">当前访问无法确认，内容已遮蔽。请重新登录。</p>
        <a href="/auth/login?returnTo=%2Fworkspace%2Fattempts">重新登录</a>
      </main>
    );
  const writable = attempt?.canWrite && !busy && !retryable;
  return (
    <main className="personal-attempts">
      <h1>个人尝试与成果</h1>
      <p>
        草稿、提交和判定分别记录。请使用虚构或获准的数据，不上传客户机密或密钥。
      </p>
      <a href="/workspace">返回工作台</a> ·{" "}
      <a href="/workspace/goals">填写本人目标</a>
      <section id="personal-retest-todos" aria-label="本人复测待办">
        <h2>复测待办</h2>
        <ul>{todos.map((todo) => <li key={todo.attemptId}>
          <button disabled={busy || dirty || retryable}
            onClick={() => void act(async () => { await open(todo.attemptId); })}>
            查看复测 · {new Intl.DateTimeFormat("zh-CN", {
              dateStyle: "medium", timeStyle: "short", timeZone: todo.timezone,
            }).format(new Date(todo.dueAt))}
          </button>
        </li>)}</ul>
        <AssessmentRemediationPanel />
      </section>
      <section aria-label="本人尝试列表">
        <h2>已保存尝试</h2>
        <ul>
          {list.map((a) => (
            <li key={a.id}>
              <button
                disabled={busy || dirty || retryable}
                onClick={() =>
                  void act(async () => {
                    await open(a.id);
                    history.replaceState(
                      null,
                      "",
                      "/workspace/attempts?attemptId=" + a.id,
                    );
                  })
                }
              >
                {a.taskId ?? "个人实践"} ·{" "}
                {a.state === "draft" ? "草稿" : "已提交"} · {a.createdAt}
              </button>
            </li>
          ))}
        </ul>
        {list.length > 0 && (
          <button
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const before = cursor ?? list.at(-1)!.id,
                  d = await readJson(endpoint(null) + "?before=" + before);
                setCursor(d.attempts.at(-1)?.id ?? before);
                setList((old) => [
                  ...old,
                  ...d.attempts.filter(
                    (a: { id: string }) => !old.some((x) => x.id === a.id),
                  ),
                ]);
              })
            }
          >
            加载更早尝试
          </button>
        )}
      </section>
      {!attempt && (
        <section aria-label="开始尝试">
          <h2>固定条件后开始</h2>
          <p>
            个人实践可直接选择本人目标并填写条件；课程任务请从课程的“开始本人尝试”进入并核对快照。
          </p>
          <label>
            关联本人目标
            <select
              disabled={!hydrated}
              value={goal}
              onChange={(e) => {
                setGoal(e.target.value);
                setSnapshot(null);
              }}
            >
              <option value="">请选择</option>
              {initial.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.objective}
                </option>
              ))}
            </select>
          </label>
          {courseEntry ? (
            <button
              disabled={!goal || busy || retryable}
              onClick={() => void act(prepare)}
            >
              核对当前任务条件
            </button>
          ) : (
            <fieldset disabled={busy || retryable}>
              <legend>个人实践条件（本人填写，不计课程达标）</legend>
              {(
                [
                  ["instructions", "个人实践说明"],
                  ["requirements", "个人预期成果"],
                  ["rubric", "个人检查标准"],
                  ["allowedAssistance", "个人允许辅助"],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <textarea
                    maxLength={2000}
                    value={personalBrief[key]}
                    onChange={(e) =>
                      setPersonalBrief({
                        ...personalBrief,
                        [key]: e.target.value,
                      })
                    }
                  />
                </label>
              ))}
              <button
                disabled={
                  !goal || !Object.values(personalBrief).every((v) => v.trim())
                }
                onClick={() =>
                  void act(async () => {
                    const ack = await mutate(null, {
                      action: "create_personal",
                      requestId: crypto.randomUUID(),
                      goalId: goal,
                      ...personalBrief,
                    });
                    await open(ack.attemptId);
                    history.replaceState(
                      null,
                      "",
                      "/workspace/attempts?attemptId=" + ack.attemptId,
                    );
                    setNotice(
                      "本人个人实践条件已固定，无需课程授权，也不写课程达标。",
                    );
                  })
                }
              >
                固定本人条件并开始个人实践
              </button>
            </fieldset>
          )}
          {snapshot && (
            <>
              <Snapshot data={snapshot} />
              <button
                disabled={busy || retryable}
                onClick={() => void act(create)}
              >
                确认并创建本人尝试
              </button>
            </>
          )}
        </section>
      )}
      {attempt && (
        <section aria-label="尝试原始成果">
          {attempt.mode === "offline_cohort" && <p>线下课次成果</p>}
          {attempt.conditionsChanged && attempt.state === "submitted" && (
            <p>当前条件或访问已变化。此处保留原件与历史反馈。</p>
          )}
          {attempt.held && (
            <section aria-label="内容更新与迁移">
              <p>本次尝试已暂停提交。已保存原文仍可查看。</p>
              {attempt.migrationTarget && attempt.migrationFingerprint && (
                <>
                  <p>
                    确认后将已保存的文本、链接和辅助声明复制到新草稿。附件保留在旧尝试，可按需重新上传。
                  </p>
                  <p>新任务：{attempt.migrationTarget.instructions}</p>
                  <p>成果要求：{attempt.migrationTarget.requirements}</p>
                  <p>评价标准：{attempt.migrationTarget.rubric}</p>
                  <p>任务判定条件：{attempt.migrationTarget.task.criterion}</p>
                  <p>允许辅助：{attempt.migrationTarget.allowedAssistance}</p>
                  {attempt.migrationRule && (
                    <p>
                      新确定规则：文本至少 {attempt.migrationRule.textMinChars}{" "}
                      个字符。 必含项{" "}
                      {attempt.migrationRule.textIncludes.join("、") || "无"}。
                      附件后缀{" "}
                      {attempt.migrationRule.fileExtensions.join("、") || "无"}
                      。
                      {attempt.migrationRule.aiAllowed
                        ? "允许申报的 AI 辅助"
                        : "不允许 AI 辅助"}
                      。 来源 {attempt.migrationRule.sourceKinds.join("、")}。
                    </p>
                  )}
                  <button
                    disabled={busy || dirty || retryable}
                    onClick={() =>
                      void act(async () => {
                        if (!window.confirm("确认按当前条件创建新草稿？"))
                          return;
                        const ack = await mutate(attempt.id, {
                          action: "migrate",
                          requestId: crypto.randomUUID(),
                          expectedRevision: attempt.revision,
                          targetFingerprint: attempt.migrationFingerprint,
                          confirm: "MIGRATE_OWN_DRAFT",
                        });
                        await open(ack.attemptId);
                        history.replaceState(
                          null,
                          "",
                          "/workspace/attempts?attemptId=" + ack.attemptId,
                        );
                        setList((await readJson(endpoint(null))).attempts);
                        setNotice("新草稿已创建，请按新条件核对后提交。");
                      })
                    }
                  >
                    确认迁移到新草稿
                  </button>
                </>
              )}
            </section>
          )}
          {attempt.migratedFrom && (
            <p>
              <a href={"/workspace/attempts?attemptId=" + attempt.migratedFrom}>
                查看迁移前原稿
              </a>
            </p>
          )}
          {attempt.referenceAttemptId && (
            <p>
              <a
                href={
                  "/workspace/attempts?attemptId=" + attempt.referenceAttemptId
                }
              >
                查看引用的本人原件
              </a>
            </p>
          )}
          {attempt.canWrite && (
            <section aria-label="引用其他模式成果">
              <label>
                本人已提交原件
                <select
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                >
                  <option value="">选择原件</option>
                  {list
                    .filter(
                      (item) =>
                        item.state === "submitted" &&
                        item.mode !== attempt.mode,
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.taskId ?? "个人实践"} · {item.createdAt}
                      </option>
                    ))}
                </select>
              </label>
              <p>引用只记录来源。本次仍需提交自己的原件并按本次条件判定。</p>
              <button
                disabled={busy || dirty || retryable}
                onClick={() =>
                  void act(async () => {
                    const ack = await mutate(attempt.id, {
                      action: "reference",
                      requestId: crypto.randomUUID(),
                      expectedRevision: attempt.revision,
                      sourceAttemptId: referenceId || null,
                      confirm: "REFERENCE_OWN_EVIDENCE",
                    });
                    await open(ack.attemptId);
                    setNotice(
                      referenceId ? "已记录原件引用。" : "已移除原件引用。",
                    );
                  })
                }
              >
                确认引用
              </button>
            </section>
          )}
          <a href={"/api/account/export?attemptId="+encodeURIComponent(attempt.id)}>导出本人这份成果 ZIP</a>
          <ToolEvidencePanel key={attempt.id} attemptId={attempt.id} csrf={initial.csrfToken}
            revision={attempt.state === "draft" && attempt.canWrite && !dirty && !busy ? attempt.revision : undefined}
            onConfirmed={async () => { await open(attempt.id); }}/>
          <p>尝试 ID <code>{attempt.id}</code></p>
          <AttemptFeedback
            key={attempt.id}
            attemptId={attempt.id}
            initial={attempt.review}
            personal={attempt.enrollmentId === null}
            csrfToken={initial.csrfToken}
            submitted={attempt.state === "submitted"}
            onDenied={() => {
              epoch.current++;
              setMasked(true);
            }}
            onStatus={(status) => {
              if (status.retestTodo?.state !== "open")
                setTodos((old) => old.filter((todo) => todo.attemptId !== status.attemptId));
              setAttempt((previous) =>
                previous
                  ? {
                      ...previous,
                      review: status,
                      decision:
                        previous.state === "draft"
                          ? "not_submitted"
                          : (status.currentResult ??
                            (status.requiredKind === "mentor"
                              ? "pending_mentor"
                              : status.requiredKind === "rule"
                                ? "pending_rule"
                                : "pending_submission")),
                    }
                  : previous,
              );
            }}
          />
          <h2>
            {attempt.state === "draft" ? "本人草稿" : "不可改写的已提交成果"}
          </h2>
          <p>
            判定状态：
            {
              {
                not_submitted: "尚未提交",
                submitted: attempt.enrollmentId
                  ? "已提交，仅满足提交型条件"
                  : "已提交，个人实践不计课程达标",
                pending_rule: "已提交，等待规则评价",
                pending_submission: "原件已提交，当前提交条件待重新核验",
                passed: "确定规则通过",
                failed: "确定规则未通过",
                mentor_confirmed: "导师已确认",
                rejected: "需修订，历史保留",
                pending_mentor: "已提交，等待导师确认",
              }[attempt.decision]
            }
          </p>
          {attempt.snapshot ? (
            <Snapshot data={attempt.snapshot} />
          ) : (
            <p role="status">
              课程访问或条件已变化，旧任务教材快照已遮蔽；本人原创成果仍可读取。实质更新迁移由后续功能处理。
            </p>
          )}
          <label>
            原始成果文本
            <textarea
              maxLength={20000}
              value={text}
              disabled={!writable}
              onChange={(e) => {
                setText(e.target.value);
                setDirty(true);
              }}
            />
          </label>
          <fieldset disabled={!writable}>
            <legend>
              附说明外链（只记录地址，不抓取或嵌入；关键证据需另存文本或文件）
            </legend>
            {links.map((l, i) => (
              <div key={i}>
                <label>
                  外链地址
                  <input
                    value={l.url}
                    onChange={(e) => {
                      setLinks(
                        links.map((v, j) =>
                          j === i ? { ...v, url: e.target.value } : v,
                        ),
                      );
                      setDirty(true);
                    }}
                  />
                </label>
                <label>
                  外链说明
                  <input
                    value={l.description}
                    onChange={(e) => {
                      setLinks(
                        links.map((v, j) =>
                          j === i ? { ...v, description: e.target.value } : v,
                        ),
                      );
                      setDirty(true);
                    }}
                  />
                </label>
                <button
                  onClick={() => {
                    setLinks(links.filter((_, j) => i !== j));
                    setDirty(true);
                  }}
                >
                  移除外链
                </button>
              </div>
            ))}
            <button
              disabled={links.length >= 10}
              onClick={() => {
                setLinks([...links, { url: "", description: "" }]);
                setDirty(true);
              }}
            >
              添加附说明外链
            </button>
          </fieldset>
          <fieldset disabled={!writable}>
            <legend>实际辅助条件（本人声明，不等于独立复测认定）</legend>
            <label>
              <input
                type="checkbox"
                checked={assistance.aiUsed}
                onChange={(e) => {
                  setAssistance({ ...assistance, aiUsed: e.target.checked });
                  setDirty(true);
                }}
              />
              实际使用了AI
            </label>
            <label>
              实际工具（未使用请填写“无”）
              <input
                maxLength={2000}
                value={assistance.toolsUsed}
                onChange={(e) => {
                  setAssistance({ ...assistance, toolsUsed: e.target.value });
                  setDirty(true);
                }}
              />
            </label>
            <label>
              他人及AI帮助说明
              <textarea
                maxLength={2000}
                value={assistance.helpNotes}
                onChange={(e) => {
                  setAssistance({ ...assistance, helpNotes: e.target.value });
                  setDirty(true);
                }}
              />
            </label>
            <label>
              实际用时（分钟）
              <input
                type="number"
                min={0}
                max={10080}
                value={assistance.elapsedMinutes ?? ""}
                onChange={(e) => {
                  setAssistance({
                    ...assistance,
                    elapsedMinutes:
                      e.target.value === "" ? null : Number(e.target.value),
                  });
                  setDirty(true);
                }}
              />
            </label>
            <label>
              成果来源
              <select
                value={assistance.sourceKind}
                onChange={(e) => {
                  setAssistance({
                    ...assistance,
                    sourceKind: e.target.value as Assistance["sourceKind"],
                  });
                  setDirty(true);
                }}
              >
                <option value="own_work">本人制作</option>
                <option value="tool_output">工具输出</option>
                <option value="teacher_example">教师示例</option>
                <option value="independent_retest">本人声明按计划复测</option>
              </select>
            </label>
          </fieldset>
          <button
            disabled={!writable || !dirty}
            onClick={() =>
              void act(() => command("save", { text, links, assistance }))
            }
          >
            保存原始成果草稿
          </button>
          <p>{dirty ? "本页有未保存输入。" : "显示已保存原文。"}</p>
          <section aria-label="成果附件">
            <h3>受控附件</h3>
            <p>
              每个文件20 MiB，含文本、外链说明与辅助声明合计100
              MiB；文本/Markdown、PDF、DOCX、PNG/JPEG、CSV/JSON及小型示例源码。仅保存和附件下载，不执行或在线预览。
            </p>
            <input
              aria-label="选择成果文件"
              type="file"
              disabled={!writable || dirty}
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            />
            <button
              disabled={!writable || dirty || !selectedFile}
              onClick={() => void act(upload)}
            >
              上传所选文件
            </button>
            <ul>
              {attempt.files.map((f) => (
                <li key={f.id}>
                  {f.name} · {f.size}字节 · {f.state} · SHA-256 {f.sha256}
                  {f.state === "ready" && (
                    <>
                      {" "}
                      <a href={endpoint(attempt.id) + "/files/" + f.id}>
                        下载原始附件
                      </a>
                    </>
                  )}
                  {writable && f.state !== "removed" && (
                    <button
                      disabled={dirty}
                      onClick={() =>
                        void act(() => command("remove", { fileId: f.id }))
                      }
                    >
                      从本次成果移除附件
                    </button>
                  )}
                  {writable && ["failed", "uploading"].includes(f.state) && (
                    <button
                      disabled={dirty}
                      onClick={() =>
                        void act(() => command("reset", { fileId: f.id }))
                      }
                    >
                      查询后重置上传，重新选择相同文件
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={!writable}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            已核对原始成果、实际帮助、用时和来源，确认提交当前保存版本
          </label>
          <button
            disabled={
              !writable || dirty || !confirmed || attempt.snapshotRestricted
            }
            onClick={() =>
              void act(() =>
                command("submit", { confirm: "SUBMIT_ORIGINAL_EVIDENCE" }),
              )
            }
          >
            提交当前原始成果
          </button>
          {attempt.evidenceDigest && (
            <p>
              提交校验值：{attempt.evidenceDigest} · {attempt.submittedAt}
            </p>
          )}
        </section>
      )}
      <button disabled={busy} onClick={() => void act(query)}>
        查询服务器当前记录
      </button>
      {attempt && (
        <button
          disabled={busy || retryable}
          onClick={() =>
            void act(async () => {
              await open(attempt.id);
              setNotice("已手动重载服务器原文。");
            })
          }
        >
          放弃本页输入并重载已保存原文
        </button>
      )}
      {retryable && (
        <button
          disabled={busy}
          onClick={() =>
            void act(async () => {
              const q = pending.current;
              if (!q) return;
              const ack = (await readJson(endpoint(q.id), {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-CSRF-Token": initial.csrfToken,
                },
                body: JSON.stringify(q.body),
              })) as AttemptAck;
              pending.current = null;
              setRetryable(false);
              await open(ack.attemptId);
              setNotice("已确认同一请求的服务器结果。");
            })
          }
        >
          查询后确认并重试同一请求
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
    </main>
  );
}
function Snapshot({ data }: { data: AttemptSnapshot }) {
  return (
    <aside aria-label="尝试条件快照">
      <h3>{data.task.title}</h3>
      <p>本人目标：{data.goal.objective}</p>
      <p>任务说明：{data.instructions}</p>
      <p>成果要求：{data.requirements}</p>
      <p>
        评分标准：{data.rubric} · {data.task.criterion}
      </p>
      <p>允许辅助：{data.allowedAssistance}</p>
      <p>
        材料校验：
        {data.materialDigests.map((m) => m.id + ": " + m.digest).join("；")}
      </p>
    </aside>
  );
}
