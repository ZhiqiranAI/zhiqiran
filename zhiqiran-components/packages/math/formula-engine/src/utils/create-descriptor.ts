import type { FormulaParserResult } from "../types/public-types";

/**
 * 为公式内核输出可观察描述，便于验证解析覆盖能力。
 */
export function createFormulaEngineDescriptor(
  result: FormulaParserResult,
): {
  readonly rootKind: string;
  readonly tokenCount: number;
} {
  return {
    rootKind: result.root.kind,
    tokenCount: result.tokens.length,
  };
}
