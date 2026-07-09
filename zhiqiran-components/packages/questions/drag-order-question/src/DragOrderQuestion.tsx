import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import { createDragOrderQuestionController } from "./runtime/create-drag-order-question";
import type { DragOrderQuestionProps } from "./types/public-types";

function rotateItems(items: readonly string[]): string[] {
  if (items.length <= 1) {
    return [...items];
  }
  return [...items.slice(1), items[0]!];
}

export function DragOrderQuestion({
  title = "拖拽排序题",
  onEvaluationChange,
  ...definition
}: DragOrderQuestionProps) {
  const controller = useMemo(
    () => createDragOrderQuestionController(definition),
    [
      definition.id,
      definition.stem,
      definition.items.join("|"),
      definition.correctOrder.join("|"),
      definition.verticalList,
      definition.showNumbers,
      definition.lockedItems.join("|"),
      definition.maxAttempts,
    ],
  );
  const [orderedItems, setOrderedItems] = useState(() => [...definition.items]);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [revision, setRevision] = useState(0);
  const sessionState = controller.getState();
  const evaluation = sessionState.lastEvaluation;

  function forceRefresh() {
    setRevision((current) => current + 1);
  }

  function swapItem(index: number, direction: -1 | 1) {
    setOrderedItems((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }
      const next = [...current];
      const currentItem = next[index];
      const targetItem = next[nextIndex];
      if (
        !currentItem ||
        !targetItem ||
        definition.lockedItems.includes(currentItem) ||
        definition.lockedItems.includes(targetItem)
      ) {
        return current;
      }
      next[index] = targetItem;
      next[nextIndex] = currentItem;
      return next;
    });
  }

  async function handleSubmit() {
    const result = await controller.submit(orderedItems);
    onEvaluationChange?.(result);
    forceRefresh();
  }

  function handleReveal() {
    controller.revealAnswer();
    setOrderedItems([...definition.correctOrder]);
    setRevealedCount(definition.correctOrder.length);
    forceRefresh();
  }

  function handleReset() {
    controller.reset();
    setOrderedItems([...definition.items]);
    setHighlightedIndex(null);
    setRevealedCount(0);
    forceRefresh();
  }

  function revealNextPosition() {
    setRevealedCount((current) => Math.min(definition.correctOrder.length, current + 1));
  }

  return (
    <section key={revision} style={containerStyle}>
      <div style={eyebrowStyle}>{formatTitle(title)}</div>
      <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700 }}>排序题</div>
      <p style={stemStyle}>{definition.stem}</p>

      <div style={{ display: "grid", gap: 10 }}>
        {orderedItems.map((item, index) => {
          const locked = definition.lockedItems.includes(item);
          const revealed = index < revealedCount;
          return (
            <div
              key={`${item}-${index}`}
              style={{
                ...itemStyle,
                outline:
                  highlightedIndex === index
                    ? "2px solid rgba(245, 158, 11, 0.6)"
                    : revealed
                      ? "2px solid rgba(14, 165, 233, 0.32)"
                      : "none",
                flexDirection: definition.verticalList ? "row" : "column",
              }}
            >
              <button type="button" onClick={() => setHighlightedIndex(index)} style={itemButtonStyle}>
                {definition.showNumbers ? `${index + 1}. ` : ""}
                {item}
                {revealed ? ` · 正确位置 ${index + 1}` : ""}
                {locked ? " · 锁定" : ""}
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => swapItem(index, -1)}
                  disabled={locked || index === 0}
                  style={miniActionButtonStyle}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => swapItem(index, 1)}
                  disabled={locked || index === orderedItems.length - 1}
                  style={miniActionButtonStyle}
                >
                  ↓
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={actionsStyle}>
        <button type="button" onClick={() => setOrderedItems((current) => rotateItems(current))} style={actionButtonStyle("secondary")}>
          打乱顺序
        </button>
        <button
          type="button"
          onClick={() => setHighlightedIndex((current) => (current === null ? 0 : (current + 1) % orderedItems.length))}
          style={actionButtonStyle("secondary")}
        >
          高亮位置
        </button>
        <button type="button" onClick={revealNextPosition} style={actionButtonStyle("secondary")}>
          显示下一位
        </button>
        <button type="button" onClick={() => void handleSubmit()} style={actionButtonStyle("primary")}>
          提交答案
        </button>
        <button type="button" onClick={handleReveal} style={actionButtonStyle("secondary")}>
          显示答案
        </button>
        <button type="button" onClick={handleReset} style={actionButtonStyle("ghost")}>
          重新作答
        </button>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        <StatusChip text={`作答次数 ${sessionState.attempts.length}/${definition.maxAttempts ?? "∞"}`} />
        <StatusChip text={`当前状态 ${statusText(sessionState.status)}`} />
      </div>

      {evaluation && (
        <div style={feedbackCardStyle(evaluation.scoreResult.isCorrect)}>
          <div style={{ fontWeight: 700 }}>{evaluation.scoreResult.isCorrect ? "排序正确" : "顺序仍需调整"}</div>
          <div style={{ marginTop: 6, color: "#53657e" }}>{evaluation.feedback.message}</div>
        </div>
      )}

      {sessionState.status === "revealed" && (
        <div style={answerCardStyle}>正确顺序：{definition.correctOrder.join(" → ")}</div>
      )}
    </section>
  );
}

function StatusChip({ text }: { text: string }) {
  return <span style={chipStyle}>{text}</span>;
}

function formatTitle(title: string): string {
  return title === "drag_order_question" ? "拖拽排序题" : title;
}

function statusText(status: string): string {
  const labels: Record<string, string> = {
    idle: "未作答",
    correct: "回答正确",
    incorrect: "回答错误",
    revealed: "已显示答案",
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
  marginBottom: 18,
  lineHeight: 1.7,
  color: "#40546d",
};

const itemStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: 12,
  borderRadius: 16,
  background: "#f8fafc",
};

const itemButtonStyle: CSSProperties = {
  flex: 1,
  textAlign: "left",
  border: "none",
  background: "transparent",
  color: "#203047",
  fontWeight: 600,
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 10,
  marginTop: 20,
  flexWrap: "wrap",
};

function actionButtonStyle(variant: "primary" | "secondary" | "ghost"): CSSProperties {
  const base: CSSProperties = {
    minHeight: 42,
    padding: "10px 16px",
    borderRadius: 10,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    fontWeight: 700,
    letterSpacing: "0.02em",
    cursor: "pointer",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(28, 78, 216, 0.2)",
      background: "linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)",
      color: "#f8fbff",
      boxShadow: "0 12px 20px rgba(37, 99, 235, 0.22)",
    };
  }

  if (variant === "secondary") {
    return {
      ...base,
      background: "linear-gradient(180deg, #ffffff 0%, #eef4fb 100%)",
      color: "#203047",
      boxShadow: "0 10px 18px rgba(15, 23, 42, 0.08)",
    };
  }

  return {
    ...base,
    background: "#f7f9fc",
    color: "#53657e",
  };
}

const miniActionButtonStyle: CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 10,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "linear-gradient(180deg, #ffffff 0%, #eef4fb 100%)",
  color: "#203047",
  fontWeight: 700,
  boxShadow: "0 8px 14px rgba(15, 23, 42, 0.08)",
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
