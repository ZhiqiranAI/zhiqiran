import "katex/dist/katex.min.css";
import "mathlive";

import katex from "katex";
import { useEffect, useMemo, useRef, useState } from "react";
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

type MathfieldElementLike = HTMLElement & {
  value: string;
  readOnly: boolean;
  smartFence: boolean;
  virtualKeyboardMode: string;
  mathVirtualKeyboardPolicy: string;
  placeholder: string;
};

function normalizeForKatex(expression: string): string {
  return expression.replaceAll("*", " \\cdot ");
}

function renderFormulaMarkup(expression: string): string | null {
  if (!expression.trim()) {
    return null;
  }

  try {
    return katex.renderToString(normalizeForKatex(expression), {
      displayMode: true,
      throwOnError: false,
      strict: "ignore",
      output: "htmlAndMathml",
    });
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
  title = "公式编辑器",
}: FormulaEditorLiteProps) {
  const [expression, setExpression] = useState(initialExpression);
  const [isLocked, setIsLocked] = useState(readonly || mode === "readonly");
  const mathfieldHostRef = useRef<HTMLDivElement | null>(null);
  const mathfieldRef = useRef<MathfieldElementLike | null>(null);

  useEffect(() => {
    setExpression(initialExpression);
  }, [initialExpression]);

  useEffect(() => {
    setIsLocked(readonly || mode === "readonly");
  }, [mode, readonly]);

  const root = useMemo(() => safeParse(expression), [expression]);
  const nodes = useMemo(() => (root ? flattenNodes(root) : []), [root]);
  const previewMarkup = useMemo(() => renderFormulaMarkup(expression), [expression]);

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
    commit(expression.slice(0, -1));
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

  useEffect(() => {
    if (!mathfieldHostRef.current || mathfieldRef.current) {
      return;
    }

    const mathfield = document.createElement("math-field") as MathfieldElementLike;
    mathfield.style.cssText = mathFieldStyleText;
    mathfield.smartFence = true;
    mathfield.readOnly = isLocked;
    mathfield.virtualKeyboardMode = showVirtualKeyboard ? "onfocus" : "off";
    mathfield.mathVirtualKeyboardPolicy = showVirtualKeyboard ? "auto" : "manual";
    mathfield.placeholder = "请输入公式";
    mathfield.setAttribute("aria-label", "公式输入框");
    mathfield.value = expression;

    const handleInput = () => {
      const nextValue = mathfield.value ?? "";
      setExpression((current) => {
        const normalized = maxLength ? nextValue.slice(0, maxLength) : nextValue;
        if (current === normalized) {
          return current;
        }
        onExpressionChange?.(normalized);
        return normalized;
      });
    };

    mathfield.addEventListener("input", handleInput);
    mathfieldHostRef.current.appendChild(mathfield);
    mathfieldRef.current = mathfield;

    return () => {
      mathfield.removeEventListener("input", handleInput);
      mathfield.remove();
      mathfieldRef.current = null;
    };
  }, [expression, isLocked, maxLength, onExpressionChange, showVirtualKeyboard]);

  useEffect(() => {
    if (!mathfieldRef.current) {
      return;
    }

    if (mathfieldRef.current.value !== expression) {
      mathfieldRef.current.value = expression;
    }
  }, [expression]);

  useEffect(() => {
    if (!mathfieldRef.current) {
      return;
    }

    mathfieldRef.current.readOnly = isLocked;
    mathfieldRef.current.virtualKeyboardMode = showVirtualKeyboard ? "onfocus" : "off";
    mathfieldRef.current.mathVirtualKeyboardPolicy = showVirtualKeyboard ? "auto" : "manual";
  }, [isLocked, showVirtualKeyboard]);

  return (
    <div
      style={{
        borderRadius: 8,
        border: "1px solid rgba(18, 32, 56, 0.18)",
        background: "#ffffff",
        padding: 20,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.86), 0 18px 48px rgba(15, 23, 42, 0.08)",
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
          }
        }}
      />

      <div style={editorCardStyle}>
        <div id="formula-engine-editor" style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em" }}>
          公式表达式
        </div>
        <div ref={mathfieldHostRef} style={{ marginTop: 12 }} />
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
              删除
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
        <StatusChip active={!isLocked} text="可编辑" />
        <StatusChip active={showPreview} text="预览开启" />
        <StatusChip active={showStructureHints} text="结构提示" />
        <StatusChip active={allowGreek} text="希腊字母" />
        <StatusChip active={allowFunctions} text="函数符号" />
      </div>

      {showPreview && (
        <Panel title="预览结果" style={{ marginTop: 16 }}>
          {previewMarkup ? (
            <div
              style={katexPreviewStyle}
              dangerouslySetInnerHTML={{ __html: previewMarkup }}
            />
          ) : (
            <div style={{ color: "#8da0bc" }}>{expression ? "公式暂无法排版" : "空公式"}</div>
          )}
        </Panel>
      )}

      {showStructureHints && (
        <Panel title="结构信息" style={{ marginTop: 16 }}>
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
        <div style={{ fontSize: 12, color: "#5b7aa5", letterSpacing: "0.08em" }}>
          {title === "formula_editor_lite" ? "公式编辑器" : title}
        </div>
        <div style={{ marginTop: 4, fontSize: 20, fontWeight: 700 }}>
          {isLocked ? "只读公式编辑器" : "可编辑公式输入"}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={onLock} style={toolbarButtonStyle("ghost")}>
          锁定
        </button>
        <button type="button" onClick={onUnlock} style={toolbarButtonStyle("secondary")}>
          解锁
        </button>
        <button type="button" onClick={onReset} style={toolbarButtonStyle("ghost")}>
          重置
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
        borderRadius: 6,
        background: "#f7f9fc",
        border: "1px solid rgba(18, 32, 56, 0.08)",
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
        borderRadius: 6,
        background: active ? "rgba(47, 128, 237, 0.12)" : "#f1f4f8",
        color: active ? "#2f80ed" : "#60738f",
        fontSize: 12,
        fontWeight: 600,
        border: active ? "1px solid rgba(47, 128, 237, 0.22)" : "1px solid rgba(18, 32, 56, 0.12)",
      }}
    >
      {text}
    </span>
  );
}

