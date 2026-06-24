import { useEffect } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { InteractionLayerRenderProps, PointerEventPayload } from "@zhiqiran/protocol";
import { useMathCanvasContext } from "../context/math-canvas-context";

export interface InteractionLayerProps extends InteractionLayerRenderProps {
  onPointerMove?: (payload: PointerEventPayload) => void;
  onCanvasClick?: (payload: PointerEventPayload) => void;
}

export function InteractionLayer({
  enablePointerTracking = true,
  enableClickSelection = true,
  frozen,
  cursor = "crosshair",
  onPointerMove,
  onCanvasClick,
}: InteractionLayerProps) {
  const {
    width,
    height,
    interactionFrozen,
    setInteractionFrozen,
    toMathPoint,
  } = useMathCanvasContext();

  const isFrozen = frozen ?? interactionFrozen;

  useEffect(() => {
    if (frozen !== undefined && frozen !== interactionFrozen) {
      setInteractionFrozen(frozen);
    }
  }, [frozen, interactionFrozen, setInteractionFrozen]);

  const toPayload = (event: ReactPointerEvent<SVGRectElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      position: toMathPoint(event.clientX - rect.left, event.clientY - rect.top),
      pointerType: event.pointerType,
    };
  };

  return (
    <rect
      x={0}
      y={0}
      width={width}
      height={height}
      fill="transparent"
      style={{ cursor: isFrozen ? "not-allowed" : cursor }}
      onPointerMove={
        !isFrozen && enablePointerTracking && onPointerMove
          ? (event) => onPointerMove(toPayload(event))
          : undefined
      }
              onPointerUp={
        !isFrozen && enableClickSelection && onCanvasClick
          ? (event) => onCanvasClick(toPayload(event))
          : undefined
      }
    />
  );
}
