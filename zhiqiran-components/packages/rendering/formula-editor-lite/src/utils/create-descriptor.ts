import type { FormulaEditorLiteProps } from "../types/public-types";

/**
 * 为公式编辑器输出可观察描述。
 */
export function createFormulaEditorLiteDescriptor(
  config: FormulaEditorLiteProps,
): {
  readonly mode: string;
  readonly symbolCount: number;
} {
  return {
    mode: config.mode,
    symbolCount: config.allowedSymbols.length,
  };
}
