import { BASIC_CANVAS_COMPONENT_TYPES } from "../constants/component-types";
import type { TeachingComponent } from "./teaching-component";
import type { AnnotationLayerRenderProps, AxisSystemRenderProps, ElementLayerRenderProps, InteractionLayerRenderProps, MathCanvas2DRenderProps, MathViewportRenderProps } from "./canvas-render-props";
export interface MathCanvas2DComponent extends TeachingComponent<MathCanvas2DRenderProps> {
    readonly type: typeof BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D;
}
export interface MathViewportComponent extends TeachingComponent<MathViewportRenderProps> {
    readonly type: typeof BASIC_CANVAS_COMPONENT_TYPES.mathViewport;
}
export interface AxisSystemComponent extends TeachingComponent<AxisSystemRenderProps> {
    readonly type: typeof BASIC_CANVAS_COMPONENT_TYPES.axisSystem;
}
export interface ElementLayerComponent extends TeachingComponent<ElementLayerRenderProps> {
    readonly type: typeof BASIC_CANVAS_COMPONENT_TYPES.elementLayer;
}
export interface AnnotationLayerComponent extends TeachingComponent<AnnotationLayerRenderProps> {
    readonly type: typeof BASIC_CANVAS_COMPONENT_TYPES.annotationLayer;
}
export interface InteractionLayerComponent extends TeachingComponent<InteractionLayerRenderProps> {
    readonly type: typeof BASIC_CANVAS_COMPONENT_TYPES.interactionLayer;
}
export type BasicCanvasComponent = MathCanvas2DComponent | MathViewportComponent | AxisSystemComponent | ElementLayerComponent | AnnotationLayerComponent | InteractionLayerComponent;
//# sourceMappingURL=canvas-components.d.ts.map