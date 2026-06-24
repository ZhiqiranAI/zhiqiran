import { useState } from "react";

import type { TeachingComponent } from "@zhiqiran/protocol";
import { AbstractSvgRenderer } from "@zhiqiran/renderer-svg";
import { CanvasPlaygroundPreview } from "@zhiqiran/demo-playground";

import { JsonCard, ModulePageScaffold, Panel } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

export function CanvasPage() {
  return <ModulePageScaffold module={getShowcaseModule("canvas")} interaction={<CanvasExperience />} />;
}

function CanvasExperience() {
  const [logs, setLogs] = useState<string[]>([]);

  function runRendererLifecycle() {
    class DemoSvgRenderer extends AbstractSvgRenderer {
      public override mount(target: { width: number; height: number; viewBox: string }): void {
        setLogs((current) => [...current, `mount:${target.viewBox}`]);
      }

      public override render(component: TeachingComponent<Record<string, unknown>>): void {
        setLogs((current) => [...current, `render:${component.id}:${component.type}`]);
      }

      public override unmount(): void {
        setLogs((current) => [...current, "unmount"]);
      }
    }

    const renderer = new DemoSvgRenderer();
    renderer.mount({ width: 320, height: 180, viewBox: "0 0 320 180" });
    renderer.render({
      id: "knowledge-card-1",
      type: "knowledge_card",
      schemaVersion: "1.0.0",
      renderProps: {},
    });
    renderer.unmount();
  }

  return (
    <div className="interaction-stack">
      <div className="preview-stage">
        <div className="preview-surface preview-surface--canvas">
          <CanvasPlaygroundPreview />
        </div>
      </div>

      <Panel title="渲染器生命周期调试" subtitle="验证 SVG 渲染器的挂载、渲染与卸载契约">
        <div className="toolbar-row">
          <button type="button" className="showcase-button" onClick={runRendererLifecycle}>
            触发 SVG Renderer 生命周期
          </button>
        </div>
      </Panel>

      <div className="debug-grid">
        <JsonCard title="Renderer 日志" data={logs} />
      </div>
    </div>
  );
}
