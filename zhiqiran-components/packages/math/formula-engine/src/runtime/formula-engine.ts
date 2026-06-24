import type {
  ExpressionNode,
  FormulaEngine,
  FormulaParserResult,
  FormulaToken,
} from "../types/public-types";

interface ParserCursor {
  index: number;
}

const FRACTION_START = "\\frac{";
const ROOT_START = "\\sqrt{";

function createIdFactory() {
  let counter = 0;
  return (prefix: string) => `${prefix}-${++counter}`;
}

function isDigit(char: string | undefined): boolean {
  return !!char && char >= "0" && char <= "9";
}

function isIdentifierStart(char: string | undefined): boolean {
  return !!char && /[A-Za-z]/.test(char);
}

function isIdentifierPart(char: string | undefined): boolean {
  return !!char && /[A-Za-z0-9_]/.test(char);
}

function createLiteralNode(
  createId: ReturnType<typeof createIdFactory>,
  value: string,
): ExpressionNode {
  return {
    id: createId("literal"),
    kind: "literal",
    value,
  };
}

function createBinaryNode(
  createId: ReturnType<typeof createIdFactory>,
  operator: string,
  left: ExpressionNode,
  right: ExpressionNode,
): ExpressionNode {
  return {
    id: createId("binary"),
    kind: "binary",
    value: operator,
    children: [left, right],
  };
}

function createGroupNode(
  createId: ReturnType<typeof createIdFactory>,
  child: ExpressionNode,
): ExpressionNode {
  return {
    id: createId("group"),
    kind: "group",
    children: [child],
  };
}

function createPowerNode(
  createId: ReturnType<typeof createIdFactory>,
  base: ExpressionNode,
  exponent: ExpressionNode,
): ExpressionNode {
  return {
    id: createId("power"),
    kind: "power",
    children: [base, exponent],
  };
}

function createFractionNode(
  createId: ReturnType<typeof createIdFactory>,
  numerator: ExpressionNode,
  denominator: ExpressionNode,
): ExpressionNode {
  return {
    id: createId("fraction"),
    kind: "fraction",
    children: [numerator, denominator],
  };
}

function createRootNode(
  createId: ReturnType<typeof createIdFactory>,
  radicand: ExpressionNode,
): ExpressionNode {
  return {
    id: createId("root"),
    kind: "root",
    children: [radicand],
  };
}

function tokenize(input: string): FormulaToken[] {
  const tokens: FormulaToken[] = [];
  let index = 0;
  let tokenIndex = 0;

  while (index < input.length) {
    const char = input[index];
    if (!char) {
      break;
    }

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (input.startsWith(FRACTION_START, index)) {
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "fraction",
        value: "\\frac",
        start: index,
        end: index + 5,
      });
      index += 5;
      continue;
    }

    if (input.startsWith(ROOT_START, index)) {
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "root",
        value: "\\sqrt",
        start: index,
        end: index + 5,
      });
      index += 5;
      continue;
    }

    if (isDigit(char)) {
      const start = index;
      index += 1;
      while (isDigit(input[index])) {
        index += 1;
      }
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "number",
        value: input.slice(start, index),
        start,
        end: index,
      });
      continue;
    }

    if (isIdentifierStart(char)) {
      const start = index;
      index += 1;
      while (isIdentifierPart(input[index])) {
        index += 1;
      }
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "identifier",
        value: input.slice(start, index),
        start,
        end: index,
      });
      continue;
    }

    if (char === "(" || char === "{") {
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "lparen",
        value: char,
        start: index,
        end: index + 1,
      });
      index += 1;
      continue;
    }

    if (char === ")" || char === "}") {
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "rparen",
        value: char,
        start: index,
        end: index + 1,
      });
      index += 1;
      continue;
    }

    if ("+-*/^".includes(char)) {
      tokens.push({
        id: `token-${++tokenIndex}`,
        type: "operator",
        value: char,
        start: index,
        end: index + 1,
      });
      index += 1;
      continue;
    }

    throw new Error(`无法识别的公式 token：${char}`);
  }

  return tokens;
}

function expectToken(
  tokens: readonly FormulaToken[],
  cursor: ParserCursor,
  expected: FormulaToken["type"] | string,
): FormulaToken {
  const token = tokens[cursor.index];
  if (!token) {
    throw new Error(`公式解析失败：缺少 ${expected}`);
  }

  if (
    token.type === expected ||
    token.value === expected ||
    (expected === "rparen" && token.type === "rparen")
  ) {
    cursor.index += 1;
    return token;
  }

  throw new Error(`公式解析失败：期望 ${expected}，实际为 ${token.value}`);
}

