import type { CSSProperties, ReactNode } from "react";
import type { Point2D } from "@zhiqiran/shared-types";
import type { GeometryPoint, GeometryTheme } from "../types";

export const SVG_WIDTH = 520;
export const SVG_HEIGHT = 320;
const PADDING = 36;
const DEFAULT_BOUNDS = { minX: -8, maxX: 8, minY: -6, maxY: 6 } as const;

export function toSvg(point: Point2D, bounds = DEFAULT_BOUNDS) {
  const usableWidth = SVG_WIDTH - PADDING * 2;
  const usableHeight = SVG_HEIGHT - PADDING * 2;
  return {
    x: PADDING + ((point.x - bounds.minX) / (bounds.maxX - bounds.minX)) * usableWidth,
    y: SVG_HEIGHT - PADDING - ((point.y - bounds.minY) / (bounds.maxY - bounds.minY)) * usableHeight,
  };
}

export function fromSvg(point: Point2D, bounds = DEFAULT_BOUNDS): Point2D {
  const usableWidth = SVG_WIDTH - PADDING * 2;
  const usableHeight = SVG_HEIGHT - PADDING * 2;
  return {
    x: bounds.minX + ((point.x - PADDING) / usableWidth) * (bounds.maxX - bounds.minX),
    y: bounds.minY + ((SVG_HEIGHT - PADDING - point.y) / usableHeight) * (bounds.maxY - bounds.minY),
  };
}

export function clampToBounds(point: Point2D, bounds = DEFAULT_BOUNDS): Point2D {
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, point.x)),
    y: Math.min(bounds.maxY, Math.max(bounds.minY, point.y)),
  };
}

export function fromPolar(center: Point2D, radius: number, degrees: number): Point2D {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: center.x + radius * Math.cos(radians),
    y: center.y + radius * Math.sin(radians),
  };
}

export function distance(a: Point2D, b: Point2D) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function polygonArea(vertices: Point2D[]) {
  let area = 0;
  for (let index = 0; index < vertices.length; index += 1) {
    const current = vertices[index]!;
    const next = vertices[(index + 1) % vertices.length]!;
    area += current.x * next.y - next.x * current.y;
  }
  return Math.abs(area) / 2;
}

export function polygonPerimeter(vertices: Point2D[]) {
  let total = 0;
  for (let index = 0; index < vertices.length; index += 1) {
    total += distance(vertices[index]!, vertices[(index + 1) % vertices.length]!);
  }
  return total;
}

export function centroid(vertices: Point2D[]): Point2D {
  const total = vertices.reduce(
    (accumulator, item) => ({ x: accumulator.x + item.x, y: accumulator.y + item.y }),
    { x: 0, y: 0 },
  );
  return { x: total.x / vertices.length, y: total.y / vertices.length };
}

export function triangleArea([a, b, c]: [Point2D, Point2D, Point2D]) {
  return Math.abs(a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) / 2;
}

export function angleDegrees(a: Point2D, vertex: Point2D, c: Point2D) {
  const ab = { x: a.x - vertex.x, y: a.y - vertex.y };
  const cb = { x: c.x - vertex.x, y: c.y - vertex.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const mag = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (!mag) {
    return 0;
  }
  const cosine = Math.max(-1, Math.min(1, dot / mag));
  return (Math.acos(cosine) * 180) / Math.PI;
}

export function lineIntersection(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): Point2D | null {
  const determinant = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(determinant) < 1e-6) {
    return null;
  }
  const x =
    ((a1.x * a2.y - a1.y * a2.x) * (b1.x - b2.x) - (a1.x - a2.x) * (b1.x * b2.y - b1.y * b2.x)) /
    determinant;
  const y =
    ((a1.x * a2.y - a1.y * a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x * b2.y - b1.y * b2.x)) /
    determinant;
  return { x, y };
}

export function getThemeColors(theme: GeometryTheme) {
  if (theme === "contrast") {
    return {
      surface: "#0f172a",
      panel: "#111827",
      stroke: "#f8fafc",
      accent: "#38bdf8",
      accentAlt: "#f97316",
      muted: "#94a3b8",
      fill: "rgba(56, 189, 248, 0.18)",
      point: "#f8fafc",
      text: "#f8fafc",
    };
  }
  if (theme === "soft") {
    return {
      surface: "#f8fafc",
      panel: "#eef2ff",
      stroke: "#334155",
      accent: "#6366f1",
      accentAlt: "#ec4899",
      muted: "#64748b",
      fill: "rgba(99, 102, 241, 0.12)",
      point: "#312e81",
      text: "#0f172a",
    };
  }
  return {
    surface: "#ffffff",
    panel: "#f8fafc",
    stroke: "#1f2937",
    accent: "#4f46e5",
    accentAlt: "#f59e0b",
    muted: "#64748b",
    fill: "rgba(79, 70, 229, 0.12)",
    point: "#111827",
    text: "#111827",
  };
}

export function renderGrid(theme: GeometryTheme): ReactNode[] {
  const colors = getThemeColors(theme);
  const lines: ReactNode[] = [];
  for (let value = -8; value <= 8; value += 1) {
    const x = toSvg({ x: value, y: 0 }).x;
    lines.push(
      <line
        key={`vx-${value}`}
        x1={x}
        y1={PADDING}
        x2={x}
        y2={SVG_HEIGHT - PADDING}
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth={value === 0 ? 1.6 : 1}
      />,
    );
  }
  for (let value = -6; value <= 6; value += 1) {
    const y = toSvg({ x: 0, y: value }).y;
    lines.push(
      <line
        key={`hy-${value}`}
        x1={PADDING}
        y1={y}
        x2={SVG_WIDTH - PADDING}
        y2={y}
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth={value === 0 ? 1.6 : 1}
      />,
    );
  }
  lines.push(
    <rect
      key="frame"
      x={PADDING}
      y={PADDING}
      width={SVG_WIDTH - PADDING * 2}
      height={SVG_HEIGHT - PADDING * 2}
      fill="transparent"
      stroke={colors.stroke}
      strokeOpacity={0.12}
      rx={18}
    />,
  );
  return lines;
}

export function boardStyle(theme: GeometryTheme, compact = false): CSSProperties {
  const colors = getThemeColors(theme);
  return {
    display: "grid",
    gap: compact ? 10 : 14,
    padding: compact ? 14 : 18,
    borderRadius: compact ? 18 : 24,
    border: "1px solid rgba(15, 23, 42, 0.08)",
    background: colors.surface,
  };
}

export function svgStyle(theme: GeometryTheme, compact = false): CSSProperties {
  const colors = getThemeColors(theme);
  return {
    width: "100%",
    maxWidth: SVG_WIDTH,
    background: colors.panel,
    borderRadius: compact ? 16 : 22,
    border: "1px solid rgba(15, 23, 42, 0.08)",
  };
}

export function chipRowStyle(): CSSProperties {
  return { display: "flex", flexWrap: "wrap", gap: 10 };
}

export function chipStyle(theme: GeometryTheme, compact = false): CSSProperties {
  const colors = getThemeColors(theme);
  return {
    display: "inline-flex",
    alignItems: "center",
    minHeight: compact ? 28 : 32,
    padding: compact ? "0 10px" : "0 12px",
    borderRadius: 999,
    fontSize: compact ? 11 : 12,
    color: colors.text,
    background: colors.fill,
  };
}

export function labelPoint(point: GeometryPoint, withCoordinates: boolean) {
  if (!withCoordinates) {
    return point.label;
  }
  return `${point.label} (${point.position.x.toFixed(1)}, ${point.position.y.toFixed(1)})`;
}
