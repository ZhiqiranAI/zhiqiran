import { createContext, useContext } from "react";
import type { Padding, Point2D, Rect2D } from "@zhiqiran/shared-types";
import type { CanvasTheme } from "@zhiqiran/shared-types";
import type { MathViewportRenderProps } from "@zhiqiran/protocol";

export interface MathCanvasContextValue {
  width: number;
  height: number;
  padding: Padding;
  innerBounds: Rect2D;
  theme: CanvasTheme;
  viewport: MathViewportRenderProps;
  interactionFrozen: boolean;
  setViewport(nextViewport: MathViewportRenderProps): void;
  setInteractionFrozen(nextValue: boolean): void;
  xToSvg(x: number): number;
  yToSvg(y: number): number;
  toSvgPoint(point: Point2D): Point2D;
  toMathPoint(clientX: number, clientY: number): Point2D;
}

export const MathCanvasContext = createContext<MathCanvasContextValue | null>(null);

export function useMathCanvasContext(): MathCanvasContextValue {
  const context = useContext(MathCanvasContext);
  if (!context) {
    throw new Error("Math canvas components 必须在 <MathCanvas2D> 内使用。");
  }

  return context;
}
