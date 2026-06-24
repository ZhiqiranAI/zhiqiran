import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createFreeResponseQuestionController } from "./runtime/create-free-response-question";
import type { FreeResponseQuestionProps } from "./types/public-types";

const mathTokens = ["x", "y", "+", "-", "=", "^"] as const;

function rubricLabel(item: FreeResponseQuestionProps["rubric"][number]): string {
  return typeof item === "string" ? item : item.description;
}

export function FreeResponseQuestion({
  title = "free_response_question",
  onEvaluationChange,
  ...definition
}: FreeResponseQuestionProps) {
  const controller = useMemo(
    () => createFreeResponseQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.prompt,
      definition.placeholder,
      definition.maxLength,
      definition.useMathTokens,
      definition.expectedKeywords.join("|"),
      JSON.stringify(definition.rubric),
      definition.autosave,
      definition.maxAttempts,
    ],
  );
  const [response, setResponse] = useState("");
  const [revision, setRevision] = useState(0);
  const [showPromptHint, setShowPromptHint] = useState(false);
  const [showKeywordHint, setShowKeywordHint] = useState(false);
  const [showRubric, setShowRubric] = useState(false);
  const [locked, setLocked] = useState(false);
  const [autosaveLabel, setAutosaveLabel] = useState("未保存");
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const scorePercent =
    evaluation && typeof evaluation.scoreResult.score === "number"
      ? Math.round(evaluation.scoreResult.score * 100)
      : null;

  function forceRefresh() {
    setRevision((current) => current + 1);
  }

  async function handleSubmit() {
    if (locked) {
      return;
    }

    const result = await controller.submit(response);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function resetQuestion() {
    controller.reset();
    setResponse("");
    setLocked(false);
    setAutosaveLabel("未保存");
    forceRefresh();
  }

  function revealAnswer() {
    controller.revealAnswer();
    setShowKeywordHint(true);
    setShowRubric(true);
    forceRefresh();
  }

  function insertToken(token: string) {
    if (locked) {
      return;
    }

    setResponse((current) => `${current}${token}`);
    if (definition.autosave) {
      setAutosaveLabel("草稿已保存");
    }
  }

  function updateResponse(nextValue: string) {
    setResponse(nextValue);
    if (definition.autosave) {
      setAutosaveLabel("草稿已保存");
    }
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>开放作答题</div>
      <p style={stemStyle}>{definition.stem}</p>
      <div style={promptCardStyle}>{definition.prompt}</div>

      <textarea
        aria-label="free-response-editor"
        value={response}
        onChange={(event) => updateResponse(event.target.value)}
        placeholder={definition.placeholder ?? "请输入你的解答"}
        disabled={locked || sessionState.status === "revealed"}
        maxLength={definition.maxLength}
        style={editorStyle}
      />

      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        {typeof definition.maxLength === "number" && (
          <StatusChip text={`length ${response.length}/${definition.maxLength}`} />
        )}
        <StatusChip text={`autosave ${definition.autosave ? autosaveLabel : "off"}`} />
        <StatusChip text={`status ${sessionState.status}`} />
      </div>

      {definition.useMathTokens && (
        <div style={{ marginTop: 16 }}>
          <div style={sectionLabelStyle}>数学 token</div>
          <div style={chipListStyle}>
            {mathTokens.map((token) => (
              <button key={token} type="button" onClick={() => insertToken(token)} style={tokenStyle}>
                {token}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={actionsStyle}>
        <button type="button" onClick={() => setShowPromptHint((current) => !current)}>
          show response hint
        </button>
        <button type="button" onClick={() => setShowKeywordHint((current) => !current)}>
          show keyword hint
        </button>
        <button type="button" onClick={() => setShowRubric((current) => !current)}>
          show rubric tip
        </button>
        <button type="button" onClick={() => setLocked((current) => !current)}>
          {locked ? "unlock submission" : "lock submission"}
        </button>
        <button type="button" onClick={() => void handleSubmit()} disabled={locked}>
          submit
        </button>
        <button type="button" onClick={revealAnswer}>
          reveal
        </button>
        <button type="button" onClick={resetQuestion}>
          reset
        </button>
      </div>

      {showPromptHint && (
        <div style={hintCardStyle}>
          提示：优先围绕题干要求作答，并使用关键词组织关键步骤。
        </div>
      )}

      {showKeywordHint && definition.expectedKeywords.length > 0 && (
        <div style={panelCardStyle}>
          <div style={sectionTitleStyle}>关键词提示</div>
          <div style={chipListStyle}>
            {definition.expectedKeywords.map((keyword) => (
              <span key={keyword} style={keywordChipStyle}>
                {keyword}
              </span>
            ))}
          </div>
        </div>
      )}

      {showRubric && definition.rubric.length > 0 && (
        <div style={panelCardStyle}>
          <div style={sectionTitleStyle}>Rubric</div>
          <div style={{ display: "grid", gap: 8 }}>
            {definition.rubric.map((item, index) => (
              <div key={`${rubricLabel(item)}-${index}`} style={rubricItemStyle}>
                {index + 1}. {rubricLabel(item)}
              </div>
            ))}
          </div>
        </div>
      )}

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>
            {evaluation.scoreResult.isCorrect ? "开放作答达标" : "继续补充要点"}
          </div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
          {scorePercent !== null && (
            <div style={{ marginTop: 8, color: "#0f4c81", fontWeight: 600 }}>评分：{scorePercent}%</div>
          )}
          {evaluation.scoreResult.matchedKeywords && evaluation.scoreResult.matchedKeywords.length > 0 && (
            <div style={{ marginTop: 10, color: "#0f766e" }}>
              已命中关键词：{evaluation.scoreResult.matchedKeywords.join("、")}
            </div>
          )}
          {evaluation.scoreResult.missingKeywords && evaluation.scoreResult.missingKeywords.length > 0 && (
            <div style={{ marginTop: 6, color: "#b45309" }}>
              仍缺少关键词：{evaluation.scoreResult.missingKeywords.join("、")}
            </div>
          )}
          {evaluation.scoreResult.breakdown && evaluation.scoreResult.breakdown.length > 0 && (
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              {evaluation.scoreResult.breakdown.map((item) => (
                <div key={item.criterionId} style={rubricBreakdownStyle(item.matched)}>
                  <div style={{ fontWeight: 600 }}>{item.label}</div>
                  <div style={{ marginTop: 4, fontSize: 13 }}>
                    {item.awardedScore}/{item.maxScore} · {item.feedback}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {sessionState.status === "revealed" && (
        <div style={answerCardStyle}>
          参考要点：{definition.expectedKeywords.join("、") || "请结合 rubric 自主组织答案。"}
        </div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

const containerStyle: CSSProperties = {
  borderRadius: 24,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  padding: 20,
  boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
  color: "#203047",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  color: "#5b7aa5",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const stemStyle: CSSProperties = {
  marginTop: 14,
  marginBottom: 12,
  lineHeight: 1.7,
  color: "#40546d",
};

const promptCardStyle: CSSProperties = {
  padding: 14,
  borderRadius: 18,
  background: "#f8fafc",
  color: "#40546d",
};

const editorStyle: CSSProperties = {
  width: "100%",
  minHeight: 180,
  marginTop: 16,
  borderRadius: 18,
  border: "1px solid rgba(148, 163, 184, 0.28)",
  padding: 16,
  resize: "vertical",
  font: "inherit",
  lineHeight: 1.7,
};

const sectionLabelStyle: CSSProperties = {
  fontSize: 13,
  color: "#53657e",
  marginBottom: 10,
};

const sectionTitleStyle: CSSProperties = {
  fontWeight: 700,
  marginBottom: 10,
};

const chipListStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
};

const tokenStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 999,
  border: "1px solid rgba(59, 130, 246, 0.16)",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontWeight: 700,
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 18,
  flexWrap: "wrap",
};

const hintCardStyle: CSSProperties = {
  marginTop: 16,
  padding: 12,
  borderRadius: 16,
  background: "rgba(29, 78, 216, 0.08)",
  color: "#1d4ed8",
};

const panelCardStyle: CSSProperties = {
  marginTop: 16,
  padding: 14,
  borderRadius: 18,
  background: "#f8fafc",
};

const keywordChipStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 999,
  background: "rgba(14, 165, 233, 0.12)",
  color: "#0f4c81",
  fontWeight: 600,
};

const rubricItemStyle: CSSProperties = {
  padding: 12,
  borderRadius: 14,
  background: "#ffffff",
  color: "#40546d",
};

function feedbackCardStyle(correct: boolean): CSSProperties {
  return {
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    background: correct ? "rgba(5, 150, 105, 0.08)" : "rgba(47, 128, 237, 0.08)",
    border: correct
      ? "1px solid rgba(5, 150, 105, 0.16)"
      : "1px solid rgba(47, 128, 237, 0.16)",
  };
}

function rubricBreakdownStyle(matched: boolean): CSSProperties {
  return {
    padding: 12,
    borderRadius: 16,
    background: matched ? "rgba(5, 150, 105, 0.08)" : "#ffffff",
  };
}

const answerCardStyle: CSSProperties = {
  marginTop: 18,
  padding: 14,
  borderRadius: 18,
  background: "rgba(14, 165, 233, 0.1)",
  color: "#0f4c81",
  fontWeight: 600,
};

const chipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#f7f9fc",
  color: "#5f6f86",
  fontSize: 12,
  fontWeight: 600,
};
