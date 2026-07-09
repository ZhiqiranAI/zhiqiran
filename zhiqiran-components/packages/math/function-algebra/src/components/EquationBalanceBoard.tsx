import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, DragEvent } from "react";
import type { EquationBalanceBoardRenderProps } from "@zhiqiran/protocol";

export interface EquationBalanceBoardProps extends EquationBalanceBoardRenderProps {
  title?: string;
  style?: CSSProperties;
}

const defaultHints = ["保持等式两边同步变化", "优先观察同类项", "注意移项时符号变化"];
const nonMovableTokens = new Set(["+", "-", "*", "/", "=", "(", ")"]);

function tokenize(expression: string): string[] {
  return expression.replace(/\s+/g, "").match(/[A-Za-z0-9._^]+|[()+\-*/=]/g) ?? [expression];
}

function joinTokens(tokens: string[]): string {
  return tokens.join(" ");
}

function isMovableToken(token: string): boolean {
  return !nonMovableTokens.has(token);
}

export function EquationBalanceBoard({
  leftExpression,
  rightExpression,
  showEqualsSign,
  showTransformationHistory,
  allowTermDrag,
  allowStepValidation,
  showSimplificationHints,
  transformationHistory,
  title = "equation_balance_board",
  style,
}: EquationBalanceBoardProps) {
  const [leftTokens, setLeftTokens] = useState<string[]>(() => tokenize(leftExpression));
  const [rightTokens, setRightTokens] = useState<string[]>(() => tokenize(rightExpression));
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [validationMessage, setValidationMessage] = useState("尚未进行步骤校验。");

  useEffect(() => {
    setLeftTokens(tokenize(leftExpression));
  }, [leftExpression]);

  useEffect(() => {
    setRightTokens(tokenize(rightExpression));
  }, [rightExpression]);

  const currentLeftExpression = useMemo(() => joinTokens(leftTokens), [leftTokens]);
  const currentRightExpression = useMemo(() => joinTokens(rightTokens), [rightTokens]);

  const handleDrop = (side: "left" | "right", event: DragEvent<HTMLDivElement>) => {
    if (!allowTermDrag) {
      return;
    }

    event.preventDefault();
    const payload = event.dataTransfer.getData("application/zhiqiran-term");
    if (!payload) {
      return;
    }

    const { source, term } = JSON.parse(payload) as { source: "left" | "right"; term: string };
    if (source === side) {
      return;
    }

    if (source === "left") {
      setLeftTokens((current) => {
        const next = [...current];
        const targetIndex = next.indexOf(term);
        if (targetIndex >= 0) {
          next.splice(targetIndex, 1);
        }
        return next;
      });
      setRightTokens((current) => [...current, term]);
      return;
    }

    setRightTokens((current) => {
      const next = [...current];
      const targetIndex = next.indexOf(term);
      if (targetIndex >= 0) {
        next.splice(targetIndex, 1);
      }
      return next;
    });
    setLeftTokens((current) => [...current, term]);
  };

  return (
    <div
      style={{
        borderRadius: 8,
        border: "1px solid rgba(18, 32, 56, 0.12)",
        background: "#ffffff",
        padding: 20,
        boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
        color: "#203047",
        ...style,
      }}
    >
      <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 16 }}>
        {formatTitle(title)}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: showEqualsSign
            ? "minmax(0, 1fr) auto minmax(0, 1fr)"
            : "repeat(2, minmax(0, 1fr))",
          gap: 18,
          alignItems: "center",
          padding: 20,
          borderRadius: 8,
          background: "linear-gradient(180deg, #f9fbff, #f5f8fc)",
          border: "1px solid rgba(47, 128, 237, 0.12)",
        }}
      >
        <ExpressionCard
          label="左侧表达式"
          tokens={leftTokens}
          currentExpression={currentLeftExpression}
          activeTerm={selectedTerm}
          draggable={allowTermDrag}
          onSelect={setSelectedTerm}
          onDrop={(event) => handleDrop("left", event)}
          side="left"
        />
        {showEqualsSign && <div style={{ fontSize: 36, fontWeight: 700, color: "#3d4c63" }}>=</div>}
        <ExpressionCard
          label="右侧表达式"
          tokens={rightTokens}
          currentExpression={currentRightExpression}
          activeTerm={selectedTerm}
          draggable={allowTermDrag}
          onSelect={setSelectedTerm}
          onDrop={(event) => handleDrop("right", event)}
          side="right"
        />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
        <StatusChip active={allowTermDrag} text="允许拖动项" />
        <StatusChip active={allowStepValidation} text="步骤校验" />
        <StatusChip active={showTransformationHistory} text="显示历史" />
        <StatusChip active={showSimplificationHints} text="显示提示" />
      </div>

      {allowStepValidation && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginTop: 16,
            padding: 14,
            borderRadius: 6,
            background: "#f7f9fc",
          }}
        >
          <div style={{ fontSize: 13, color: "#62748c" }}>{validationMessage}</div>
          <button
            type="button"
            onClick={() => {
              const valid =
                currentLeftExpression.trim().length > 0 &&
                currentRightExpression.trim().length > 0;
              setValidationMessage(
                valid ? "当前步骤结构完整，可继续下一步讲解。" : "当前步骤还不完整，请补充表达式。",
              );
            }}
            style={actionButtonStyle("primary")}
          >
            校验当前步骤
          </button>
        </div>
      )}

      {showSimplificationHints && (
        <div style={{ marginTop: 16, padding: 16, borderRadius: 6, background: "#f7f9fc" }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>化简提示</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {defaultHints.map((item) => (
              <span
                key={item}
                style={{
                  padding: "8px 10px",
                  borderRadius: 6,
                  background: "#ffffff",
                  fontSize: 13,
                  color: "#4d607d",
                  border: "1px solid rgba(18, 32, 56, 0.08)",
                }}
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      )}

      {showTransformationHistory && transformationHistory && transformationHistory.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>变形历史</div>
          <div style={{ display: "grid", gap: 10 }}>
            {transformationHistory.map((step, index) => (
              <div
                key={step.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "auto minmax(0, 1fr)",
                  gap: 12,
                  padding: 14,
                  borderRadius: 6,
                  background: "#f7f9fc",
                }}
              >
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    background: "#2f80ed",
                    color: "#ffffff",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {index + 1}
                </div>
                <div>
                  <div style={{ fontSize: 14, color: "#203047", fontWeight: 600 }}>
                    {step.expression}
                  </div>
                  <div style={{ marginTop: 4, fontSize: 13, color: "#62748c" }}>
                    {step.description ?? "无额外说明。"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function formatTitle(title: string): string {
  return title === "equation_balance_board" ? "等式平衡板" : title;
}

function ExpressionCard({
  label,
  tokens,
  currentExpression,
  activeTerm,
  draggable,
  onSelect,
  onDrop,
  side,
}: {
  label: string;
  tokens: string[];
  currentExpression: string;
  activeTerm: string | null;
  draggable: boolean;
  onSelect: (term: string) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  side: "left" | "right";
}) {
  return (
    <div
      onDragOver={(event) => draggable && event.preventDefault()}
      onDrop={onDrop}
      style={{
        minHeight: 120,
        padding: 18,
        borderRadius: 6,
        background: "#ffffff",
        border: "1px solid rgba(18, 32, 56, 0.08)",
      }}
    >
      <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
        {label}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, minHeight: 48 }}>
        {tokens.map((token, index) => (
          <button
            key={`${side}-${token}-${index}`}
            type="button"
            draggable={draggable && isMovableToken(token)}
            onDragStart={(event) => {
              if (!draggable || !isMovableToken(token)) {
                return;
              }
              event.dataTransfer.setData(
                "application/zhiqiran-term",
                JSON.stringify({ source: side, term: token }),
              );
            }}
            onClick={() => onSelect(token)}
            style={{
              padding: "8px 10px",
              borderRadius: 6,
              border:
                activeTerm === token
                  ? "1px solid rgba(47, 128, 237, 0.5)"
                  : "1px solid rgba(18, 32, 56, 0.08)",
              background: activeTerm === token ? "rgba(47, 128, 237, 0.1)" : "#f7f9fc",
              color: "#203047",
              cursor: draggable && isMovableToken(token) ? "grab" : "default",
              opacity: isMovableToken(token) ? 1 : 0.72,
            }}
          >
            {token}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 12, fontSize: 13, color: "#62748c" }}>{currentExpression}</div>
    </div>
  );
}

function StatusChip({ active, text }: { active: boolean; text: string }) {
  return (
    <span
      style={{
        padding: "8px 12px",
        borderRadius: 6,
        background: active ? "rgba(47, 128, 237, 0.12)" : "#f3f5f8",
        color: active ? "#1d5fb8" : "#6d7d92",
        fontSize: 13,
        border: "1px solid rgba(18, 32, 56, 0.08)",
      }}
    >
      {text}
    </span>
  );
}

function actionButtonStyle(variant: "primary" | "ghost"): CSSProperties {
  const base: CSSProperties = {
    minHeight: 38,
    padding: "8px 12px",
    borderRadius: 6,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    fontWeight: 700,
    cursor: "pointer",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(37, 99, 235, 0.22)",
      background: "linear-gradient(180deg, #2f6df6 0%, #1d4ed8 100%)",
      color: "#f8fbff",
      boxShadow: "0 10px 18px rgba(37, 99, 235, 0.24)",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
  };
}