const editorCardStyle: CSSProperties = {
  marginTop: 16,
  padding: 18,
  borderRadius: 6,
  background: "#f9fbff",
  border: "1px solid rgba(47, 128, 237, 0.18)",
};

const chipButtonStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.16)",
  background: "#ffffff",
  color: "#203047",
  fontWeight: 700,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 0 rgba(18,32,56,0.04)",
};

const katexPreviewStyle: CSSProperties = {
  minHeight: 64,
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.14)",
  background: "#ffffff",
  padding: "16px 18px",
  overflowX: "auto",
};

function toolbarButtonStyle(variant: "secondary" | "ghost"): CSSProperties {
  const base: CSSProperties = {
    minHeight: 38,
    padding: "8px 12px",
    borderRadius: 6,
    border: "1px solid rgba(18, 32, 56, 0.16)",
    fontWeight: 700,
    cursor: "pointer",
  };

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
  };
}

const mathFieldStyleText = [
  "display:block",
  "width:100%",
  "min-height:72px",
  "padding:16px 18px",
  "border-radius:6px",
  "border:1px solid rgba(18, 32, 56, 0.08)",
  "background:#ffffff",
  "font-size:28px",
  "line-height:1.5",
  "color:#203047",
  "--caret-color:#2f80ed",
  "--selection-background-color:rgba(47,128,237,0.18)",
  "--contains-highlight-background-color:rgba(47,128,237,0.12)",
  "--primary-color:#2f80ed",
].join(";");
