import type {
  ExpressionNode as ProtocolExpressionNode,
  FormulaSelection as ProtocolFormulaSelection,
} from "@zhiqiran/protocol";

export type FormulaNodeKind =
  | "literal"
  | "binary"
  | "power"
  | "fraction"
  | "root"
  | "group";

export interface ExpressionNode extends ProtocolExpressionNode {
  readonly kind: FormulaNodeKind;
  readonly children?: ExpressionNode[];
}

export interface FormulaCursor {
  readonly nodeId: string;
}

export interface FormulaSelection extends ProtocolFormulaSelection {
  readonly mode: "cursor" | "range" | "structure";
}

export interface FormulaToken {
  readonly id: string;
  readonly type:
    | "number"
    | "identifier"
    | "operator"
    | "lparen"
    | "rparen"
    | "fraction"
    | "root";
  readonly value: string;
  readonly start: number;
  readonly end: number;
}

export interface FormulaParserResult {
  readonly root: ExpressionNode;
  readonly tokens: readonly FormulaToken[];
}

export interface FormulaEngine {
  parse(input: string): FormulaParserResult;
  stringify(node: ExpressionNode): string;
  tokenize(input: string): readonly FormulaToken[];
  createCursor(nodeId: string): FormulaSelection;
  createStructureSelection(anchorNodeId: string, focusNodeId?: string): FormulaSelection;
  replaceSelection(
    root: ExpressionNode,
    selection: FormulaSelection,
    replacement: ExpressionNode,
  ): ExpressionNode;
}
