import type { ToolDefinition } from "@zhiqiranxyz/tool-contracts";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
const catalog = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  return (await import("../server/runtime.server")).runtime.catalog();
});
export const Route = createFileRoute("/")({
  loader: () => catalog(),
  component: Home,
});
function Home() {
  const definitions: ToolDefinition[] = Route.useLoaderData();
  return (
    <main>
      <p className="eyebrow">ZHIQIRANXYZ TOOLS</p>
      <h1>把想法，变成可以核验的结果。</h1>
      <p className="intro">
        从清晰的提示词开始，再走向有来源的问答。两个工具独立于课程与班级。
      </p>
      <div className="tool-grid">
        {definitions.map((d, i) => (
          <section key={d.id}>
            <span className="number">0{i + 1}</span>
            <p className="status">{d.id === "document-qa" && d.status === "enabled" ? "资料准备" : "准备中"}</p>
            <h2>{d.title}</h2>
            <p>
              {i === 0
                ? "组织目标、约束与变量，逐步改进表达。"
                : "围绕资料与出处，核对回答和不足。"}
            </p>
            <a href={d.routeBase}>
              了解与进入 <span aria-hidden>↗</span>
            </a>
          </section>
        ))}
      </div>
      <aside>进入各工具查看当前可用能力和运行记录。</aside>
    </main>
  );
}
