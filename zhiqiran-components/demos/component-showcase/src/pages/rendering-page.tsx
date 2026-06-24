import { useState } from "react";

import { FormulaEditorLite } from "@zhiqiran/formula-editor-lite";
import { FormulaTransformView, SymbolPalette } from "@zhiqiran/formula-rendering";

import { JsonCard, ModulePageScaffold } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

export function RenderingPage() {
  return (
    <ModulePageScaffold module={getShowcaseModule("rendering")} interaction={<RenderingExperience />} />
  );
}

function RenderingExperience() {
  const [expression, setExpression] = useState("x+1");
  const [insertLog, setInsertLog] = useState<string[]>([]);

  return (
    <div className="interaction-stack">
      <div className="preview-grid preview-grid--two">
        <div className="preview-surface preview-surface--light">
          <FormulaTransformView
            sourceExpression="x+1"
            targetExpression="x+2"
            showStepDiff={true}
            showHighlight={true}
            showReasonLabels={true}
            steps={[{ id: "step-1", expression: "x+2", reason: "常数项增加" }]}
          />
        </div>
        <div className="preview-surface preview-surface--light">
          <SymbolPalette
            groups={["basic", "functions"]}
            showSearch={true}
            showRecent={true}
            showTemplates={true}
            paletteGroups={[
              { id: "basic", label: "基础", symbols: ["+", "-", "\\sqrt"] },
              { id: "functions", label: "函数", symbols: ["sin", "cos", "tan"] },
            ]}
            templates={[{ id: "quadratic", label: "二次式", value: "ax^2+bx+c" }]}
            recentSymbols={insertLog.slice(-3)}
            pinnedSymbols={["\\sqrt"]}
            onInsertSymbol={(value) => setInsertLog((current) => [...current, value])}
            onInsertTemplate={(value) => setInsertLog((current) => [...current, `template:${value}`])}
          />
        </div>
      </div>

      <div className="preview-stage">
        <div className="preview-surface preview-surface--light">
          <FormulaEditorLite
            initialExpression={expression}
            mode="input"
            showVirtualKeyboard={true}
            allowFractions={true}
            allowRoots={true}
            allowPowers={true}
            allowGreek={false}
            allowFunctions={true}
            allowedSymbols={["+", "-", "*", "/", "^", "\\frac", "\\sqrt", "(", ")", "sin", "cos"]}
            readonly={false}
            showPreview={true}
            showStructureHints={true}
            onExpressionChange={(value) => setExpression(value)}
          />
        </div>
      </div>

      <div className="debug-grid">
        <JsonCard title="最近插入记录" data={insertLog.slice(-8)} />
        <JsonCard title="当前表达式" data={{ expression }} />
      </div>
    </div>
  );
}
