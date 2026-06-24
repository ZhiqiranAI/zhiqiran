import { FORMULA_COMMAND_TYPES } from "../constants/command-types";
import { FORMULA_COMPONENT_TYPES } from "../constants/component-types";
import type { TeachingCommand } from "./teaching-command";
import type { TeachingComponent } from "./teaching-component";

export interface ExpressionNode {
  readonly id: string;
  readonly kind: string;
  readonly value?: string;
  readonly children?: ExpressionNode[];
}

export interface FormulaSelection {
  readonly anchorNodeId: string;
  readonly focusNodeId: string;
}

export interface FormulaEditorLiteRenderProps {
  readonly initialExpression: string;
  readonly mode: "input" | "transform" | "readonly";
  readonly showVirtualKeyboard: boolean;
  readonly allowFractions: boolean;
  readonly allowRoots: boolean;
  readonly allowPowers: boolean;
  readonly allowGreek: boolean;
  readonly allowFunctions: boolean;
  readonly allowedSymbols: string[];
  readonly maxLength?: number;
  readonly readonly: boolean;
  readonly showPreview: boolean;
  readonly showStructureHints: boolean;
}

export interface FormulaTransformViewRenderProps {
  readonly sourceExpression: string;
  readonly targetExpression: string;
  readonly showStepDiff: boolean;
  readonly showHighlight: boolean;
  readonly showReasonLabels: boolean;
}

export interface SymbolPaletteRenderProps {
  readonly groups: string[];
  readonly showSearch: boolean;
  readonly showRecent: boolean;
  readonly showTemplates: boolean;
}

export interface FormulaEditorLiteComponent
  extends TeachingComponent<FormulaEditorLiteRenderProps> {
  readonly type: typeof FORMULA_COMPONENT_TYPES.formulaEditorLite;
}

export interface FormulaTransformViewComponent
  extends TeachingComponent<FormulaTransformViewRenderProps> {
  readonly type: typeof FORMULA_COMPONENT_TYPES.formulaTransformView;
}

export interface SymbolPaletteComponent extends TeachingComponent<SymbolPaletteRenderProps> {
  readonly type: typeof FORMULA_COMPONENT_TYPES.symbolPalette;
}

export interface InsertTokenParams {
  readonly token: string;
}

export interface ReplaceSubexpressionParams {
  readonly targetNodeId: string;
  readonly expression: string;
}

export interface SetCursorParams {
  readonly nodeId: string;
}

export interface HighlightSubexpressionParams {
  readonly nodeId: string;
}

export interface ShowEquivalentFormParams {
  readonly expression: string;
}

export interface ShowTransformationStepParams {
  readonly expression: string;
  readonly reason?: string;
}

export interface OpenPaletteGroupParams {
  readonly groupId: string;
}

export interface InsertTemplateParams {
  readonly templateId: string;
}

export interface PinSymbolParams {
  readonly symbol: string;
}

export type FormulaCommand =
  | TeachingCommand<InsertTokenParams>
  | TeachingCommand<ReplaceSubexpressionParams>
  | TeachingCommand<Record<string, never>>
  | TeachingCommand<SetCursorParams>
  | TeachingCommand<HighlightSubexpressionParams>
  | TeachingCommand<ShowEquivalentFormParams>
  | TeachingCommand<ShowTransformationStepParams>
  | TeachingCommand<OpenPaletteGroupParams>
  | TeachingCommand<InsertTemplateParams>
  | TeachingCommand<PinSymbolParams>;

export const FORMULA_COMMAND_MAP = {
  insertToken: FORMULA_COMMAND_TYPES.insertToken,
  replaceSubexpression: FORMULA_COMMAND_TYPES.replaceSubexpression,
  deleteSelection: FORMULA_COMMAND_TYPES.deleteSelection,
  setCursor: FORMULA_COMMAND_TYPES.setCursor,
  highlightSubexpression: FORMULA_COMMAND_TYPES.highlightSubexpression,
  showEquivalentForm: FORMULA_COMMAND_TYPES.showEquivalentForm,
  lockEditor: FORMULA_COMMAND_TYPES.lockEditor,
  unlockEditor: FORMULA_COMMAND_TYPES.unlockEditor,
  resetFormula: FORMULA_COMMAND_TYPES.resetFormula,
  showTransformationStep: FORMULA_COMMAND_TYPES.showTransformationStep,
  highlightChangedTerms: FORMULA_COMMAND_TYPES.highlightChangedTerms,
  annotateTransformation: FORMULA_COMMAND_TYPES.annotateTransformation,
  replayTransformation: FORMULA_COMMAND_TYPES.replayTransformation,
  openPaletteGroup: FORMULA_COMMAND_TYPES.openPaletteGroup,
  insertTemplate: FORMULA_COMMAND_TYPES.insertTemplate,
  pinSymbol: FORMULA_COMMAND_TYPES.pinSymbol,
} as const;
