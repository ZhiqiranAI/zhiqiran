import type { AnnotationStyle, AxisLabels, CanvasTheme, NumericRange, PaddingInput, Point2D } from "@zhiqiran/shared-types";
export interface MathCanvas2DRenderProps {
    readonly width: number;
    readonly height: number;
    readonly background?: string;
    readonly padding?: PaddingInput;
    readonly pixelRatio?: number;
    readonly theme?: Partial<CanvasTheme>;
    readonly preserveAspectRatio?: string;
    readonly animationEnabled?: boolean;
    readonly preserveUnitAspectRatio?: boolean;
}
export interface MathViewportRenderProps {
    readonly xRange: NumericRange;
    readonly yRange: NumericRange;
    readonly zoomable?: boolean;
    readonly panable?: boolean;
    readonly minZoom?: number;
    readonly maxZoom?: number;
    readonly snapViewport?: boolean;
}
export interface AxisSystemRenderProps {
    readonly showXAxis?: boolean;
    readonly showYAxis?: boolean;
    readonly showGrid?: boolean;
    readonly gridStepX?: number;
    readonly gridStepY?: number;
    readonly showTicks?: boolean;
    readonly showTickLabels?: boolean;
    readonly axisLabels?: AxisLabels;
    readonly originStyle?: "dot" | "crosshair";
    readonly highlightAxes?: Array<"x" | "y">;
}
export interface ElementLayerRenderProps {
    readonly layerId?: string;
    readonly hitTestEnabled?: boolean;
    readonly selectable?: boolean;
}
export interface AnnotationLayerRenderProps {
    readonly allowAiAnnotations?: boolean;
    readonly allowTeacherAnnotations?: boolean;
    readonly defaultStyle?: AnnotationStyle;
    readonly stackingOrder?: number;
    readonly collisionAvoidance?: boolean;
}
export interface InteractionLayerRenderProps {
    readonly enablePointerTracking?: boolean;
    readonly enableClickSelection?: boolean;
    readonly frozen?: boolean;
    readonly cursor?: string;
}
export interface PointerEventPayload {
    readonly position: Point2D;
    readonly pointerType: string;
}
//# sourceMappingURL=canvas-render-props.d.ts.map