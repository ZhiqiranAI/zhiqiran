import { GEOMETRY_COMPONENT_TYPES } from "../constants/component-types";
import type { TeachingComponent } from "./teaching-component";
import type { CircleLabRenderProps, GeometryBoardLiteRenderProps, PointSetRenderProps, PolygonLabRenderProps, SegmentAndAngleBoardRenderProps, TriangleLabRenderProps } from "./geometry-render-props";
export interface GeometryBoardLiteComponent extends TeachingComponent<GeometryBoardLiteRenderProps> {
    readonly type: typeof GEOMETRY_COMPONENT_TYPES.geometryBoardLite;
}
export interface PointSetComponent extends TeachingComponent<PointSetRenderProps> {
    readonly type: typeof GEOMETRY_COMPONENT_TYPES.pointSet;
}
export interface SegmentAndAngleBoardComponent extends TeachingComponent<SegmentAndAngleBoardRenderProps> {
    readonly type: typeof GEOMETRY_COMPONENT_TYPES.segmentAndAngleBoard;
}
export interface TriangleLabComponent extends TeachingComponent<TriangleLabRenderProps> {
    readonly type: typeof GEOMETRY_COMPONENT_TYPES.triangleLab;
}
export interface CircleLabComponent extends TeachingComponent<CircleLabRenderProps> {
    readonly type: typeof GEOMETRY_COMPONENT_TYPES.circleLab;
}
export interface PolygonLabComponent extends TeachingComponent<PolygonLabRenderProps> {
    readonly type: typeof GEOMETRY_COMPONENT_TYPES.polygonLab;
}
export type GeometryComponent = GeometryBoardLiteComponent | PointSetComponent | SegmentAndAngleBoardComponent | TriangleLabComponent | CircleLabComponent | PolygonLabComponent;
//# sourceMappingURL=geometry-components.d.ts.map