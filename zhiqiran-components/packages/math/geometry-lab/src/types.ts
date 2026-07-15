import type { Point2D } from "@zhiqiran/shared-types";

export type GeometryTheme = "classic" | "soft" | "contrast";
export type GeometryLabelMode = "name" | "nameWithCoordinates" | "coordinates";
export type GeometryPolygonType = "triangle" | "quadrilateral" | "pentagon" | "hexagon" | "custom";

export interface GeometryPoint {
  id: string;
  label: string;
  position: Point2D;
  color?: string;
  highlighted?: boolean;
  locked?: boolean;
}

export interface GeometryBoardElement {
  id: string;
  type: "point" | "segment" | "line" | "ray" | "circle" | "polygon";
  color?: string;
  label?: string;
  highlighted?: boolean;
  position?: Point2D;
  from?: Point2D;
  to?: Point2D;
  center?: Point2D;
  radius?: number;
  vertices?: Point2D[];
}

export interface GeometrySegment {
  id: string;
  startId: string;
  endId: string;
  color?: string;
  highlighted?: boolean;
}

export interface GeometryAngle {
  id: string;
  vertexId: string;
  fromId: string;
  toId: string;
  color?: string;
  highlighted?: boolean;
}

export interface GeometryBoardLiteProps {
  elements: GeometryBoardElement[];
  showGrid: boolean;
  showCoordinates: boolean;
  showMeasurements: boolean;
  snapToGrid: boolean;
  snapToAngle: boolean;
  allowConstruction: boolean;
  allowDrag: boolean;
  theme: GeometryTheme;
  width?: number;
  height?: number;
  title?: string;
}

export interface PointSetProps {
  points: GeometryPoint[];
  labelMode: GeometryLabelMode;
  showCoordinates: boolean;
  draggable: boolean;
  constraint: string;
  style: GeometryTheme;
  title?: string;
}

export interface SegmentAndAngleBoardProps {
  points: GeometryPoint[];
  segments: GeometrySegment[];
  angles: GeometryAngle[];
  showLengths: boolean;
  showAngleValues: boolean;
  showBisector: boolean;
  showPerpendicularMarker: boolean;
  showParallelMarker: boolean;
  title?: string;
}

export interface TriangleLabProps {
  vertices: [Point2D, Point2D, Point2D];
  showSideLengths: boolean;
  showAngles: boolean;
  showArea: boolean;
  showPerimeter: boolean;
  showAltitude: boolean;
  showMedian: boolean;
  showAngleBisector: boolean;
  showCircumcenter: boolean;
  showIncenter: boolean;
  showCentroid: boolean;
  showOrthocenter: boolean;
  title?: string;
  compact?: boolean;
}

export interface CircleLabProps {
  center: Point2D;
  radius: number;
  showRadius: boolean;
  showDiameter: boolean;
  showChord: boolean;
  showArc: boolean;
  showSector: boolean;
  showTangent: boolean;
  showCentralAngle: boolean;
  showInscribedAngle: boolean;
  title?: string;
  compact?: boolean;
}

export interface PolygonLabProps {
  polygonType: GeometryPolygonType;
  vertices: Point2D[];
  showInteriorAngles: boolean;
  showExteriorAngles: boolean;
  showDiagonals: boolean;
  showArea: boolean;
  allowVertexDrag: boolean;
  title?: string;
  compact?: boolean;
}
