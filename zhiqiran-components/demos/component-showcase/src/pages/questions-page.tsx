import { useState } from "react";

import { QuestionPlayground, QUESTION_PLAYGROUND_PRESETS } from "@zhiqiran/question-playground";
import { createQuestionSession, createNumericQuestionValidator } from "@zhiqiran/question-engine";
import { ToleranceMatchScoringStrategy } from "@zhiqiran/scoring-engine";

import { JsonCard, ModulePageScaffold, Panel } from "../components/showcase-shell";
import { getShowcaseModule } from "../content/modules";

export function QuestionsPage() {
  return <ModulePageScaffold module={getShowcaseModule("questions")} interaction={<QuestionsExperience />} />;
}

function QuestionsExperience() {
  const [sessionResult, setSessionResult] = useState<unknown>(null);

  async function runQuestionSession() {
    const definition = {
      id: "numeric-q1",
      type: "numeric_input_question" as const,
      stem: "求近似值",
      blanks: ["answer"],
      correctAnswers: [3.14],
      tolerance: 0.01,
      maxAttempts: 2,
    };

    const session = createQuestionSession({
      definition,
      validator: createNumericQuestionValidator(definition),
      scorer: new ToleranceMatchScoringStrategy(),
      revealAnswer(current) {
        return current.correctAnswers;
      },
    });

    const first = await session.submit(["3.10"]);
    const second = await session.submit(["3.14"]);

    setSessionResult({
      first,
      second,
      revealed: session.revealAnswer(),
      finalState: session.getState(),
    });
  }

  return (
    <div className="interaction-stack">
      <Panel title="题型运行链路" subtitle="保留真实题型总览台，并在旁侧提供独立评分链路验证">
        <div className="toolbar-row">
          <button type="button" className="showcase-button" onClick={() => void runQuestionSession()}>
            运行 question-engine 评分链路
          </button>
          <span className="status-chip neutral">已接入 {QUESTION_PLAYGROUND_PRESETS.length} 个预设</span>
        </div>
      </Panel>

      <div className="preview-stage">
        <div className="preview-surface preview-surface--embedded">
          <QuestionPlayground title="组件题型总览台" />
        </div>
      </div>

      <div className="debug-grid">
        <JsonCard title="Question Session 运行结果" data={sessionResult} />
      </div>
    </div>
  );
}
