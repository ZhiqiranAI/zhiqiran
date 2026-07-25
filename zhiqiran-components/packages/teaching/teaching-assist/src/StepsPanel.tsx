import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

import type { StepsPanelProps } from "./types/public-types";
import { actionButtonStyle, cardInsetStyle, panelSurfaceStyle } from "./ui-styles";

export function StepsPanel({
  steps,
  showNumbers,
  collapsible,
  highlightCurrentStep,
  allowReplay,
  collapsed = false,
  onReplay,
  title = "步骤面板",
}: StepsPanelProps) {
  const [panelCollapsed, setPanelCollapsed] = useState(collapsed);

  useEffect(() => {
    setPanelCollapsed(collapsed);
  }, [collapsed]);

  return (
    <section style={containerStyle}>
      <div style={headerStyle}>
        <div>
          <div style={eyebrowStyle}>{title}</div>
          <div style={{ marginTop: 4, fontSize: 18, fontWeight: 700 }}>解题步骤</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {allowReplay && onReplay && (
            <button type="button" onClick={onReplay} style={actionButtonStyle("secondary")}>
              回看讲解步骤
            </button>
          )}
          {collapsible && (
            <button
              type="button"
              onClick={() => setPanelCollapsed((current) => !current)}
              style={actionButtonStyle(panelCollapsed ? "ghost" : "secondary")}
              aria-expanded={!panelCollapsed}
            >
              {panelCollapsed ? "展开步骤" : "收起步骤"}
            </button>
          )}
        </div>
      </div>
      {!panelCollapsed && (
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          {steps.map((step, index) => {
            return (
              <div key={step.id} style={stepStyle(step.status ?? "pending", highlightCurrentStep)}>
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
  ...panelSurfaceStyle,
};

const headerStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "flex-start",
};

const eyebrowStyle: CSSProperties = {
  fontSize: 12,
  letterSpacing: "0.08em",
  color: "#5b7aa5",
};

function stepStyle(
  status: "pending" | "current" | "completed",
  highlightCurrentStep: boolean,
): CSSProperties {
  const isCurrent = highlightCurrentStep && status === "current";
  const isCompleted = status === "completed";
  return {
    ...cardInsetStyle,
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    gap: 12,
    padding: 14,
    background: isCurrent
      ? "linear-gradient(180deg, rgba(227, 242, 253, 1) 0%, rgba(243, 248, 255, 1) 100%)"
      : isCompleted
        ? "linear-gradient(180deg, rgba(240, 253, 244, 1) 0%, rgba(247, 252, 249, 1) 100%)"
        : "#f7f9fc",
    borderColor: isCurrent
      ? "rgba(59, 130, 246, 0.24)"
      : isCompleted
        ? "rgba(22, 163, 74, 0.18)"
        : "rgba(18, 32, 56, 0.08)",
  };
}

const indexStyle: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 6,
  display: "grid",
  placeItems: "center",
  background: "#2f80ed",
  color: "#ffffff",
  fontSize: 13,
  fontWeight: 700,
};
