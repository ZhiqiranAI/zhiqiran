import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createFreeResponseQuestionController } from "./runtime/create-free-response-question";
import type { FreeResponseQuestionProps } from "./types/public-types";

const mathTokens = ["x", "y", "+", "-", "=", "^"] as const;

function rubricLabel(item: FreeResponseQuestionProps["rubric"][number]): string {
  return typeof item === "string" ? item : item.description;
}

export function FreeResponseQuestion({
  title = "开放作答题",
  onEvaluationChange,
  ...definition
}: FreeResponseQuestionProps) {
  const questionIdentity = useMemo(
    () =>
      [
        definition.id,
        definition.stem,
        definition.prompt,
        definition.placeholder ?? "",
        String(definition.maxLength ?? ""),
        definition.useMathTokens ? "math" : "text",
        definition.expectedKeywords.join("|"),
        JSON.stringify(definition.rubric),
        definition.autosave ? "autosave" : "manual",
        String(definition.maxAttempts ?? ""),
      ].join("::"),
    [
      definition.id,
      definition.stem,
      definition.prompt,
      definition.placeholder,
      definition.maxLength,
      definition.useMathTokens,
      definition.expectedKeywords,
      definition.rubric,
      definition.autosave,
      definition.maxAttempts,
    ],
  );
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
  const [autosaveLabel, setAutosaveLabel] = useState("未暂存");
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;
  const scorePercent =
    evaluation && typeof evaluation.scoreResult.score === "number"
      ? Math.round(evaluation.scoreResult.score * 100)
      : null;

  useEffect(() => {
    controller.reset();
    setResponse("");
    setRevision(0);
    setShowPromptHint(false);
    setShowKeywordHint(false);
    setShowRubric(false);
    setLocked(false);
    setAutosaveLabel("未暂存");
  }, [controller, questionIdentity]);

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
    setShowPromptHint(false);
    setShowKeywordHint(false);
    setShowRubric(false);
    setAutosaveLabel("未暂存");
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
      setAutosaveLabel("草稿已暂存");
    }
  }

  function updateResponse(nextValue: string) {
    setResponse(nextValue);
    if (definition.autosave) {
      setAutosaveLabel("草稿已暂存");
    }
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{formatTitle(title)}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>开放作答题</div>
      <p style={stemStyle}>{definition.stem}</p>
      <div style={promptCardStyle}>{definition.prompt}</div>

      <textarea
        aria-label="free-response-editor"
        value={response}
        onChange={(event) => updateResponse(event.target.value)}
        placeholder={definition.placeholder ?? "请输入你的解答"}
        disabled={locked}
        maxLength={definition.maxLength}
        style={editorStyle}
      />

      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        {typeof definition.maxLength === "number" && (
          <StatusChip text={`字数 ${response.length}/${definition.maxLength}`} />
        )}
        <StatusChip text={`草稿状态 ${definition.autosave ? autosaveLabel : "手动模式"}`} />
        <StatusChip text={`当前状态 ${statusText(sessionState.status)}`} />
      </div>

      {definition.useMathTokens && (
        <div style={{ marginTop: 16 }}>
          <div style={sectionLabelStyle}>数学符号</div>
          <div style={chipListStyle}>
            {mathTokens.map((token) => (
              <button key={token} type="button" onClick={() => insertToken(token)} style={tokenButtonStyle}>
                {token}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={actionsStyle}>
        <button
          type="button"
          onClick={() => setShowPromptHint((current) => !current)}
          style={actionButtonStyle(showPromptHint ? "secondary" : "ghost")}
        >
          {showPromptHint ? "隐藏作答提示" : "显示作答提示"}
        </button>
        <button
          type="button"
          onClick={() => setShowKeywordHint((current) => !current)}
          style={actionButtonStyle(showKeywordHint ? "secondary" : "ghost")}
        >
          {showKeywordHint ? "隐藏关键词提示" : "显示关键词提示"}
        </button>
        <button
          type="button"
          onClick={() => setShowRubric((current) => !current)}
          style={actionButtonStyle(showRubric ? "secondary" : "ghost")}
        >
          {showRubric ? "隐藏评分标准" : "显示评分标准"}
        </button>
        <button
          type="button"
          onClick={() => setLocked((current) => !current)}
          style={actionButtonStyle(locked ? "secondary" : "ghost")}
        >
          {locked ? "解除锁定" : "锁定作答"}
        </button>
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={locked}
          style={actionButtonStyle("primary", locked)}
        >
          提交答案
        </button>
        <button type="button" onClick={revealAnswer} style={actionButtonStyle("secondary")}>
          显示参考要点
        </button>
        <button type="button" onClick={resetQuestion} style={actionButtonStyle("ghost")}>
          重新作答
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
          <div style={sectionTitleStyle}>评分标准</div>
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
          参考要点：{definition.expectedKeywords.join("、") || "请结合评分标准自主组织答案。"}
        </div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

function formatTitle(title: string): string {
  return title === "free_response_question" ? "开放作答题" : title;
}

function statusText(status: string): string {
  const labels: Record<string, string> = {
    idle: "未作答",
    correct: "回答正确",
    incorrect: "回答错误",
    revealed: "已显示参考要点",
    exhausted: "次数用尽",
  };

  return labels[status] ?? status;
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

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 18,
  flexWrap: "wrap",
};

function actionButtonStyle(
  variant: "primary" | "secondary" | "ghost",
  disabled = false,
): CSSProperties {
  const base: CSSProperties = {
    minHeight: 42,
    padding: "10px 16px",
    borderRadius: 10,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    fontWeight: 700,
    letterSpacing: "0.02em",
    cursor: disabled ? "not-allowed" : "pointer",
    transition: "transform 140ms ease, box-shadow 140ms ease, border-color 140ms ease",
    opacity: disabled ? 0.52 : 1,
    boxShadow: "0 10px 18px rgba(15, 23, 42, 0.08)",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(37, 99, 235, 0.22)",
      background: "linear-gradient(180deg, #2f6df6 0%, #1d4ed8 100%)",
      color: "#f8fbff",
      boxShadow: "0 14px 24px rgba(37, 99, 235, 0.24)",
    };
  }

  if (variant === "secondary") {
    return {
      ...base,
      borderColor: "rgba(14, 116, 144, 0.18)",
      background: "linear-gradient(180deg, #ffffff 0%, #eef7fb 100%)",
      color: "#114a67",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
    boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.72)",
  };
}

const tokenButtonStyle: CSSProperties = {
  minHeight: 38,
  padding: "8px 14px",
  borderRadius: 10,
  border: "1px solid rgba(59, 130, 246, 0.16)",
  background: "linear-gradient(180deg, #f8fbff 0%, #eaf3ff 100%)",
  color: "#1d4ed8",
  fontWeight: 700,
  boxShadow: "0 8px 16px rgba(37, 99, 235, 0.08)",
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
