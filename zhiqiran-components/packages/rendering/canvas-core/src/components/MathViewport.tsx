import { useEffect } from "react";
import type { PropsWithChildren } from "react";
import type { MathViewportRenderProps } from "@zhiqiran/protocol";
import { useMathCanvasContext } from "../context/math-canvas-context";
import { clampRange } from "../utils/viewport";

export type MathViewportProps = Partial<MathViewportRenderProps>;

export function MathViewport({
  xRange,
  yRange,
  zoomable,
  panable,
  minZoom,
  maxZoom,
  snapViewport,
  children,
}: PropsWithChildren<MathViewportProps>) {
  const { viewport, setViewport } = useMathCanvasContext();

  useEffect(() => {
    const nextViewport: MathViewportRenderProps = {
      xRange: clampRange(xRange ?? viewport.xRange),
      yRange: clampRange(yRange ?? viewport.yRange),
      zoomable: zoomable ?? viewport.zoomable,
      panable: panable ?? viewport.panable,
      minZoom: minZoom ?? viewport.minZoom,
      maxZoom: maxZoom ?? viewport.maxZoom,
      snapViewport: snapViewport ?? viewport.snapViewport,
    };

    const isSameViewport =
      nextViewport.xRange[0] === viewport.xRange[0] &&
      nextViewport.xRange[1] === viewport.xRange[1] &&
      nextViewport.yRange[0] === viewport.yRange[0] &&
      nextViewport.yRange[1] === viewport.yRange[1] &&
      nextViewport.zoomable === viewport.zoomable &&
      nextViewport.panable === viewport.panable &&
      nextViewport.minZoom === viewport.minZoom &&
      nextViewport.maxZoom === viewport.maxZoom &&
      nextViewport.snapViewport === viewport.snapViewport;

    if (!isSameViewport) {
      setViewport(nextViewport);
    }
  }, [maxZoom, minZoom, panable, setViewport, snapViewport, viewport, xRange, yRange, zoomable]);

  return <>{children}</>;
}
