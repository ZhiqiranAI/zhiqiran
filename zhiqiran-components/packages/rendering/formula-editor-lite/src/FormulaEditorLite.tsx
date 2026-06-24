import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { createFormulaEngine, flattenNodes } from "@zhiqiran/formula-engine";
import type { ExpressionNode } from "@zhiqiran/formula-engine";

import type { FormulaEditorLiteProps } from "./types/public-types";

const engine = createFormulaEngine();

function createAllowedSymbolSet(props: FormulaEditorLiteProps): Set<string> {
  return new Set(props.allowedSymbols);
}

function inferTokenAllowed(token: string, props: FormulaEditorLiteProps): boolean {
  const allowedSymbols = createAllowedSymbolSet(props);
  if (allowedSymbols.size > 0 && !allowedSymbols.has(token) && /[^A-Za-z0-9]/.test(token)) {
    return false;
  }

  if (token === "\\frac") {
    return props.allowFractions;
  }

  if (token === "\\sqrt") {
    return props.allowRoots;
  }

  if (token === "^") {
    return props.allowPowers;
  }

  if (/^[A-Za-z]+$/.test(token)) {
    return true;
  }

  return true;
}

function safeParse(expression: string): ExpressionNode | null {
  if (!expression.trim()) {
    return null;
  }

  try {
    return engine.parse(expression).root;
  } catch {
    return null;
  }
}

function appendToken(expression: string, token: string): string {
  if (!expression.trim()) {
    if (token === "\\frac") {
      return "\\frac{x}{y}";
    }

    if (token === "\\sqrt") {
      return "\\sqrt{x}";
    }

    return token;
  }

  if (token === "\\frac") {
    return `${expression}\\frac{x}{y}`;
  }

  if (token === "\\sqrt") {
    return `${expression}\\sqrt{x}`;
  }

  if (token === "^") {
    return `${expression}^2`;
  }

  return `${expression}${token}`;
}