function parsePrimary(
  tokens: readonly FormulaToken[],
  cursor: ParserCursor,
  createId: ReturnType<typeof createIdFactory>,
): ExpressionNode {
  const token = tokens[cursor.index];
  if (!token) {
    throw new Error("公式解析失败：表达式不完整。");
  }

  if (token.type === "number" || token.type === "identifier") {
    cursor.index += 1;
    return createLiteralNode(createId, token.value);
  }

  if (token.type === "lparen") {
    cursor.index += 1;
    const expression = parseExpression(tokens, cursor, createId);
    expectToken(tokens, cursor, "rparen");
    return createGroupNode(createId, expression);
  }

  if (token.type === "fraction") {
    cursor.index += 1;
    expectToken(tokens, cursor, "{");
    const numerator = parseExpression(tokens, cursor, createId);
    expectToken(tokens, cursor, "}");
    expectToken(tokens, cursor, "{");
    const denominator = parseExpression(tokens, cursor, createId);
    expectToken(tokens, cursor, "}");
    return createFractionNode(createId, numerator, denominator);
  }

  if (token.type === "root") {
    cursor.index += 1;
    expectToken(tokens, cursor, "{");
    const radicand = parseExpression(tokens, cursor, createId);
    expectToken(tokens, cursor, "}");
    return createRootNode(createId, radicand);
  }

  throw new Error(`公式解析失败：不支持的 primary token ${token.value}`);
}

function parsePower(
  tokens: readonly FormulaToken[],
  cursor: ParserCursor,
  createId: ReturnType<typeof createIdFactory>,
): ExpressionNode {
  let node = parsePrimary(tokens, cursor, createId);

  while (tokens[cursor.index]?.value === "^") {
    cursor.index += 1;
    const exponent = parsePrimary(tokens, cursor, createId);
    node = createPowerNode(createId, node, exponent);
  }

  return node;
}

function parseTerm(
  tokens: readonly FormulaToken[],
  cursor: ParserCursor,
  createId: ReturnType<typeof createIdFactory>,
): ExpressionNode {
  let node = parsePower(tokens, cursor, createId);

  while (tokens[cursor.index]?.value === "*" || tokens[cursor.index]?.value === "/") {
    const operator = tokens[cursor.index]!.value;
    cursor.index += 1;
    const nextNode = parsePower(tokens, cursor, createId);
    node = createBinaryNode(createId, operator, node, nextNode);
  }

  return node;
}

function parseExpression(
  tokens: readonly FormulaToken[],
  cursor: ParserCursor,
  createId: ReturnType<typeof createIdFactory>,
): ExpressionNode {
  let node = parseTerm(tokens, cursor, createId);

  while (tokens[cursor.index]?.value === "+" || tokens[cursor.index]?.value === "-") {
    const operator = tokens[cursor.index]!.value;
    cursor.index += 1;
    const nextNode = parseTerm(tokens, cursor, createId);
    node = createBinaryNode(createId, operator, node, nextNode);
  }

  return node;
}

function cloneNode(node: ExpressionNode): ExpressionNode {
  return {
    ...node,
    children: node.children?.map(cloneNode),
  };
}

function replaceNode(
  node: ExpressionNode,
  targetIds: Set<string>,
  replacement: ExpressionNode,
): ExpressionNode {
  if (targetIds.has(node.id)) {
    return cloneNode(replacement);
  }

  return {
    ...node,
    children: node.children?.map((child) => replaceNode(child, targetIds, replacement)),
  };
}

function stringify(node: ExpressionNode): string {
  const left = node.children?.[0];
  const right = node.children?.[1];

  switch (node.kind) {
    case "literal":
      return node.value ?? "";
    case "group":
      return `(${left ? stringify(left) : ""})`;
    case "power":
      return `${left ? stringify(left) : ""}^${right ? stringify(right) : ""}`;
    case "fraction":
      return `\\frac{${left ? stringify(left) : ""}}{${right ? stringify(right) : ""}}`;
    case "root":
      return `\\sqrt{${left ? stringify(left) : ""}}`;
    case "binary":
      return `${left ? stringify(left) : ""} ${node.value ?? ""} ${right ? stringify(right) : ""}`;
    default:
      return node.value ?? "";
  }
}

export function createFormulaEngine(): FormulaEngine {
  return {
    tokenize(input) {
      return tokenize(input);
    },
    parse(input) {
      const tokens = tokenize(input);
      const cursor = { index: 0 };
      const createId = createIdFactory();
      const root = parseExpression(tokens, cursor, createId);

      if (cursor.index !== tokens.length) {
        throw new Error(`公式解析失败：存在未消费 token ${tokens[cursor.index]?.value ?? ""}`);
      }

      const result: FormulaParserResult = {
        root,
        tokens,
      };

      return result;
    },
    stringify(node) {
      return stringify(node);
    },
    createCursor(nodeId) {
      return {
        anchorNodeId: nodeId,
        focusNodeId: nodeId,
        mode: "cursor",
      };
    },
    createStructureSelection(anchorNodeId, focusNodeId = anchorNodeId) {
      return {
        anchorNodeId,
        focusNodeId,
        mode: anchorNodeId === focusNodeId ? "structure" : "range",
      };
    },
    replaceSelection(root, selection, replacement) {
      const targetIds = new Set([selection.anchorNodeId, selection.focusNodeId]);
      return replaceNode(root, targetIds, replacement);
    },
  };
}
