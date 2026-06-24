import type { AxisLabels, CanvasAnnotation, NumericRange } from "@zhiqiran/shared-types";
import { BASIC_CANVAS_COMMAND_TYPES } from "../constants/command-types";
import type { TeachingCommand } from "./teaching-command";
export interface ResizeCanvasParams {
    readonly width?: number;
    readonly height?: number;
}
export interface SetBackgroundParams {
    readonly background: string;
}
export interface ExportSnapshotParams {
    readonly format?: "json";
}
export interface ViewportParams {
    readonly xRange?: NumericRange;
    readonly yRange?: NumericRange;
}
export interface ZoomToParams extends ViewportParams {
    readonly zoomFactor?: number;
}
export interface FollowElementParams {
    readonly elementId: string;
}
export interface ToggleGridParams {
    readonly visible?: boolean;
}
export interface AxisLabelParams {
    readonly axisLabels: AxisLabels;
}
export interface TickDensityParams {
    readonly gridStepX?: number;
    readonly gridStepY?: number;
}
export interface AnnotationParams {
    readonly annotation: CanvasAnnotation;
}
export interface RemoveAnnotationParams {
    readonly annotationId: string;
}
export interface HighlightAxisParams {
    readonly axis: "x" | "y";
}
export interface HighlightElementParams {
    readonly elementId: string;
    readonly text?: string;
}
export interface CircleElementParams {
    readonly elementId: string;
    readonly radius?: number;
}
export interface DrawArrowParams {
    readonly annotation: Extract<CanvasAnnotation, {
        type: "arrow";
    }>;
}
export interface ShowHintBubbleParams {
    readonly annotation: Extract<CanvasAnnotation, {
        type: "bubble";
    }>;
}
export interface ResizeCanvasCommand extends TeachingCommand<ResizeCanvasParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.resizeCanvas;
}
export interface SetBackgroundCommand extends TeachingCommand<SetBackgroundParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.setBackground;
}
export interface FreezeInteractionCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.freezeInteraction;
}
export interface ResumeInteractionCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.resumeInteraction;
}
export interface ExportSnapshotCommand extends TeachingCommand<ExportSnapshotParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.exportSnapshot;
}
export interface FitViewportCommand extends TeachingCommand<ViewportParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.fitViewport;
}
export interface PanToCommand extends TeachingCommand<ViewportParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.panTo;
}
export interface ZoomToCommand extends TeachingCommand<ZoomToParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.zoomTo;
}
export interface ResetViewportCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.resetViewport;
}
export interface FollowElementCommand extends TeachingCommand<FollowElementParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.followElement;
}
export interface ToggleGridCommand extends TeachingCommand<ToggleGridParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.toggleGrid;
}
export interface SetAxisLabelsCommand extends TeachingCommand<AxisLabelParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.setAxisLabels;
}
export interface SetTickDensityCommand extends TeachingCommand<TickDensityParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.setTickDensity;
}
export interface AddAnnotationCommand extends TeachingCommand<AnnotationParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.addAnnotation;
}
export interface UpdateAnnotationCommand extends TeachingCommand<AnnotationParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.updateAnnotation;
}
export interface RemoveAnnotationCommand extends TeachingCommand<RemoveAnnotationParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.removeAnnotation;
}
export interface HighlightAxisCommand extends TeachingCommand<HighlightAxisParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.highlightAxis;
}
export interface HighlightElementCommand extends TeachingCommand<HighlightElementParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.highlightElement;
}
export interface CircleElementCommand extends TeachingCommand<CircleElementParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.circleElement;
}
export interface DrawArrowCommand extends TeachingCommand<DrawArrowParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.drawArrow;
}
export interface ShowHintBubbleCommand extends TeachingCommand<ShowHintBubbleParams> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.showHintBubble;
}
export interface ClearTemporaryAnnotationsCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof BASIC_CANVAS_COMMAND_TYPES.clearTemporaryAnnotations;
}
export type BasicCanvasCommand = ResizeCanvasCommand | SetBackgroundCommand | FreezeInteractionCommand | ResumeInteractionCommand | ExportSnapshotCommand | FitViewportCommand | PanToCommand | ZoomToCommand | ResetViewportCommand | FollowElementCommand | ToggleGridCommand | SetAxisLabelsCommand | SetTickDensityCommand | AddAnnotationCommand | UpdateAnnotationCommand | RemoveAnnotationCommand | HighlightAxisCommand | HighlightElementCommand | CircleElementCommand | DrawArrowCommand | ShowHintBubbleCommand | ClearTemporaryAnnotationsCommand;
//# sourceMappingURL=canvas-commands.d.ts.map