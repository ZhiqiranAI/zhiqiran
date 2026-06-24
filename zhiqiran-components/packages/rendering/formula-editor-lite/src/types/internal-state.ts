/**
 * formula_editor_lite 内部状态快照。
 */
export interface FormulaEditorLiteInternalState {
  readonly expression: string;
  readonly isLocked: boolean;
  readonly selectedNodeId?: string;
}
