import { useEffect, useState } from "react";
import type {
  ExperienceDTO,
  PracticeDTO,
} from "@zhiqiranxyz/core/courses/experience";
import {
  positionKey,
  readSelfCheck,
  writeSelfCheck,
  writeLocator,
} from "./reading-state";
function Step({
  step,
  scope,
}: {
  step: PracticeDTO["steps"][number];
  scope?: string;
}) {
  const [checked, setChecked] = useState(false),
    [message, setMessage] = useState("");
  const key = scope ? positionKey(scope, "check." + step.id) : "";
  const digest = step.status === "ready" ? step.digest : "";
  useEffect(() => {
    try {
      setChecked(!!key && !!digest && readSelfCheck(localStorage, key, digest));
    } catch {
      setChecked(false);
    }
  }, [key, digest]);
  if (step.status === "blocked")
    return (
      <section id={step.id}>
        <h3>{step.title}</h3>
        <p role="status">{step.reason}</p>
      </section>
    );
  function remember() {
    try {
      if (scope)
        writeLocator(localStorage, positionKey(scope, "reading"), step.id);
      history.replaceState(
        history.state,
        "",
        "#" + encodeURIComponent(step.id),
      );
    } catch {}
  }
  async function copy() {
    remember();
    try {
      await navigator.clipboard.writeText(
        step.status === "ready" ? (step.prompt ?? "") : "",
      );
      setMessage("已复制当前获准提示词。");
    } catch {
      setMessage("复制未完成，可选中当前提示词手动复制。");
    }
  }
  return (
    <section id={step.id}>
      <h3>{step.title}</h3>
      <dl>
        {[
          ["输入", step.input],
          ["操作", step.action],
          ["预期结果", step.expected],
          ["人工检查点", step.check],
          ["失败处理", step.failure],
          ["成果保存", step.save],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {step.prompt && (
        <>
          <pre className="practice-prompt">{step.prompt}</pre>
          <button onClick={() => void copy()}>复制本步提示词</button>
        </>
      )}
      {step.tool && (
        <p>
          <a
            href={step.tool.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={remember}
          >
            打开实际工具：{step.tool.label}
          </a>{" "}
          · 切换回来后重新确认权限并回到本步
        </p>
      )}
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => {
            remember();
            setChecked(e.target.checked);
            try {
              if (key)
                writeSelfCheck(localStorage, key, digest, e.target.checked);
            } catch {}
          }}
        />
        个人自查：我已人工核对本步
      </label>
      <p>仅本设备自查，不计成绩、不替代教师核验，不自动认定任务完成。</p>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
export function LearningWorkspace({
  data,
  scope,
}: {
  data: ExperienceDTO;
  scope?: string;
}) {
  function remember(id: string) {
    try {
      if (scope) writeLocator(localStorage, positionKey(scope, "reading"), id);
    } catch {}
  }
  return (
    <div className="learning-workspace">
      <nav aria-label="实训与项目目录">
        <a href="#practice-directory">实训步骤</a> ·{" "}
        <a href="#project-directory">项目续作</a>
      </nav>
      <h2 id="practice-directory">实训步骤</h2>
      {!data.practices.length && <p>当前没有已开放的实训指导。</p>}
      {data.practices.map((p) => (
        <article key={p.id} id={p.id}>
          <h2>{p.taskCode} · 实训指导</h2>
          <p>本日范围：{p.dayScope}</p>
          <p>从何处继续：{p.resumeFrom}</p>
          <p>下次保留：{p.keepForNext}</p>
          <nav aria-label={p.taskCode + "步骤"}>
            {p.steps.map((s, i) => (
              <a key={s.id} href={"#" + s.id} onClick={() => remember(s.id)}>
                {i + 1}. {s.title}　
              </a>
            ))}
          </nav>
          {p.steps.map((s) => (
            <Step key={s.id} step={s} scope={scope} />
          ))}
        </article>
      ))}
      <h2 id="project-directory">项目续作</h2>
      {!data.projects.length && <p>当前没有已开放的项目说明。</p>}
      {data.projects.map((p) => (
        <section key={p.id} id={p.id}>
          <h2>
            {p.code} · {p.title}
          </h2>
          <p>{p.requirement}</p>
          <p>续作起点：{p.continueFrom}</p>
          <p>沿用文件：{p.keepFiles}</p>
          <p>更新既有记录：{p.updateRecord}</p>
          <nav aria-label={p.code + "关联教学日"}>
            {p.lessons.map((l) => (
              <a
                key={l.id}
                href={"#lesson-" + l.id}
                onClick={() => remember("lesson-" + l.id)}
              >
                {l.title}　
              </a>
            ))}
          </nav>
          {p.practiceIds.map((id) => (
            <p key={id}>
              <a href={"#" + id} onClick={() => remember(id)}>
                继续关联实训
              </a>
            </p>
          ))}
          <p>
            成果保存在指定本地文件或既有交付渠道；本页不另收集一套成果或进度表。
          </p>
        </section>
      ))}
    </div>
  );
}
