import type { MathViewportRenderProps } from "@zhiqiran/protocol";

export function easeInOutCubic(progress: number): number {
  return progress < 0.5
    ? 4 * progress * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 3) / 2;
}

export function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

export function interpolateViewport(
  from: MathViewportRenderProps,
  to: MathViewportRenderProps,
  progress: number,
): MathViewportRenderProps {
  return {
    ...to,
    xRange: [
      lerp(from.xRange[0], to.xRange[0], progress),
      lerp(from.xRange[1], to.xRange[1], progress),
    ],
    yRange: [
      lerp(from.yRange[0], to.yRange[0], progress),
      lerp(from.yRange[1], to.yRange[1], progress),
    ],
  };
}

export function isViewportEqual(
  left: MathViewportRenderProps,
  right: MathViewportRenderProps,
): boolean {
  return (
    left.xRange[0] === right.xRange[0] &&
    left.xRange[1] === right.xRange[1] &&
    left.yRange[0] === right.yRange[0] &&
    left.yRange[1] === right.yRange[1] &&
    left.zoomable === right.zoomable &&
    left.panable === right.panable &&
    left.minZoom === right.minZoom &&
    left.maxZoom === right.maxZoom &&
    left.snapViewport === right.snapViewport
  );
}