export function FormulaEditorLite({
  initialExpression,
  mode,
  showVirtualKeyboard,
  allowFractions,
  allowRoots,
  allowPowers,
  allowGreek,
  allowFunctions,
  allowedSymbols,
  maxLength,
  readonly,
  showPreview,
  showStructureHints,
  onExpressionChange,
  title = "formula_editor_lite",
}: FormulaEditorLiteProps) {
  const [expression, setExpression] = useState(initialExpression);
  const [isLocked, setIsLocked] = useState(readonly || mode === "readonly");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    setExpression(initialExpression);
  }, [initialExpression]);

  useEffect(() => {
    setIsLocked(readonly || mode === "readonly");
  }, [mode, readonly]);

  const root = useMemo(() => safeParse(expression), [expression]);
  const nodes = useMemo(() => (root ? flattenNodes(root) : []), [root]);

  function commit(nextExpression: string): void {
    const normalized = maxLength ? nextExpression.slice(0, maxLength) : nextExpression;
    setExpression(normalized);
    onExpressionChange?.(normalized);
  }

  function handleInsertToken(token: string): void {
    if (isLocked || !inferTokenAllowed(token, { initialExpression, mode, showVirtualKeyboard, allowFractions, allowRoots, allowPowers, allowGreek, allowFunctions, allowedSymbols, maxLength, readonly, showPreview, showStructureHints, title, onExpressionChange })) {
      return;
    }

    commit(appendToken(expression, token));
  }

  function handleDeleteSelection(): void {
    if (isLocked) {
      return;
    }

    if (!selectedNodeId || !root) {
      commit(expression.slice(0, -1));
      return;
    }

    const targetNode = nodes.find((node) => node.id === selectedNodeId);
    if (!targetNode) {
      commit(expression.slice(0, -1));
      return;
    }

    const replacement = engine.parse("0").root;
    const nextRoot = engine.replaceSelection(
      root,
      engine.createStructureSelection(targetNode.id),
      replacement,
    );
    setSelectedNodeId(null);
    commit(engine.stringify(nextRoot));
  }

  const keyboardTokens = [
    "x",
    "y",
    "+",
    "-",
    "*",
    "/",
    "^",
    "\\frac",
    "\\sqrt",
    "(",
    ")",
  ].filter((token) => inferTokenAllowed(token, { initialExpression, mode, showVirtualKeyboard, allowFractions, allowRoots, allowPowers, allowGreek, allowFunctions, allowedSymbols, maxLength, readonly, showPreview, showStructureHints, title, onExpressionChange }));

  return (
    <div
      style={{
        borderRadius: 24,
        border: "1px solid rgba(18, 32, 56, 0.12)",
        background: "#ffffff",
        padding: 20,
        boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
        color: "#203047",
      }}
    >
      <Header
        title={title}
        isLocked={isLocked}
        onLock={() => setIsLocked(true)}
        onUnlock={() => !readonly && setIsLocked(false)}
        onReset={() => {
          if (!isLocked) {
            commit(initialExpression);
            setSelectedNodeId(null);
          }
        }}
      />

      <div style={editorCardStyle}>
        <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase" }}>
          expression
        </div>
        <div style={{ marginTop: 12, fontSize: 28, lineHeight: 1.6, minHeight: 60 }}>
          {nodes.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {nodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setSelectedNodeId(node.id)}
                  style={tokenButtonStyle(selectedNodeId === node.id)}
                >
                  {node.kind === "literal" ? node.value : node.kind}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ color: "#8da0bc" }}>请输入公式</div>
          )}
        </div>
      </div>

      {showVirtualKeyboard && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>符号输入</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {keyboardTokens.map((token) => (
              <button
                key={token}
                type="button"
                disabled={isLocked}
                onClick={() => handleInsertToken(token)}
                style={chipButtonStyle}
              >
                {token}
              </button>
            ))}
            <button type="button" disabled={isLocked} onClick={handleDeleteSelection} style={chipButtonStyle}>
              delete
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
        <StatusChip active={!isLocked} text="editable" />
        <StatusChip active={showPreview} text="preview" />
        <StatusChip active={showStructureHints} text="structure hints" />
        <StatusChip active={allowGreek} text="greek" />
        <StatusChip active={allowFunctions} text="functions" />
      </div>

      {showPreview && (
        <Panel title="preview" style={{ marginTop: 16 }}>
          <div>{expression || "空公式"}</div>
        </Panel>
      )}

      {showStructureHints && (
        <Panel title="structure" style={{ marginTop: 16 }}>
          {nodes.length > 0 ? (
            <div style={{ display: "grid", gap: 8 }}>
              {nodes.map((node) => (
                <div key={node.id} style={{ fontSize: 13, color: "#4d607d" }}>
                  {node.id}: {node.kind}
                  {node.value ? ` (${node.value})` : ""}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ color: "#8da0bc" }}>暂无结构信息</div>
          )}
        </Panel>
      )}
    </div>
  );
}

function Header({
  title,
  isLocked,
  onLock,
  onUnlock,
  onReset,
}: {
  title: string;
  isLocked: boolean;
  onLock: () => void;
  onUnlock: () => void;
  onReset: () => void;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
      <div>
        <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em", textTransform: "uppercase" }}>
          {title}
        </div>
        <div style={{ marginTop: 4, fontSize: 20, fontWeight: 700 }}>
          {isLocked ? "只读公式编辑器" : "可编辑公式输入"}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={onLock}>
          lock
        </button>
        <button type="button" onClick={onUnlock}>
          unlock
        </button>
        <button type="button" onClick={onReset}>
          reset
        </button>
      </div>
    </div>
  );
}

function Panel({
  title,
  children,
  style,
}: {
  title: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        padding: 16,
        borderRadius: 18,
        background: "#f7f9fc",
        ...style,
      }}
    >
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

function StatusChip({ active, text }: { active: boolean; text: string }) {
  return (
    <span
      style={{
        padding: "8px 10px",
        borderRadius: 999,
        background: active ? "rgba(47, 128, 237, 0.12)" : "#f1f4f8",
        color: active ? "#2f80ed" : "#60738f",
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {text}
    </span>
  );
}

const editorCardStyle: CSSProperties = {
  marginTop: 16,
  padding: 18,
  borderRadius: 18,
  background: "#f9fbff",
  border: "1px solid rgba(47, 128, 237, 0.12)",
};

function tokenButtonStyle(active: boolean): CSSProperties {
  return {
    padding: "8px 10px",
    borderRadius: 12,
    border: active ? "1px solid rgba(47, 128, 237, 0.5)" : "1px solid rgba(18, 32, 56, 0.08)",
    background: active ? "rgba(47, 128, 237, 0.1)" : "#ffffff",
    color: "#203047",
  };
}

const chipButtonStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 12,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
  color: "#203047",
};
