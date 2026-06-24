export type ExpressionScope = Record<string, number>;

const helperDeclarations = `
  const abs = Math.abs;
  const sqrt = Math.sqrt;
  const sin = Math.sin;
  const cos = Math.cos;
  const tan = Math.tan;
  const exp = Math.exp;
  const ln = Math.log;
  const log = (value) => Math.log10(value);
  const floor = Math.floor;
  const ceil = Math.ceil;
  const round = Math.round;
  const min = Math.min;
  const max = Math.max;
  const PI = Math.PI;
  const E = Math.E;
`;

export function normalizeExpression(expression: string): string {
  return expression
    .replace(/\^/g, "**")
    .replace(/\|([^|]+)\|/g, "abs($1)")
    .replace(/\bpi\b/gi, "PI")
    .replace(/\bln\s*\(/gi, "ln(")
    .replace(/\blog\s*\(/gi, "log(")
    .replace(/\babs\s*\(/gi, "abs(")
    .replace(/\bsqrt\s*\(/gi, "sqrt(")
    .replace(/\bsin\s*\(/gi, "sin(")
    .replace(/\bcos\s*\(/gi, "cos(")
    .replace(/\btan\s*\(/gi, "tan(");
}

export function createExpressionEvaluator(
  expression: string,
  variableNames: string[] = ["x"],
): (scope: ExpressionScope) => number | null {
  const names = Array.from(new Set(["x", ...variableNames])).filter(Boolean);
  const evaluator = new Function(
    ...names,
    `${helperDeclarations}\nreturn (${normalizeExpression(expression)});`,
  ) as (...args: number[]) => number;

  return (scope: ExpressionScope) => {
    try {
      const values = names.map((name) => scope[name] ?? 0);
      const result = evaluator(...values);
      return Number.isFinite(result) ? result : null;
    } catch {
      return null;
    }
  };
}
