import { useMemo, useState } from "react";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  TEACHING_ASSIST_COMMAND_TYPES,
  isTeachingCommandEnvelope,
  parseTeachingCommandEnvelope,
} from "@zhiqiran/protocol";

import { JsonCard, ModulePageScaffold, Panel } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

const SAMPLE_COMMAND_JSON = JSON.stringify(
  {
    commandId: "showcase-cmd-1",
    targetComponentId: "demo-math-canvas",
    componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
    params: { width: 960, height: 540 },
    idempotencyKey: "showcase:cmd-1",
  },
  null,
  2,
);

export function CorePage() {
  return <ModulePageScaffold module={getShowcaseModule("core")} interaction={<CoreExperience />} />;
}

function CoreExperience() {
  const [commandJson, setCommandJson] = useState(SAMPLE_COMMAND_JSON);

  const result = useMemo(() => {
    try {
      const parsed = JSON.parse(commandJson) as unknown;
      const envelope = parseTeachingCommandEnvelope(parsed);
      return {
        valid: true,
        isEnvelope: isTeachingCommandEnvelope(parsed),
        parsed: envelope,
      };
    } catch (error) {
      return {
        valid: false,
        isEnvelope: false,
        error: error instanceof Error ? error.message : "解析失败",
      };
    }
  }, [commandJson]);

  const sharedSamples = {
    numericRange: [-5, 5],
    point: { x: 2, y: 3 },
    slider: { id: "slider-a", label: "a", min: -5, max: 5, step: 0.5 },
    functionDefinition: { id: "linear-main", expression: "ax+b", color: "#38bdf8" },
  };

  return (
    <div className="interaction-stack">
      <div className="preview-stage">
        <Panel title="协议解析调试台" subtitle="输入命令 JSON，实时校验协议层 envelope">
          <label className="field-label" htmlFor="command-json">
            命令 JSON
          </label>
          <textarea
            id="command-json"
            className="showcase-editor"
            value={commandJson}
            onChange={(event) => setCommandJson(event.target.value)}
          />
          <div className="chip-row">
            <span className={result.valid ? "status-chip success" : "status-chip danger"}>
              {result.valid ? "Envelope 有效" : "Envelope 无效"}
            </span>
            <span className="status-chip neutral">
              basic-canvas commands {Object.keys(BASIC_CANVAS_COMMAND_TYPES).length}
            </span>
            <span className="status-chip neutral">
              teaching-assist commands {Object.keys(TEACHING_ASSIST_COMMAND_TYPES).length}
            </span>
          </div>
        </Panel>
      </div>

      <div className="debug-grid">
        <JsonCard title="解析结果" data={result} />
        <JsonCard title="共享类型样例" data={sharedSamples} />
      </div>
    </div>
  );
}
