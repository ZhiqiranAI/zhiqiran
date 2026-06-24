import type { FormulaEditorLiteRenderProps } from "@zhiqiran/protocol";

export interface FormulaEditorLiteProps extends FormulaEditorLiteRenderProps {
  readonly title?: string;
  readonly onExpressionChange?: (expression: string) => void;
}

export interface FormulaEditorLiteHandle {
  insertToken(token: string): void;
  deleteSelection(): void;
  reset(): void;
  lock(): void;
  unlock(): void;
}
