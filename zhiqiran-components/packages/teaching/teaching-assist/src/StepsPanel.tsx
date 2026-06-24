import { useState } from "react";
import type { CSSProperties } from "react";

import type { StepsPanelProps } from "./types/public-types";

export function StepsPanel({
  steps,
  showNumbers,
  collapsible,
  highlightCurrentStep,
  allowReplay,
  collapsed = false,
  onReplay,
  title = "steps_panel",
}: StepsPanelProps) {
  const [panelCollapsed, setPanelCollapsed] = useState(collapsed);

  return (
    <section style={containerStyle}>
      <div style={headerStyle}>
        <div>
          <div style={eyebrowStyle}>{title}</div>
          <div style={{ marginTop: 4, fontSize: 18, fontWeight: 700 }}>解题步骤</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {allowReplay && (
            <button type="button" onClick={onReplay} style={headerButtonStyle}>
              回放
            </button>
          )}
          {collapsible && (
            <button
              type="button"
              onClick={() => setPanelCollapsed((current) => !current)}
              style={headerButtonStyle}
            >
              {panelCollapsed ? "展开" : "折叠"}
            </button>
          )}
        </div>
      </div>
      {!panelCollapsed && (
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          {steps.map((step, index) => {
            const highlighted =
              highlightCurrentStep && (step.status === "current" || step.status === "completed");
            return (
              <div key={step.id} style={stepStyle(highlighted)}>
                {showNumbers && <div style={indexStyle}>{index + 1}</div>}
                <div>
                  <div style={{ fontWeight: 600 }}>{step.content}</div>
                  {step.reason && (
                    <div style={{ marginTop: 4, fontSize: 13, color: "#62748c" }}>{step.reason}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

const containerStyle: CSSProperties = {
  borderRadius: 22,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  padding: 18,
  boxShadow: "0 16px 44px rgba(15, 23, 42, 0.08)",
};

const headerStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "flex-start",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

const headerButtonStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: 12,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#f7f9fc",
};

function stepStyle(highlighted: boolean): CSSProperties {
  return {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    background: highlighted ? "rgba(47, 128, 237, 0.08)" : "#f7f9fc",
  };
}

const indexStyle: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 999,
  display: "grid",
  placeItems: "center",
  background: "#2f80ed",
  color: "#ffffff",
  fontSize: 13,
  fontWeight: 700,
};
