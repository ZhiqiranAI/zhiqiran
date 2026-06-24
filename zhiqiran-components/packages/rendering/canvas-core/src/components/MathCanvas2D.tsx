import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { MathCanvas2DRenderProps, MathViewportRenderProps } from "@zhiqiran/protocol";
import type { Point2D } from "@zhiqiran/shared-types";
import { MathCanvasContext } from "../context/math-canvas-context";
import { easeInOutCubic, interpolateViewport, isViewportEqual } from "../utils/animation";
import { resolvePadding, resolveTheme } from "../utils/theme";
import { clampRange } from "../utils/viewport";

export interface MathCanvas2DProps extends MathCanvas2DRenderProps {
  viewport?: Partial<MathViewportRenderProps>;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function MathCanvas2D({
  width,
  height,
  background,
  padding,
  theme,
  preserveAspectRatio = "xMidYMid meet",
  animationEnabled = true,
  preserveUnitAspectRatio = true,
  viewport,
  className,
  style,
  children,
}: MathCanvas2DProps) {
  const clipPathId = useId();
  const resolvedPadding = useMemo(() => resolvePadding(padding), [padding]);
  const resolvedTheme = useMemo(() => resolveTheme(theme), [theme]);
  const createViewportState = (): MathViewportRenderProps => ({
    xRange: clampRange(viewport?.xRange ?? [-10, 10]),
    yRange: clampRange(viewport?.yRange ?? [-10, 10]),
    zoomable: viewport?.zoomable ?? true,
    panable: viewport?.panable ?? true,
    minZoom: viewport?.minZoom ?? 0.25,
    maxZoom: viewport?.maxZoom ?? 8,
    snapViewport: viewport?.snapViewport ?? false,
  });
  const [targetViewportState, setTargetViewportState] = useState<MathViewportRenderProps>(createViewportState);
  const [displayViewportState, setDisplayViewportState] = useState<MathViewportRenderProps>(createViewportState);
  const [interactionFrozen, setInteractionFrozen] = useState(false);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const displayViewportRef = useRef<MathViewportRenderProps>(displayViewportState);

  useEffect(() => {
    displayViewportRef.current = displayViewportState;
  }, [displayViewportState]);

  useEffect(() => {
    const nextViewport = createViewportState();
    setTargetViewportState((currentViewport) =>
      isViewportEqual(currentViewport, nextViewport) ? currentViewport : nextViewport,
    );
  }, [viewport?.maxZoom, viewport?.minZoom, viewport?.panable, viewport?.snapViewport, viewport?.xRange, viewport?.yRange, viewport?.zoomable]);

  useEffect(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    if (!animationEnabled || isViewportEqual(displayViewportRef.current, targetViewportState)) {
      displayViewportRef.current = targetViewportState;
      setDisplayViewportState(targetViewportState);
      return undefined;
    }

    const animationDuration = 360;
    const startedAt = performance.now();
    const fromViewport = displayViewportRef.current;

    const updateFrame = (timestamp: number) => {
      const progress = Math.min(1, (timestamp - startedAt) / animationDuration);
      const easedProgress = easeInOutCubic(progress);
      const nextViewport = interpolateViewport(fromViewport, targetViewportState, easedProgress);
      displayViewportRef.current = nextViewport;
      setDisplayViewportState(nextViewport);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(updateFrame);
      }
    };

    animationFrameRef.current = requestAnimationFrame(updateFrame);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [animationEnabled, targetViewportState]);

  const innerBounds = useMemo(() => {
    const availableBounds = {
      x: resolvedPadding.left,
      y: resolvedPadding.top,
      width: Math.max(1, width - resolvedPadding.left - resolvedPadding.right),
      height: Math.max(1, height - resolvedPadding.top - resolvedPadding.bottom),
    };

    if (!preserveUnitAspectRatio) {
      return availableBounds;
    }

    const [xMin, xMax] = clampRange(displayViewportState.xRange);
    const [yMin, yMax] = clampRange(displayViewportState.yRange);
    const xUnits = Math.max(1, xMax - xMin);
    const yUnits = Math.max(1, yMax - yMin);
    const unitScale = Math.min(availableBounds.width / xUnits, availableBounds.height / yUnits);
    const plotWidth = xUnits * unitScale;
    const plotHeight = yUnits * unitScale;

    return {
      x: availableBounds.x + (availableBounds.width - plotWidth) / 2,
      y: availableBounds.y + (availableBounds.height - plotHeight) / 2,
      width: plotWidth,
      height: plotHeight,
    };
  }, [
    height,
    preserveUnitAspectRatio,
    resolvedPadding.bottom,
    resolvedPadding.left,
    resolvedPadding.right,
    resolvedPadding.top,
    displayViewportState.xRange,
    displayViewportState.yRange,
    width,
  ]);

