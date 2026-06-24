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
  title = "symbol_palette",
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

  return (
    <div style={containerStyle}>
      <div style={headerLabelStyle}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 20, fontWeight: 700 }}>符号与模板面板</div>

      {showSearch && (
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索符号或函数"
          style={inputStyle}
        />
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        {paletteGroups.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => setActiveGroupId(group.id)}
            style={tabStyle(group.id === activeGroup?.id)}
          >
            {group.label}
          </button>
        ))}
      </div>

      <Panel title={activeGroup?.label ?? "symbols"} style={{ marginTop: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {filteredSymbols.map((symbol) => (
            <button
              key={symbol}
              type="button"
              onClick={() => onInsertSymbol?.(symbol)}
              style={symbolButtonStyle}
            >
              {symbol}
            </button>
          ))}
        </div>
      </Panel>

      {showRecent && recentSymbols.length > 0 && (
        <Panel title="recent" style={{ marginTop: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {recentSymbols.map((symbol) => (
              <span key={symbol} style={smallChipStyle}>
                {symbol}
              </span>
            ))}
          </div>
        </Panel>
      )}

      {pinnedSymbols.length > 0 && (
        <Panel title="pinned" style={{ marginTop: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {pinnedSymbols.map((symbol) => (
              <span key={symbol} style={smallChipStyle}>
                {symbol}
              </span>
            ))}
          </div>
        </Panel>
      )}

      {showTemplates && templates.length > 0 && (
        <Panel title="templates" style={{ marginTop: 16 }}>
          <div style={{ display: "grid", gap: 10 }}>
            {templates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onInsertTemplate?.(template.id)}
                style={templateButtonStyle}
              >
                <div style={{ fontWeight: 600 }}>{template.label}</div>
                <div style={{ marginTop: 4, color: "#62748c", fontSize: 13 }}>{template.value}</div>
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

const containerStyle: CSSProperties = {
  borderRadius: 24,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  padding: 20,
  boxShadow: "0 18px 48px rgba(15, 23, 42, 0.08)",
  color: "#203047",
};

const headerLabelStyle: CSSProperties = {
  fontSize: 12,
  color: "#5b7aa5",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const inputStyle: CSSProperties = {
  width: "100%",
  marginTop: 16,
  padding: "12px 14px",
  borderRadius: 14,
  border: "1px solid rgba(18, 32, 56, 0.1)",
};

function tabStyle(active: boolean): CSSProperties {
  return {
    padding: "8px 10px",
    borderRadius: 999,
    border: active ? "1px solid rgba(47, 128, 237, 0.4)" : "1px solid rgba(18, 32, 56, 0.08)",
    background: active ? "rgba(47, 128, 237, 0.12)" : "#ffffff",
  };
}

const symbolButtonStyle: CSSProperties = {
  padding: "8px 12px",
  borderRadius: 12,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
};

const smallChipStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 999,
  background: "#ffffff",
  border: "1px solid rgba(18, 32, 56, 0.08)",
};

const templateButtonStyle: CSSProperties = {
  textAlign: "left",
  padding: 14,
  borderRadius: 16,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#ffffff",
};
