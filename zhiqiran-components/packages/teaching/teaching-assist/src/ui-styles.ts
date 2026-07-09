import type { CSSProperties } from "react";

export const panelSurfaceStyle: CSSProperties = {
  borderRadius: 8,
  border: "1px solid rgba(18, 32, 56, 0.12)",
  background: "#ffffff",
  padding: 18,
  boxShadow: "0 16px 36px rgba(15, 23, 42, 0.08)",
  color: "#203047",
};

export const cardInsetStyle: CSSProperties = {
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#f7f9fc",
};

export const chipStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: 28,
  padding: "4px 8px",
  borderRadius: 6,
  border: "1px solid rgba(18, 32, 56, 0.08)",
  background: "#f7f9fc",
  fontSize: 12,
  color: "#5f6f86",
};

export function actionButtonStyle(variant: "primary" | "secondary" | "ghost"): CSSProperties {
  const base: CSSProperties = {
    minHeight: 38,
    padding: "8px 12px",
    borderRadius: 6,
    border: "1px solid rgba(18, 32, 56, 0.12)",
    fontWeight: 700,
    letterSpacing: "0.02em",
    cursor: "pointer",
    boxShadow: "0 8px 16px rgba(15, 23, 42, 0.08)",
  };

  if (variant === "primary") {
    return {
      ...base,
      borderColor: "rgba(37, 99, 235, 0.22)",
      background: "linear-gradient(180deg, #2f6df6 0%, #1d4ed8 100%)",
      color: "#f8fbff",
      boxShadow: "0 12px 22px rgba(37, 99, 235, 0.24)",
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
