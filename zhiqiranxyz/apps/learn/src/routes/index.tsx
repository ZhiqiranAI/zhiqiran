import { createFileRoute } from "@tanstack/react-router";
import { publicCourses } from "@zhiqiranxyz/core/courses/public";
import notebook from "../assets/study-notebook.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        name: "description",
        content: "试读知其然样课，查看已开通的课程、个人学习目标和练习成果。",
      },
    ],
  }),
  component: Home,
});

const courseSummaries: Partial<Record<string, string>> = {
  "sample-inquiry":
    "为了支持一个判断，需要核对哪些资料？从比较两条信息来源开始。",
  "sample-planning":
    "围绕一个项目目标，梳理要做的事，把任务拆成可以执行的步骤。",
};

function Home() {
  return (
    <main className="learn-home">
      <section className="learn-hero" aria-labelledby="learn-heading">
        <div className="learn-container learn-hero-layout">
          <div className="learn-hero-copy">
            <p className="learn-kicker">从实际任务入手</p>
            <h1 id="learn-heading">
              从理解，<span>到独立完成。</span>
            </h1>
            <p className="learn-hero-description">
              从资料核对、项目计划等具体问题开始。读完样例，试着自己做一遍，再回看练习过程和成果。
            </p>
            <div className="learn-actions">
              <a className="learn-action learn-action-accent" href="#previews">
                阅读样课 <span aria-hidden="true">↓</span>
              </a>
              <a
                className="learn-action learn-action-outline"
                href="/workspace"
              >
                进入工作台 <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          <img
            className="learn-hero-image"
            src={notebook}
            alt=""
            width={1280}
            height={853}
            fetchPriority="high"
          />
        </div>
      </section>

      <section
        id="previews"
        className="learn-catalog"
        aria-labelledby="previews-heading"
      >
        <div className="learn-container">
          <div className="learn-section-heading">
            <h2 id="previews-heading">公开试读</h2>
            <p>无需登录，打开样课即可阅读。</p>
          </div>
          <div className="learn-sample-grid">
            {publicCourses.map(
              ({ id, title, introduction, preview }) =>
                preview && (
                  <article className="learn-sample" key={id}>
                    <h3>{title}</h3>
                    <p>{courseSummaries[id] ?? introduction}</p>
                    <a
                      className="learn-sample-link"
                      href={`/previews/${preview.id}`}
                      aria-label={`阅读${title}`}
                    >
                      阅读样课 <span aria-hidden="true">↗</span>
                    </a>
                  </article>
                ),
            )}
          </div>
        </div>
      </section>

      <section
        id="guide"
        className="learn-guide"
        aria-labelledby="guide-heading"
      >
        <div className="learn-container learn-guide-layout">
          <div className="learn-section-heading">
            <h2 id="guide-heading">用工作台管理学习</h2>
            <p>登录后，在一个地方查看课程和个人记录。</p>
            <a className="learn-action learn-action-solid" href="/workspace">
              打开我的工作台 <span aria-hidden="true">↗</span>
            </a>
          </div>
          <dl className="learn-guide-list">
            <div>
              <dt>课程</dt>
              <dd>查看已开通的课程和可阅读的课节。</dd>
            </div>
            <div>
              <dt>目标</dt>
              <dd>记录想解决的问题和当前水平，便于对照后续进展。</dd>
            </div>
            <div>
              <dt>成果</dt>
              <dd>回看练习记录和已提交的成果。</dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}
