import type { Point2D } from "./geometry";
import type { AnnotationStyle } from "./styling";
interface BaseCanvasAnnotation {
    readonly id: string;
    readonly style?: AnnotationStyle;
    readonly temporary?: boolean;
}
/**
 * 文本批注。
 */
export interface LabelAnnotation extends BaseCanvasAnnotation {
    readonly type: "label";
    readonly position: Point2D;
    readonly text: string;
}
/**
 * 气泡批注。
 */
export interface BubbleAnnotation extends BaseCanvasAnnotation {
    readonly type: "bubble";
    readonly position: Point2D;
    readonly text: string;
}
/**
 * 圈选批注。
 */
export interface CircleAnnotation extends BaseCanvasAnnotation {
    readonly type: "circle";
    readonly center: Point2D;
    readonly radius: number;
    readonly radiusUnit?: "math" | "screen";
}
/**
 * 箭头批注。
 */
export interface ArrowAnnotation extends BaseCanvasAnnotation {
    readonly type: "arrow";
    readonly from: Point2D;
    readonly to: Point2D;
    readonly text?: string;
}
/**
 * 画布批注联合类型。
 */
export type CanvasAnnotation = LabelAnnotation | BubbleAnnotation | CircleAnnotation | ArrowAnnotation;
export {};
//# sourceMappingURL=annotation.d.ts.map