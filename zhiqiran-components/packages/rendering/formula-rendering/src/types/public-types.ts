import type {
  FormulaTransformViewRenderProps,
  SymbolPaletteRenderProps,
} from "@zhiqiran/protocol";

export interface TransformationStepRecord {
  readonly id: string;
  readonly expression: string;
  readonly reason?: string;
}

export interface FormulaTransformViewProps extends FormulaTransformViewRenderProps {
  readonly title?: string;
  readonly steps?: readonly TransformationStepRecord[];
}

export interface SymbolPaletteGroup {
  readonly id: string;
  readonly label: string;
  readonly symbols: readonly string[];
}

export interface SymbolPaletteProps extends SymbolPaletteRenderProps {
  readonly title?: string;
  readonly paletteGroups: readonly SymbolPaletteGroup[];
  readonly templates?: readonly { readonly id: string; readonly label: string; readonly value: string }[];
  readonly recentSymbols?: readonly string[];
  readonly pinnedSymbols?: readonly string[];
  readonly onInsertSymbol?: (symbol: string) => void;
  readonly onInsertTemplate?: (templateId: string) => void;
}
