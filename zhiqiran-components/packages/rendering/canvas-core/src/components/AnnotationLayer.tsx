import { useEffect, useMemo, useState } from "react";
import type { AnnotationLayerRenderProps } from "@zhiqiran/protocol";
import type { CanvasAnnotation } from "@zhiqiran/shared-types";
import { useMathCanvasContext } from "../context/math-canvas-context";

export interface AnnotationLayerProps extends AnnotationLayerRenderProps {
  annotations: CanvasAnnotation[];
}

interface RenderedAnnotation {
  annotation: CanvasAnnotation;
  status: "entering" | "active" | "exiting";
}

export function AnnotationLayer({
  annotations,
  defaultStyle,
  stackingOrder,
  collisionAvoidance = true,
}: AnnotationLayerProps) {
  const { theme, toSvgPoint, xToSvg } = useMathCanvasContext();
  const [renderedAnnotations, setRenderedAnnotations] = useState<RenderedAnnotation[]>(
    annotations.map((annotation) => ({ annotation, status: "active" })),
  );

  useEffect(() => {
    setRenderedAnnotations((current) => {
      const nextMap = new Map(annotations.map((annotation) => [annotation.id, annotation]));
      const currentMap = new Map(current.map((item) => [item.annotation.id, item]));

      const merged: RenderedAnnotation[] = [];

      for (const item of current) {
        const nextAnnotation = nextMap.get(item.annotation.id);
        if (!nextAnnotation) {
          merged.push({ ...item, status: "exiting" });
          continue;
        }

        merged.push({
          annotation: nextAnnotation,
          status: item.status === "entering" ? "entering" : "active",
        });
      }

      for (const annotation of annotations) {
        if (!currentMap.has(annotation.id)) {
          merged.push({ annotation, status: "entering" });
        }
      }

      return merged;
    });
  }, [annotations]);

  useEffect(() => {
    const enterTimer = window.setTimeout(() => {
      setRenderedAnnotations((current) =>
        current.map((item) => (item.status === "entering" ? { ...item, status: "active" } : item)),
      );
    }, 24);
    const exitTimer = window.setTimeout(() => {
      setRenderedAnnotations((current) => current.filter((item) => item.status !== "exiting"));
    }, 260);

    return () => {
      window.clearTimeout(enterTimer);
      window.clearTimeout(exitTimer);
    };
  }, [renderedAnnotations]);

  const transitionStyle = useMemo(
    () =>
      ({
        transition:
          "opacity 240ms ease, transform 280ms ease, stroke 260ms ease, fill 260ms ease",
      }) as const,
    [],
  );

  return (
    <g
      data-layer="annotation-layer"
      data-stacking-order={stackingOrder}
      data-collision-avoidance={collisionAvoidance}
      pointerEvents="none"
    >
      {renderedAnnotations.map(({ annotation, status }, index) => {
        const style = {
          color: annotation.style?.color ?? defaultStyle?.color ?? theme.annotationColor,
          background:
            annotation.style?.background ?? defaultStyle?.background ?? "rgba(7, 17, 31, 0.92)",
          borderColor:
            annotation.style?.borderColor ?? defaultStyle?.borderColor ?? theme.annotationColor,
          lineWidth: annotation.style?.lineWidth ?? defaultStyle?.lineWidth ?? 2,
          dasharray: annotation.style?.dasharray ?? defaultStyle?.dasharray,
          fontSize: annotation.style?.fontSize ?? defaultStyle?.fontSize ?? 12,
        };
        const offsetY = collisionAvoidance ? (index % 3) * 12 : 0;
        const opacity = status === "exiting" ? 0 : 1;
        const translateY = status === "entering" ? -8 : status === "exiting" ? -10 : 0;

        if (annotation.type === "label") {
          const point = toSvgPoint(annotation.position);
          return (
            <g
              key={annotation.id}
              transform={`translate(${point.x} ${point.y - 8 - offsetY + translateY})`}
              opacity={opacity}
              style={transitionStyle}
            >
              <text
                x={0}
                y={0}
                fill={style.color}
                fontSize={style.fontSize}
                textAnchor="middle"
                paintOrder="stroke"
                stroke={theme.background}
                strokeWidth={3}
              >
                {annotation.text}
              </text>
            </g>
          );
        }

        if (annotation.type === "circle") {
          const center = toSvgPoint(annotation.center);
          const radius =
            annotation.radiusUnit === "screen"
              ? annotation.radius
              : Math.abs(xToSvg(annotation.center.x + annotation.radius) - xToSvg(annotation.center.x));
          return (
            <circle
              key={annotation.id}
              cx={center.x}
              cy={center.y}
              r={radius}
              fill="none"
              stroke={style.color}
              strokeWidth={style.lineWidth}
              strokeDasharray={style.dasharray}
              opacity={opacity}
              style={transitionStyle}
            />
          );
        }

        if (annotation.type === "arrow") {
          const from = toSvgPoint(annotation.from);
          const to = toSvgPoint(annotation.to);
          return (
            <g key={annotation.id} opacity={opacity} style={transitionStyle}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={style.color}
                strokeWidth={style.lineWidth}
                markerEnd="url(#annotation-arrow-marker)"
                style={transitionStyle}
              />
              {annotation.text && (
                <text
                  x={(from.x + to.x) / 2}
                  y={(from.y + to.y) / 2 - 8}
                  fill={style.color}
                  fontSize={style.fontSize}
                  textAnchor="middle"
                  paintOrder="stroke"
                  stroke={theme.background}
                  strokeWidth={3}
                  style={transitionStyle}
                >
                  {annotation.text}
                </text>
              )}
            </g>
          );
        }

        const bubblePoint = toSvgPoint(annotation.position);
        const width = Math.max(96, annotation.text.length * 9 + 24);
        const height = 34;
        const bubbleY = bubblePoint.y - offsetY;
        return (
          <g
            key={annotation.id}
            opacity={opacity}
            transform={`translate(0 ${translateY})`}
            style={transitionStyle}
          >
            <rect
              x={bubblePoint.x - width / 2}
              y={bubbleY - height - 14}
              width={width}
              height={height}
              rx={10}
              fill={style.background}
              stroke={style.borderColor}
              strokeWidth={1.5}
              style={transitionStyle}
            />
            <path
              d={`M ${bubblePoint.x - 8} ${bubbleY - 14} L ${bubblePoint.x} ${bubbleY - 4} L ${bubblePoint.x + 8} ${bubbleY - 14}`}
              fill={style.background}
              stroke={style.borderColor}
              strokeWidth={1.5}
              style={transitionStyle}
            />
            <text
              x={bubblePoint.x}
              y={bubbleY - 28}
              fill={style.color}
              fontSize={style.fontSize}
              textAnchor="middle"
              dominantBaseline="central"
              style={transitionStyle}
            >
              {annotation.text}
            </text>
          </g>
        );
      })}
      <defs>
        <marker
          id="annotation-arrow-marker"
          markerWidth="8"
          markerHeight="8"
          refX="6"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L0,6 L6,3 z" fill={theme.annotationColor} />
        </marker>
      </defs>
    </g>
  );
}
