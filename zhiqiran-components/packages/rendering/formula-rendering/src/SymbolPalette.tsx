import "katex/dist/katex.min.css";

import katex from "katex";
import { useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import type { SymbolPaletteProps } from "./types/public-types";

export function SymbolPalette({
  groups,
  showSearch,
  showRecent,
  showTemplates,
  paletteGroups,
  templates = [],
  recentSymbols = [],
  pinnedSymbols = [],
  onInsertSymbol,
  onInsertTemplate,
  title = "符号面板",
}: SymbolPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeGroupId, setActiveGroupId] = useState(groups[0] ?? paletteGroups[0]?.id ?? "");

  const activeGroup = paletteGroups.find((group) => group.id === activeGroupId) ?? paletteGroups[0];
  const filteredSymbols = useMemo(() => {
    const source = activeGroup?.symbols ?? [];
    if (!query.trim()) {
      return source;
    }

    return source.filter((symbol) => symbol.toLowerCase().includes(query.trim().toLowerCase()));
  }, [activeGroup, query]);

  function renderMarkup(expression: string): string | null {
    try {
      return katex.renderToString(toDisplayLatex(expression), {
        displayMode: false,
        throwOnError: false,
        strict: "ignore",
        output: "htmlAndMathml",
      });
    } catch {
      return null;
    }
  }

  return (
    <div style={containerStyle}>
      <div style={headerLabelStyle}>{title === "symbol_palette" ? "符号面板" : title}</div>
      <div style={{ marginTop: 4, fontSize: 20, fontWeight: 700 }}>符号与模板面板</div>

      {showSearch && (
        <label style={{ display: "grid", gap: 8, marginTop: 16 }}>
          <span style={{ fontSize: 13, color: "#53657e" }}>搜索符号</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索符号或函数"
            style={inputStyle}
          />
        </label>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        {paletteGroups.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => setActiveGroupId(group.id)}
            style={tabStyle(group.id === activeGroup?.id)}
            aria-pressed={group.id === activeGroup?.id}
          >
            {group.label}
          </button>
        ))}
      </div>

      <Panel title={activeGroup?.label ?? "符号"} style={{ marginTop: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {filteredSymbols.map((symbol) => (
            <button
              key={symbol}
              type="button"
              onClick={() => onInsertSymbol?.(symbol)}
              style={symbolButtonStyle}
            >
              {renderMarkup(symbol) ? (
                <span dangerouslySetInnerHTML={{ __html: renderMarkup(symbol) ?? "" }} />
              ) : (
                symbol
              )}
            </button>
          ))}
        </div>
      </Panel>

      {showRecent && recentSymbols.length > 0 && (
        <Panel title="最近使用" style={{ marginTop: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {recentSymbols.map((symbol) => (
              <button key={symbol} type="button" onClick={() => onInsertSymbol?.(symbol)} style={smallChipStyle}>
                {symbol}
              </button>
            ))}
          </div>
        </Panel>
      )}

      {pinnedSymbols.length > 0 && (
        <Panel title="常用置顶" style={{ marginTop: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {pinnedSymbols.map((symbol) => (
              <button key={symbol} type="button" onClick={() => onInsertSymbol?.(symbol)} style={smallChipStyle}>
                {symbol}
              </button>
            ))}
          </div>
        </Panel>
      )}

      {showTemplates && templates.length > 0 && (
        <Panel title="公式模板" style={{ marginTop: 16 }}>
          <div style={{ display: "grid", gap: 10 }}>
            {templates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onInsertTemplate?.(template.id)}
                style={templateButtonStyle}
              >
                <div style={{ fontWeight: 600 }}>{template.label}</div>
                {renderMarkup(template.value) ? (
                  <div
                    style={{ marginTop: 8, color: "#203047", fontSize: 18, overflowX: "auto" }}
                    dangerouslySetInnerHTML={{ __html: renderMarkup(template.value) ?? "" }}
                  />
                ) : (
                  <div style={{ marginTop: 4, color: "#62748c", fontSize: 13 }}>{template.value}</div>
                )}
              </button>
            ))}
          </div>
        </Panel>
      )}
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

const containerStyle: CSSProperties = {
  borderRadius: 8,
  border: "1px solid rgba(18, 32, 56, 0.18)",
  background: "#ffffff",
  padding: 20,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.86), 0 18px 48px rgba(15, 23, 42, 0.08)",
  color: "#203047",
};

const headerLabelStyle: CSSProperties = {
  fontSize: 12,
  color: "#5b7aa5",
  letterSpacing: "0.08em",
};

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.16)",
};

function tabStyle(active: boolean): CSSProperties {
  return {
    padding: "8px 10px",
    borderRadius: 6,
    border: active ? "1px solid rgba(47, 128, 237, 0.46)" : "1px solid rgba(18, 32, 56, 0.14)",
    background: active ? "rgba(47, 128, 237, 0.12)" : "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 0 rgba(18,32,56,0.04)",
  };
}

const symbolButtonStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.16)",
  background: "#ffffff",
  color: "#203047",
  fontWeight: 700,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 0 rgba(18,32,56,0.04)",
};

const smallChipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 6,
  background: "#ffffff",
  border: "1px solid rgba(18, 32, 56, 0.16)",
  cursor: "pointer",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 0 rgba(18,32,56,0.04)",
};

const templateButtonStyle: CSSProperties = {
  textAlign: "left",
  padding: 14,
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.16)",
  background: "#ffffff",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 0 rgba(18,32,56,0.04)",
};

function toDisplayLatex(value: string): string {
  if (value === "\\frac") {
    return "\\frac{x}{y}";
  }

  if (value === "\\sqrt") {
    return "\\sqrt{x}";
  }

  if (value === "*") {
    return "\\times";
  }

  return value;
}
