/**
 * 画布主题。
 */
export interface CanvasTheme {
    readonly background: string;
    readonly surface: string;
    readonly gridColor: string;
    readonly axisColor: string;
    readonly labelColor: string;
    readonly textColor: string;
    readonly accentColor: string;
    readonly annotationColor: string;
    readonly selectionColor: string;
    readonly fontFamily: string;
}
/**
 * 批注样式。
 */
export interface AnnotationStyle {
    readonly color?: string;
    readonly background?: string;
    readonly borderColor?: string;
    readonly lineWidth?: number;
    readonly dasharray?: string;
    readonly fontSize?: number;
}
//# sourceMappingURL=styling.d.ts.map