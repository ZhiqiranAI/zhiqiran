import type { Point2D } from "@zhiqiran/shared-types";
export type GeometryTheme = "classic" | "soft" | "contrast";
export type GeometryLabelMode = "name" | "nameWithCoordinates" | "coordinates";
export type GeometryPolygonType = "triangle" | "quadrilateral" | "pentagon" | "hexagon" | "custom";
export interface GeometryPoint {
    readonly id: string;
    readonly label: string;
    readonly position: Point2D;
    readonly color?: string;
    readonly highlighted?: boolean;
    readonly locked?: boolean;
}
export interface GeometryBoardElement {
    readonly id: string;
    readonly type: "point" | "segment" | "line" | "ray" | "circle" | "polygon";
    readonly color?: string;
    readonly label?: string;
    readonly highlighted?: boolean;
    readonly position?: Point2D;
    readonly from?: Point2D;
    readonly to?: Point2D;
    readonly center?: Point2D;
    readonly radius?: number;
    readonly vertices?: Point2D[];
}
export interface GeometrySegment {
    readonly id: string;
    readonly startId: string;
    readonly endId: string;
    readonly color?: string;
    readonly highlighted?: boolean;
}
export interface GeometryAngle {
    readonly id: string;
    readonly vertexId: string;
    readonly fromId: string;
    readonly toId: string;
    readonly color?: string;
    readonly highlighted?: boolean;
}
export interface GeometryBoardLiteRenderProps {
    readonly elements: GeometryBoardElement[];
    readonly showGrid: boolean;
    readonly showCoordinates: boolean;
    readonly showMeasurements: boolean;
    readonly snapToGrid: boolean;
    readonly snapToAngle: boolean;
    readonly allowConstruction: boolean;
    readonly allowDrag: boolean;
    readonly theme: GeometryTheme;
    readonly width?: number;
    readonly height?: number;
    readonly title?: string;
}
export interface PointSetRenderProps {
    readonly points: GeometryPoint[];
    readonly labelMode: GeometryLabelMode;
    readonly showCoordinates: boolean;
    readonly draggable: boolean;
    readonly constraint: string;
    readonly style: GeometryTheme;
    readonly title?: string;
}
export interface SegmentAndAngleBoardRenderProps {
    readonly points: GeometryPoint[];
    readonly segments: GeometrySegment[];
    readonly angles: GeometryAngle[];
    readonly showLengths: boolean;
    readonly showAngleValues: boolean;
    readonly showBisector: boolean;
    readonly showPerpendicularMarker: boolean;
    readonly showParallelMarker: boolean;
    readonly title?: string;
}
export interface TriangleLabRenderProps {
    readonly vertices: [Point2D, Point2D, Point2D];
    readonly showSideLengths: boolean;
    readonly showAngles: boolean;
    readonly showArea: boolean;
    readonly showPerimeter: boolean;
    readonly showAltitude: boolean;
    readonly showMedian: boolean;
    readonly showAngleBisector: boolean;
    readonly showCircumcenter: boolean;
    readonly showIncenter: boolean;
    readonly showCentroid: boolean;
    readonly showOrthocenter: boolean;
    readonly title?: string;
}
export interface CircleLabRenderProps {
    readonly center: Point2D;
    readonly radius: number;
    readonly showRadius: boolean;
    readonly showDiameter: boolean;
    readonly showChord: boolean;
    readonly showArc: boolean;
    readonly showSector: boolean;
    readonly showTangent: boolean;
    readonly showCentralAngle: boolean;
    readonly showInscribedAngle: boolean;
    readonly title?: string;
}
export interface PolygonLabRenderProps {
    readonly polygonType: GeometryPolygonType;
    readonly vertices: Point2D[];
    readonly showInteriorAngles: boolean;
    readonly showExteriorAngles: boolean;
    readonly showDiagonals: boolean;
    readonly showArea: boolean;
    readonly allowVertexDrag: boolean;
    readonly title?: string;
}
//# sourceMappingURL=geometry-render-props.d.ts.map