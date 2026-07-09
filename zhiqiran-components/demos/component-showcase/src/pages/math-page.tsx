import { useMemo, useState } from "react";

import { createFormulaEngine, createFormulaEngineDescriptor, flattenNodes } from "@zhiqiran/formula-engine";
import { FunctionPlaygroundPreview, GeometryPlaygroundPreview } from "@zhiqiran/demo-playground";
import { FormulaEditorLite } from "@zhiqiran/formula-editor-lite";

import { JsonCard, ModulePageScaffold } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

export function MathPage() {
  return <ModulePageScaffold module={getShowcaseModule("math")} interaction={<MathExperience />} />;
}

function MathExperience() {
  const [formula, setFormula] = useState("\\frac{x+1}{2} + y^2 - \\sqrt{z}");

  const parseResult = useMemo(() => {
    try {
      const engine = createFormulaEngine();
      const parsed = engine.parse(formula);
      return {
        descriptor: createFormulaEngineDescriptor(parsed),
        normalized: engine.stringify(parsed.root),
        nodeKinds: flattenNodes(parsed.root).map((node) => node.kind),
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "解析失败",
      };
    }
  }, [formula]);

  return (
    <div className="interaction-stack">
      <div className="preview-stage">
        <label className="field-label" htmlFor="formula-engine-editor">
          公式引擎体验
        </label>
        <FormulaEditorLite
          title="公式引擎输入板"
          initialExpression={formula}
          mode="input"
          showVirtualKeyboard={true}
          allowFractions={true}
          allowRoots={true}
          allowPowers={true}
          allowGreek={false}
          allowFunctions={true}
          allowedSymbols={[]}
          readonly={false}
          showPreview={true}
          showStructureHints={false}
          onExpressionChange={setFormula}
        />
      </div>

      <div className="debug-grid">
        <JsonCard title="公式引擎输出" data={parseResult} />
      </div>

      <div className="preview-grid preview-grid--two">
        <div className="preview-surface preview-surface--canvas">
          <FunctionPlaygroundPreview />
        </div>
        <div className="preview-surface preview-surface--canvas">
          <GeometryPlaygroundPreview />
        </div>
      </div>
    </div>
  );
}
