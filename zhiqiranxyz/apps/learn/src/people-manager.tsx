import { useState, type FormEvent } from "react";
import {
  duties,
  dutyLabels,
  type PeopleCommand,
  type PeopleIndex,
  type Invitation,
  type MyClasses,
} from "@zhiqiranxyz/core/courses/people";
type Data = PeopleIndex & { csrfToken: string };
export function PeopleManager({ data }: { data: Data }) {
  const [current, setCurrent] = useState(data),
    [error, setError] = useState(""),
    [link, setLink] = useState(""),
    [busy, setBusy] = useState(false);
  async function send(command: PeopleCommand) {
    setError("");
    setLink("");
    setBusy(true);
    try {
      const response = await fetch("/api/manage/classes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": current.csrfToken,
        },
        body: JSON.stringify(command),
      });
      if (!response.ok) {
        setCurrent({ ...current, subjects: [] });
        throw new Error("操作未完成或权限已变更，请刷新确认；未自动重试。");
      }
      const result = await response.json();
      const fresh = await fetch("/api/manage/classes", { cache: "no-store" });
      if (!fresh.ok) {
        setCurrent({ ...current, subjects: [] });
        throw new Error("管理权限已失效，请刷新确认。");
      }
      setCurrent((await fresh.json()).data);
      setLink(result.data.invitationPath ?? "");
    } catch (e) {
      setCurrent({ ...current, subjects: [] });
      setError(e instanceof Error ? e.message : "操作未完成，请刷新确认。");
    } finally {
      setBusy(false);
    }
  }
  const submit = (
    event: FormEvent<HTMLFormElement>,
    work: (f: FormData) => PeopleCommand,
  ) => {
    event.preventDefault();
    try {
      void send(work(new FormData(event.currentTarget)));
    } catch {
      setError("请填写有效的时间和字段。");
    }
  };
  const time = (f: FormData, key = "until") =>
    new Date(String(f.get(key))).toISOString();
  return (
    <main>
      <h1>班级与课程职责</h1>
      <p>
        邀请仅提供复制链接，不发送邮件。接受邀请需使用指定的统一认证账号。课程职责分别授权；编辑和预览不自动拥有发放、审核或发布权。
      </p>
      <a href="/workspace">返回工作台</a>
      {error && <p role="alert">{error}</p>}
      {link && (
        <p role="status">
          请复制并自行交付此单次链接（仅本次展示）：<a href={link}>{link}</a>
        </p>
      )}
      <fieldset disabled={busy}>
        <legend>课程管理</legend>
        {current.subjects.map((s) => (
          <section key={s.id}>
            <h2>{s.title}</h2>
            <form
              onSubmit={(e) =>
                submit(e, (f) => ({
                  action: "create_class",
                  subjectId: s.id,
                  expectedRevision: s.revision,
                  classId: String(f.get("classId")),
                  offeringId: String(f.get("offeringId")),
                  title: String(f.get("title")),
                  accessUntil: time(f),
                }))
              }
            >
              <h3>新建线下班级</h3>
              <label>
                班级标识
                <input name="classId" required pattern="[a-zA-Z0-9._-]+" />
              </label>
              <label>
                线下开课标识
                <input name="offeringId" required pattern="[a-zA-Z0-9._-]+" />
              </label>
              <label>
                班级名称
                <input name="title" required maxLength={160} />
              </label>
              <Expiry />
              <button>创建班级</button>
            </form>
            <form
              onSubmit={(e) =>
                submit(e, (f) => ({
                  action: "invite",
                  subjectId: s.id,
                  expectedRevision: s.revision,
                  recipientId: String(f.get("userId")),
                  ...(String(f.get("target")).startsWith("class:")
                    ? { classId: String(f.get("target")).slice(6) }
                    : {
                        duty: String(f.get("target")).slice(
                          5,
                        ) as (typeof duties)[number],
                      }),
                  accessUntil: time(f),
                  inviteUntil: time(f, "inviteUntil"),
                }))
              }
            >
              <h3>邀请成员或课程职责</h3>
              <label>
                统一认证账号 ID
                <input name="userId" required pattern="[a-zA-Z0-9._-]+" />
              </label>
              <label>
                邀请目标
                <select name="target">
                  {s.classes
                    .filter((c) => c.state === "active")
                    .map((c) => (
                      <option key={c.id} value={"class:" + c.id}>
                        学员 · {c.title}
                      </option>
                    ))}
                  {duties.map((d) => (
                    <option key={d} value={"duty:" + d}>
                      {dutyLabels[d]}
                    </option>
                  ))}
                </select>
              </label>
              <Expiry />
              <label>
                邀请有效至
                <input name="inviteUntil" type="datetime-local" required />
              </label>
              <button>生成邀请链接</button>
            </form>
            <form
              onSubmit={(e) =>
                submit(e, (f) => ({
                  action: "duty",
                  subjectId: s.id,
                  expectedRevision: s.revision,
                  userId: String(f.get("userId")),
                  duty: String(f.get("duty")) as (typeof duties)[number],
                  active: f.get("active") === "true",
                  accessUntil: time(f),
                }))
              }
            >
              <h3>调整已登记账号的课程职责</h3>
              <label>
                统一认证账号 ID
                <input name="userId" required pattern="[a-zA-Z0-9._-]+" />
              </label>
              <label>
                职责
                <select name="duty">
                  {duties.map((d) => (
                    <option key={d} value={d}>
                      {dutyLabels[d]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                操作
                <select name="active">
                  <option value="true">授权至指定时间</option>
                  <option value="false">撤销</option>
                </select>
              </label>
              <Expiry />
              <button>保存职责</button>
            </form>
            <ul>
              {s.duties.map((d) => (
                <li key={d.userId + d.duty}>
                  {d.userId} · {dutyLabels[d.duty]} ·{" "}
                  {d.active ? "授权" : "已撤销"} · 截止 {d.accessUntil}
                </li>
              ))}
            </ul>
            {s.classes.map((c) => (
              <section key={c.id}>
                <h3>{c.title}</h3>
                <form
                  onSubmit={(e) =>
                    submit(e, (f) => ({
                      action: "class_policy",
                      subjectId: s.id,
                      expectedRevision: s.revision,
                      classId: c.id,
                      state: String(f.get("state")) as "active" | "archived",
                      alumniAccess: f.get("alumni") === "on",
                      accessUntil: time(f),
                    }))
                  }
                >
                  <label>
                    状态
                    <select name="state" defaultValue={c.state}>
                      <option value="active">在读</option>
                      <option value="archived">结课归档</option>
                    </select>
                  </label>
                  <label>
                    <input
                      name="alumni"
                      type="checkbox"
                      defaultChecked={c.alumniAccess}
                    />
                    结课后继续访问已开放课次的当前内容
                  </label>
                  <Expiry value={c.accessUntil} />
                  <button>保存结课与期限</button>
                </form>
                <p>
                  继续访问受成员、课程权益和班级期限共同限制；不开放独立新课次或阶段材料。
                </p>
                {c.members.map((m) => (
                  <form
                    key={m.userId}
                    onSubmit={(e) =>
                      submit(e, (f) => ({
                        action: "member",
                        subjectId: s.id,
                        expectedRevision: s.revision,
                        classId: c.id,
                        userId: m.userId,
                        active: f.get("active") === "on",
                        accessUntil: time(f),
                      }))
                    }
                  >
                    <strong>{m.userId}</strong>
                    <label>
                      <input
                        type="checkbox"
                        name="active"
                        defaultChecked={m.active}
                      />
                      成员启用
                    </label>
                    <Expiry value={m.accessUntil} />
                    <button>保存成员</button>
                  </form>
                ))}
                <form
                  onSubmit={(e) =>
                    submit(e, (f) => ({
                      action: "class_teacher",
                      subjectId: s.id,
                      expectedRevision: s.revision,
                      classId: c.id,
                      userId: String(f.get("userId")),
                      active: f.get("active") === "true",
                      accessUntil: time(f),
                    }))
                  }
                >
                  <h4>指定授课教师</h4>
                  <p>须先取得有效科目教师职责；仅绑定本班。</p>
                  <label>
                    统一认证账号 ID
                    <input name="userId" required pattern="[a-zA-Z0-9._-]+" />
                  </label>
                  <label>
                    操作
                    <select name="active">
                      <option value="true">指定</option>
                      <option value="false">撤销</option>
                    </select>
                  </label>
                  <Expiry />
                  <button>保存授课教师</button>
                </form>
                <ul>
                  {c.teachers.map((t) => (
                    <li key={t.userId}>
                      {t.userId} · {t.active ? "已指定" : "已撤销"} · 截止{" "}
                      {t.accessUntil}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <h3>邀请记录</h3>
            <ul>
              {s.invitations.map((i) => (
                <li key={i.id}>
                  {i.recipientId} ·{" "}
                  {i.classId ?? (i.duty ? dutyLabels[i.duty] : "")} · {i.state}{" "}
                  · 邀请截止 {i.inviteUntil}
                  {i.state === "pending" && (
                    <button
                      type="button"
                      onClick={() =>
                        void send({
                          action: "revoke_invite",
                          subjectId: s.id,
                          expectedRevision: s.revision,
                          invitationId: i.id,
                        })
                      }
                    >
                      撤销邀请
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </fieldset>
    </main>
  );
}
function Expiry({ value }: { value?: string }) {
  return (
    <label>
      访问截止时间
      <input
        name="until"
        type="datetime-local"
        defaultValue={
          value
            ? new Date(
                new Date(value).getTime() -
                  new Date(value).getTimezoneOffset() * 60000,
              )
                .toISOString()
                .slice(0, 16)
            : undefined
        }
        required
      />
    </label>
  );
}
export function InvitationView({
  data,
  token,
}: {
  data: Invitation & { csrfToken: string };
  token: string;
}) {
  const [state, setState] = useState(data.state),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function accept() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/invitations/" + token, {
        method: "POST",
        headers: { "X-CSRF-Token": data.csrfToken },
      });
      if (!r.ok) throw new Error();
      setState("accepted");
    } catch {
      setError("邀请不可用或身份不符，请重新确认。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <h1>确认邀请</h1>
      <p>
        {data.subjectTitle} ·{" "}
        {data.classTitle ?? (data.duty ? dutyLabels[data.duty] : "")}
      </p>
      <p>
        访问截止 {data.accessUntil}；邀请截止 {data.inviteUntil}
      </p>
      {state === "pending" ? (
        <button disabled={busy} onClick={() => void accept()}>
          接受邀请
        </button>
      ) : (
        <p>已接受邀请。当前权限以每次请求检查为准。</p>
      )}
      {error && <p role="alert">{error}</p>}
      <a href="/workspace">返回工作台</a>
    </main>
  );
}
export function MyClassList({
  data,
  surface,
}: {
  data: MyClasses;
  surface: "learner" | "teacher";
}) {
  return (
    <main>
      <h1>{surface === "learner" ? "我的学习班级" : "获授权授课班级"}</h1>
      <p>
        自学课程按个人课程权益访问，无需加入班级。课次与材料另按开放规则检查。
      </p>
      <ul>
        {data[surface].map((c) => (
          <li key={c.id}>
            {surface === "teacher" ? (
              <a href={"/teach/classes/" + c.id}>{c.title}</a>
            ) : (
              c.title
            )}{" "}
            · {c.subjectId} · 截止 {c.accessUntil}
            {surface === "learner" &&
              "sessions" in c &&
              c.sessions?.map((x) => (
                <p key={x.id}>
                  <a
                    href={
                      "/learn/classes/" +
                      c.id +
                      "/sessions/" +
                      x.id +
                      "?enrollmentId=" +
                      encodeURIComponent(
                        "enrollmentId" in c ? c.enrollmentId : "",
                      )
                    }
                  >
                    {x.title}
                  </a>
                </p>
              ))}
          </li>
        ))}
      </ul>
      {!data[surface].length && <p>当前没有有效班级授权。</p>}
      <a href="/workspace">返回工作台</a>
    </main>
  );
}
