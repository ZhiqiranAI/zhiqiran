/**
 * 数值区间。
 */
export type NumericRange = readonly [number, number];
/**
 * 二维坐标点。
 */
export interface Point2D {
    readonly x: number;
    readonly y: number;
}
/**
 * 二维向量。
 */
export interface Vector2D {
    readonly x: number;
    readonly y: number;
}
/**
 * 二维尺寸。
 */
export interface Size2D {
    readonly width: number;
    readonly height: number;
}
/**
 * 二维矩形。
 */
export interface Rect2D {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}
/**
 * 内边距。
 */
export interface Padding {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
}
/**
 * 内边距输入。
 */
export type PaddingInput = number | Partial<Padding>;
/**
 * 坐标轴标签。
 */
export interface AxisLabels {
    readonly x?: string;
    readonly y?: string;
}
//# sourceMappingURL=geometry.d.ts.map