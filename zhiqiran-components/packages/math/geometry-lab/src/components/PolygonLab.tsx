import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { PolygonLabProps } from "../types";
import { SVG_HEIGHT, SVG_WIDTH, boardStyle, centroid, chipRowStyle, chipStyle, clampToBounds, fromSvg, getThemeColors, polygonArea, polygonPerimeter, renderGrid, svgStyle, toSvg } from "./geometry-helpers";

const titleStyle: CSSProperties = { margin: 0, fontSize: 20, color: "#111827" };

export function PolygonLab({
  polygonType,
  vertices,
  showInteriorAngles,
  showExteriorAngles,
  showDiagonals,
  showArea,
  allowVertexDrag,
  title = "polygon_lab",
  compact = false,
}: PolygonLabProps) {
  const colors = getThemeColors("contrast");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingVertexIndexRef = useRef<number | null>(null);
  const [draftVertices, setDraftVertices] = useState(vertices);
  const [draggingVertexIndex, setDraggingVertexIndex] = useState<number | null>(null);

  useEffect(() => {
    setDraftVertices(vertices);
  }, [vertices]);

  const displayedVertices = allowVertexDrag ? draftVertices : vertices;
  const center = centroid(displayedVertices);
  const svgPoints = displayedVertices.map((item) => toSvg(item));
  const polygonPoints = svgPoints.map((item) => `${item.x},${item.y}`).join(" ");

  function updateDraggedVertex(clientX: number, clientY: number) {
    if (draggingVertexIndexRef.current === null) {
      return;
    }
    const svg = svgRef.current;
    if (!svg) {
      return;
    }
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) {
      return;
    }
    const nextSvgPoint = {
      x: ((clientX - bounds.left) / bounds.width) * SVG_WIDTH,
      y: ((clientY - bounds.top) / bounds.height) * SVG_HEIGHT,
    };
    if (!Number.isFinite(nextSvgPoint.x) || !Number.isFinite(nextSvgPoint.y)) {
      return;
    }
    const nextVertex = clampToBounds(fromSvg(nextSvgPoint));
    if (!Number.isFinite(nextVertex.x) || !Number.isFinite(nextVertex.y)) {
      return;
    }
    setDraftVertices((current) =>
      current.map((vertex, index) => (index === draggingVertexIndexRef.current ? nextVertex : vertex)),
    );
  }

  function handleVertexPointerDown(index: number) {
    return (event: ReactPointerEvent<SVGCircleElement>) => {
      if (!allowVertexDrag) {
        return;
      }
      event.preventDefault();
      draggingVertexIndexRef.current = index;
      setDraggingVertexIndex(index);
      svgRef.current?.setPointerCapture?.(event.pointerId);
      updateDraggedVertex(event.clientX, event.clientY);
    };
  }

  function handleVertexMouseDown(index: number) {
    return (event: ReactMouseEvent<SVGCircleElement>) => {
      if (!allowVertexDrag) {
        return;
      }
      event.preventDefault();
      draggingVertexIndexRef.current = index;
      setDraggingVertexIndex(index);
      updateDraggedVertex(event.clientX, event.clientY);
    };
  }

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!allowVertexDrag || draggingVertexIndexRef.current === null) {
      return;
    }
    updateDraggedVertex(event.clientX, event.clientY);
  }

  function handleMouseMove(event: ReactMouseEvent<SVGSVGElement>) {
    if (!allowVertexDrag || draggingVertexIndexRef.current === null) {
      return;
    }
    updateDraggedVertex(event.clientX, event.clientY);
  }

  function stopDragging(pointerId?: number) {
    if (draggingVertexIndexRef.current === null) {
      return;
    }
    const svg = svgRef.current;
    if (pointerId !== undefined && svg?.hasPointerCapture?.(pointerId)) {
      svg.releasePointerCapture(pointerId);
    }
    draggingVertexIndexRef.current = null;
    setDraggingVertexIndex(null);
  }

  return (
    <article style={boardStyle("contrast", compact)}>
      {!compact && title ? (
        <div>
          <h3 style={titleStyle}>{title}</h3>
          <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: 13 }}>多边形实验板，用于讲内角、外角、对角线和面积拆分。</p>
        </div>
      ) : null}
      <svg
        ref={svgRef}
        viewBox="0 0 520 320"
        style={{ ...svgStyle("contrast", compact), touchAction: allowVertexDrag ? "none" : undefined }}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => stopDragging(event.pointerId)}
        onPointerCancel={(event) => stopDragging(event.pointerId)}
        onMouseMove={handleMouseMove}
        onMouseUp={() => stopDragging()}
        onMouseLeave={() => stopDragging()}
      >
        {renderGrid("contrast")}
        <polygon points={polygonPoints} fill="rgba(56, 189, 248, 0.12)" stroke={colors.accent} strokeWidth={3} />
        {showDiagonals
          ? svgPoints.slice(2).map((point, index) => (
              <line
                key={`diag-${index}`}
                x1={svgPoints[0]!.x}
                y1={svgPoints[0]!.y}
                x2={point.x}
                y2={point.y}
                stroke={colors.accentAlt}
                strokeDasharray="6 6"
                strokeWidth={2}
              />
            ))
          : null}
        {svgPoints.map((point, index) => (
          <g key={`vertex-${index}`}>
            {allowVertexDrag ? (
              <circle
                cx={point.x}
                cy={point.y}
                r={14}
                fill="transparent"
                pointerEvents="all"
                style={{ cursor: draggingVertexIndex === index ? "grabbing" : "grab" }}
                onPointerDown={handleVertexPointerDown(index)}
                onMouseDown={handleVertexMouseDown(index)}
              />
            ) : null}
            <circle
              cx={point.x}
              cy={point.y}
              r={6}
              fill={colors.point}
              style={{ cursor: allowVertexDrag ? (draggingVertexIndex === index ? "grabbing" : "grab") : "default" }}
              onPointerDown={allowVertexDrag ? handleVertexPointerDown(index) : undefined}
              onMouseDown={allowVertexDrag ? handleVertexMouseDown(index) : undefined}
            />
            <text x={point.x + 8} y={point.y - 10} fill={colors.text} fontSize={12} fontWeight={600}>
              {String.fromCharCode(65 + index)}
            </text>
          </g>
        ))}
        {showArea ? (
          <text x={toSvg(center).x + 8} y={toSvg(center).y} fill={colors.text} fontSize={14} fontWeight={600}>
            Area {polygonArea(displayedVertices).toFixed(2)}
          </text>
        ) : null}
        {showInteriorAngles ? <text x="36" y="30" fill={colors.text} fontSize={12}>显示内角</text> : null}
        {showExteriorAngles ? <text x="120" y="30" fill={colors.text} fontSize={12}>显示外角</text> : null}
      </svg>
      <div style={chipRowStyle()}>
        <span style={chipStyle("contrast", compact)}>类型：{polygonType}</span>
        <span style={chipStyle("contrast", compact)}>顶点数：{displayedVertices.length}</span>
        <span style={chipStyle("contrast", compact)}>周长：{polygonPerimeter(displayedVertices).toFixed(2)}</span>
        <span style={chipStyle("contrast", compact)}>{allowVertexDrag ? "允许拖顶点" : "锁定顶点"}</span>
      </div>
    </article>
  );
}
