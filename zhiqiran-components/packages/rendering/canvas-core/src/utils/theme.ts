import type { CanvasTheme, Padding, PaddingInput } from "@zhiqiran/shared-types";

export const defaultCanvasTheme: CanvasTheme = {
  background: "#07111f",
  surface: "#0f1b2d",
  gridColor: "rgba(95, 131, 255, 0.18)",
  axisColor: "#9fb5ff",
  labelColor: "#d5dfff",
  textColor: "#f4f7ff",
  accentColor: "#65d1ff",
  annotationColor: "#ffd166",
  selectionColor: "#ff6b6b",
  fontFamily: "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif",
};

export function resolvePadding(input?: PaddingInput): Padding {
  if (typeof input === "number") {
    return {
      top: input,
      right: input,
      bottom: input,
      left: input,
    };
  }

  return {
    top: input?.top ?? 24,
    right: input?.right ?? 24,
    bottom: input?.bottom ?? 24,
    left: input?.left ?? 24,
  };
}

export function resolveTheme(theme?: Partial<CanvasTheme>): CanvasTheme {
  return {
    ...defaultCanvasTheme,
    ...theme,
  };
}