  const contextValue = useMemo(() => {
    const [xMin, xMax] = clampRange(displayViewportState.xRange);
    const [yMin, yMax] = clampRange(displayViewportState.yRange);

    const xToSvg = (value: number) =>
      innerBounds.x + ((value - xMin) / (xMax - xMin)) * innerBounds.width;
    const yToSvg = (value: number) =>
      innerBounds.y + (1 - (value - yMin) / (yMax - yMin)) * innerBounds.height;
    const normalizedXRange = clampRange(displayViewportState.xRange);
    const normalizedYRange = clampRange(displayViewportState.yRange);

    return {
      width,
      height,
      padding: resolvedPadding,
      innerBounds,
      theme: resolvedTheme,
      viewport: {
        ...displayViewportState,
        xRange: normalizedXRange,
        yRange: normalizedYRange,
      },
      interactionFrozen,
      setViewport(nextViewport: MathViewportRenderProps) {
        const normalizedViewport = {
          ...nextViewport,
          xRange: clampRange(nextViewport.xRange),
          yRange: clampRange(nextViewport.yRange),
        };
        setTargetViewportState((currentViewport) =>
          isViewportEqual(currentViewport, normalizedViewport) ? currentViewport : normalizedViewport,
        );
      },
      setInteractionFrozen,
      xToSvg,
      yToSvg,
      toSvgPoint(point: Point2D) {
        return {
          x: xToSvg(point.x),
          y: yToSvg(point.y),
        };
      },
      toMathPoint(clientX: number, clientY: number) {
        const x = xMin + ((clientX - innerBounds.x) / innerBounds.width) * (xMax - xMin);
        const y = yMin + (1 - (clientY - innerBounds.y) / innerBounds.height) * (yMax - yMin);
        return { x, y };
      },
    };
  }, [displayViewportState, height, innerBounds, interactionFrozen, resolvedPadding, resolvedTheme, width]);

  return (
    <MathCanvasContext.Provider value={contextValue}>
      <div
        className={className}
        style={{
          position: "relative",
          width,
          height,
          borderRadius: 20,
          overflow: "hidden",
          background: background ?? resolvedTheme.background,
          boxShadow: "0 24px 80px rgba(5, 12, 24, 0.45)",
          transition: animationEnabled ? "box-shadow 180ms ease, background 320ms ease, width 320ms ease, height 320ms ease" : undefined,
          ...style,
        }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio={preserveAspectRatio}
          role="img"
          aria-label="数学画布"
          style={{
            display: "block",
            transition: animationEnabled ? "width 320ms ease, height 320ms ease" : undefined,
          }}
        >
          <defs>
            <clipPath id={clipPathId}>
              <rect
                x={innerBounds.x}
                y={innerBounds.y}
                width={innerBounds.width}
                height={innerBounds.height}
                rx={18}
              />
            </clipPath>
          </defs>
          <rect
            x={0}
            y={0}
            width={width}
            height={height}
            fill={background ?? resolvedTheme.background}
            style={{ transition: animationEnabled ? "fill 320ms ease" : undefined }}
          />
          <rect
            x={innerBounds.x}
            y={innerBounds.y}
            width={innerBounds.width}
            height={innerBounds.height}
            rx={18}
            fill={resolvedTheme.surface}
            stroke={resolvedTheme.gridColor}
            style={{
              transition: animationEnabled
                ? "x 320ms ease, y 320ms ease, width 320ms ease, height 320ms ease, fill 320ms ease"
                : undefined,
            }}
          />
          <g clipPath={`url(#${clipPathId})`}>{children}</g>
          <rect
            x={innerBounds.x}
            y={innerBounds.y}
            width={innerBounds.width}
            height={innerBounds.height}
            rx={18}
            fill="rgba(8, 18, 36, 0.22)"
            stroke="rgba(124, 173, 255, 0.18)"
            opacity={interactionFrozen ? 1 : 0}
            pointerEvents="none"
            style={{
              transition: animationEnabled ? "opacity 260ms ease, x 320ms ease, y 320ms ease, width 320ms ease, height 320ms ease" : undefined,
            }}
          />
          <text
            x={innerBounds.x + innerBounds.width / 2}
            y={innerBounds.y + 28}
            textAnchor="middle"
            fill={resolvedTheme.labelColor}
            fontSize={13}
            opacity={interactionFrozen ? 0.95 : 0}
            pointerEvents="none"
            style={{ transition: animationEnabled ? "opacity 220ms ease" : undefined }}
          >
            交互已冻结
          </text>
        </svg>
      </div>
    </MathCanvasContext.Provider>
  );
}
