import type { Point2D } from "@zhiqiran/shared-types";
import { GEOMETRY_COMMAND_TYPES } from "../constants/command-types";
import type { TeachingCommand } from "./teaching-command";
export interface AddPointParams {
    readonly id?: string;
    readonly label?: string;
    readonly x: number;
    readonly y: number;
}
export interface MovePointParams {
    readonly pointId: string;
    readonly x: number;
    readonly y: number;
}
export interface RenamePointParams {
    readonly pointId: string;
    readonly label: string;
}
export interface HighlightPointParams {
    readonly pointId: string;
}
export interface HighlightAngleParams {
    readonly angleId: string;
}
export interface MoveVertexParams {
    readonly index: number;
    readonly x: number;
    readonly y: number;
}
export interface ShowTriangleCenterParams {
    readonly center: "centroid" | "circumcenter" | "incenter" | "orthocenter";
}
export interface SetRadiusParams {
    readonly radius: number;
}
export interface AddSegmentParams {
    readonly id: string;
    readonly from: Point2D;
    readonly to: Point2D;
    readonly label?: string;
}
export interface AddCircleParams {
    readonly id: string;
    readonly center: Point2D;
    readonly radius: number;
    readonly label?: string;
}
export interface HighlightShapeParams {
    readonly elementId: string;
}
export interface AddPointCommand extends TeachingCommand<AddPointParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.addPoint;
}
export interface MovePointCommand extends TeachingCommand<MovePointParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.movePoint;
}
export interface AddSegmentCommand extends TeachingCommand<AddSegmentParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.addSegment;
}
export interface AddCircleCommand extends TeachingCommand<AddCircleParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.addCircle;
}
export interface HighlightShapeCommand extends TeachingCommand<HighlightShapeParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.highlightShape;
}
export interface ResetGeometryBoardCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.resetGeometryBoard;
}
export interface SetPointPositionCommand extends TeachingCommand<MovePointParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.setPointPosition;
}
export interface RenamePointCommand extends TeachingCommand<RenamePointParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.renamePoint;
}
export interface HighlightPointCommand extends TeachingCommand<HighlightPointParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.highlightPoint;
}
export interface ShowPointCoordinatesCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.showPointCoordinates;
}
export interface HidePointCoordinatesCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.hidePointCoordinates;
}
export interface HighlightAngleCommand extends TeachingCommand<HighlightAngleParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.highlightAngle;
}
export interface DrawBisectorCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.drawBisector;
}
export interface DrawPerpendicularCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.drawPerpendicular;
}
export interface DrawParallelCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.drawParallel;
}
export interface MoveVertexCommand extends TeachingCommand<MoveVertexParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.moveVertex;
}
export interface ShowTriangleCenterCommand extends TeachingCommand<ShowTriangleCenterParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.showTriangleCenter;
}
export interface DrawAltitudeCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.drawAltitude;
}
export interface DrawMedianCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.drawMedian;
}
export interface SetRadiusCommand extends TeachingCommand<SetRadiusParams> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.setRadius;
}
export interface DrawTangentCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.drawTangent;
}
export interface HighlightArcCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.highlightArc;
}
export interface AddDiagonalsCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.addDiagonals;
}
export interface ShowAreaDecompositionCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.showAreaDecomposition;
}
export interface RegularizePolygonCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof GEOMETRY_COMMAND_TYPES.regularizePolygon;
}
export type GeometryCommand = AddPointCommand | MovePointCommand | AddSegmentCommand | AddCircleCommand | HighlightShapeCommand | ResetGeometryBoardCommand | SetPointPositionCommand | RenamePointCommand | HighlightPointCommand | ShowPointCoordinatesCommand | HidePointCoordinatesCommand | HighlightAngleCommand | DrawBisectorCommand | DrawPerpendicularCommand | DrawParallelCommand | MoveVertexCommand | ShowTriangleCenterCommand | DrawAltitudeCommand | DrawMedianCommand | SetRadiusCommand | DrawTangentCommand | HighlightArcCommand | AddDiagonalsCommand | ShowAreaDecompositionCommand | RegularizePolygonCommand;
//# sourceMappingURL=geometry-commands.d.ts.map