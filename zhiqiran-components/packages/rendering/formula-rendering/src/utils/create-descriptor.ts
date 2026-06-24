import type { FormulaTransformViewProps, SymbolPaletteProps } from "../types/public-types";

/**
 * 为公式渲染组件输出可观察描述。
 */
export function createFormulaRenderingDescriptor(
  config: {
    readonly transformView: FormulaTransformViewProps;
    readonly symbolPalette: SymbolPaletteProps;
  },
): {
  readonly stepCount: number;
  readonly paletteGroupCount: number;
} {
  return {
    stepCount: config.transformView.steps?.length ?? 0,
    paletteGroupCount: config.symbolPalette.paletteGroups.length,
  };
}
