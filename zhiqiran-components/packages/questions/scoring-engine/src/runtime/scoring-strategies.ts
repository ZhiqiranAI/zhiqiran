import { createFormulaEngine } from "@zhiqiran/formula-engine";
import type {
  DragOrderQuestionRenderProps,
  EquationBuildingQuestionRenderProps,
  FormulaInputQuestionRenderProps,
  FreeResponseQuestionRenderProps,
  FreeResponseRubricItem,
  FractionBuildingQuestionRenderProps,
  GraphComparisonSummary,
  GeometryConstructionQuestionRenderProps,
  GeometryBoardElement,
  GraphPlottingQuestionRenderProps,
  MultipleChoiceQuestionRenderProps,
  NumberLineQuestionRenderProps,
  NumericInputQuestionRenderProps,
  ScoreBreakdownItem,
  SingleChoiceQuestionRenderProps,
  StepwiseSolutionQuestionRenderProps,
  StepwiseSolutionStep,
} from "@zhiqiran/protocol";

import type {
  ExtendedScoreResult,
  FormulaComparisonResult,
  FormulaStructureIssue,
  QuestionErrorType,
  QuestionHintLevel,
  ScoringEvaluationContext,
} from "../types/public-types";
import { AbstractScoringStrategy } from "../types/public-types";

const formulaEngine = createFormulaEngine();
type NumberLineElement = NumberLineQuestionRenderProps["expectedAnswer"][number];
type NumberLinePoint = Extract<NumberLineElement, { readonly type: "point" }>;
type NumberLineInterval = Extract<NumberLineElement, { readonly type: "interval" }>;
interface PointLike {
  readonly x: number;
  readonly y: number;
}

interface FreeResponseRubricCriterionLike {
  readonly id: string;
  readonly description: string;
  readonly keywords: readonly string[];
  readonly score: number;
}

interface StepDefinitionLike {
  readonly id: string;
  readonly prompt: string;
  readonly expectedAnswer?: string;
  readonly keywords: readonly string[];
  readonly hint?: string;
  readonly score: number;
}

function createScoreResult(
  isCorrect: boolean,
  errorType?: QuestionErrorType,
  hintLevel: QuestionHintLevel = "none",
  recommendedNextAction?: string,
  extras: Partial<ExtendedScoreResult> = {},
): ExtendedScoreResult {
  return {
    isCorrect,
    score: isCorrect ? 1 : 0,
    errorType,
    hintLevel,
    recommendedNextAction,
    shouldAskFollowUp: !isCorrect,
    ...extras,
  };
}

function normalizeExactValue(value: string | number): string {
  return String(value).trim();
}

function parseNumericValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "string") {
    return null;
  }

  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeChoiceId(id: string): string {
  return id.trim();
}

function normalizeChoiceSet(values: readonly string[]): readonly string[] {
  return [...new Set(values.map((item) => normalizeChoiceId(item)).filter(Boolean))].sort();
}

function normalizeChoiceOrder(values: readonly string[]): readonly string[] {
  return values.map((item) => normalizeChoiceId(item)).filter(Boolean);
}

function parseFractionParts(value: string): { numerator: number; denominator: number } | null {
  const [rawNumerator, rawDenominator] = value.split("/");
  if (!rawNumerator || !rawDenominator) {
    return null;
  }

  const numerator = Number(rawNumerator.trim());
  const denominator = Number(rawDenominator.trim());
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }

  return { numerator, denominator };
}

function greatestCommonDivisor(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);

  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }

  return a === 0 ? 1 : a;
}

function normalizeFractionValue(value: string, simplifyRequired: boolean): string | null {
  const parts = parseFractionParts(value);
  if (!parts) {
    return null;
  }

  if (!simplifyRequired) {
    return `${parts.numerator}/${parts.denominator}`;
  }

  const divisor = greatestCommonDivisor(parts.numerator, parts.denominator);
  return `${parts.numerator / divisor}/${parts.denominator / divisor}`;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entryValue]) => `${JSON.stringify(key)}:${stableStringify(entryValue)}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function containsPhrase(source: string, phrase: string): boolean {
  return normalizeText(source).includes(normalizeText(phrase));
}

function normalizeRubricItem(item: FreeResponseRubricItem, index: number): FreeResponseRubricCriterionLike {
  if (typeof item === "string") {
    return {
      id: `rubric-${index + 1}`,
      description: item,
      keywords: [item],
      score: 1,
    };
  }

  return {
    id: item.id,
    description: item.description,
    keywords: item.keywords && item.keywords.length > 0 ? item.keywords : [item.description],
    score: item.score ?? 1,
  };
}

function normalizeStepDefinition(step: StepwiseSolutionStep, index: number): StepDefinitionLike {
  if (typeof step === "string") {
    return {
      id: `step-${index + 1}`,
      prompt: step,
      keywords: [],
      score: 1,
    };
  }

  return {
    id: step.id,
    prompt: step.prompt,
    expectedAnswer: step.expectedAnswer,
    keywords: step.keywords ?? [],
    hint: step.hint,
    score: step.score ?? 1,
  };
}

function isPointElement(element: NumberLineElement): element is NumberLinePoint {
  return element.type === "point";
}

function isIntervalElement(element: NumberLineElement): element is NumberLineInterval {
  return element.type === "interval";
}

function nearlyEqual(left: number, right: number, tolerance: number): boolean {
  return Math.abs(left - right) <= tolerance;
}

function comparePoint2D(expected: PointLike, actual: PointLike, tolerance: number): boolean {
  return nearlyEqual(expected.x, actual.x, tolerance) && nearlyEqual(expected.y, actual.y, tolerance);
}

function compareNumberLineElement(
  expected: NumberLineElement,
  actual: NumberLineElement,
  tolerance: number,
): boolean {
  if (expected.type !== actual.type) {
    return false;
  }

  if (isPointElement(expected) && isPointElement(actual)) {
    return (
      nearlyEqual(expected.value, actual.value, tolerance) &&
      (expected.endpointStyle ?? "closed") === (actual.endpointStyle ?? "closed")
    );
  }

  if (isIntervalElement(expected) && isIntervalElement(actual)) {
    return (
      nearlyEqual(expected.range[0], actual.range[0], tolerance) &&
      nearlyEqual(expected.range[1], actual.range[1], tolerance) &&
      (expected.leftEndpointStyle ?? "closed") === (actual.leftEndpointStyle ?? "closed") &&
      (expected.rightEndpointStyle ?? "closed") === (actual.rightEndpointStyle ?? "closed")
    );
  }

  return false;
}

function compareNumberLineAnswers(
  expected: readonly NumberLineElement[],
  actual: readonly NumberLineElement[],
  tolerance: number,
): boolean {
  return (
    expected.length === actual.length &&
    expected.every((element, index) => {
      const candidate = actual[index];
      return candidate ? compareNumberLineElement(element, candidate, tolerance) : false;
    })
  );
}

function compareGeometryElement(
  expected: GeometryBoardElement,
  actual: GeometryBoardElement,
  tolerance: number,
): boolean {
  if (expected.type !== actual.type) {
    return false;
  }

  if (expected.position && actual.position) {
    return comparePoint2D(expected.position, actual.position, tolerance);
  }

  if (expected.from && expected.to && actual.from && actual.to) {
    const sameDirection =
      comparePoint2D(expected.from, actual.from, tolerance) &&
      comparePoint2D(expected.to, actual.to, tolerance);
    const reversedDirection =
      comparePoint2D(expected.from, actual.to, tolerance) &&
      comparePoint2D(expected.to, actual.from, tolerance);
    return sameDirection || reversedDirection;
  }

  if (expected.center && actual.center && typeof expected.radius === "number" && typeof actual.radius === "number") {
    return (
      comparePoint2D(expected.center, actual.center, tolerance) &&
      nearlyEqual(expected.radius, actual.radius, tolerance)
    );
  }

  if (expected.vertices && actual.vertices && expected.vertices.length === actual.vertices.length) {
    return expected.vertices.every((vertex, index) => {
      const candidate = actual.vertices?.[index];
      return candidate ? comparePoint2D(vertex, candidate, tolerance) : false;
    });
  }

  return false;
}

function describeGeometryElement(element: GeometryBoardElement, index: number): string {
  if (element.label) {
    return `${element.type} ${element.label}`;
  }

  return `${element.type} ${index + 1}`;
}

function compareGraphAnswersDetailed(
  expected: readonly GeometryBoardElement[],
  actual: readonly GeometryBoardElement[],
  tolerance: number,
): {
  isCorrect: boolean;
  breakdown: readonly ScoreBreakdownItem[];
  graphComparison: GraphComparisonSummary;
} {
  const usedActualIndexes = new Set<number>();
  const breakdown: ScoreBreakdownItem[] = expected.map((element, index) => {
    const actualIndex = actual.findIndex(
      (candidate, candidateIndex) =>
        !usedActualIndexes.has(candidateIndex) &&
        compareGeometryElement(element, candidate, tolerance),
    );
    const matched = actualIndex >= 0;
    if (matched) {
      usedActualIndexes.add(actualIndex);
    }

    return {
      criterionId: element.id ?? `shape-${index + 1}`,
      label: describeGeometryElement(element, index),
      awardedScore: matched ? 1 : 0,
      maxScore: 1,
      matched,
      feedback: matched
        ? "目标图形已匹配。"
        : "该目标图形尚未正确绘制或超出允许误差。",
    };
  });

  const matchedCount = breakdown.filter((item) => item.matched).length;
  const extraCount = Math.max(0, actual.length - matchedCount);

  return {
    isCorrect: matchedCount === expected.length && actual.length === expected.length,
    breakdown,
    graphComparison: {
      matchedCount,
      expectedCount: expected.length,
      actualCount: actual.length,
      missingCount: expected.length - matchedCount,
      extraCount,
    },
  };
}

function flattenByOperator(
  node: ReturnType<typeof formulaEngine.parse>["root"],
  operator: string,
): Array<ReturnType<typeof formulaEngine.parse>["root"]> {
  if (node.kind === "binary" && node.value === operator && node.children?.length === 2) {
    return [
      ...flattenByOperator(node.children[0]!, operator),
      ...flattenByOperator(node.children[1]!, operator),
    ];
  }

  return [node];
}

function normalizeFormulaNode(
  node: ReturnType<typeof formulaEngine.parse>["root"],
  rules: ReadonlySet<string>,
): string {
  const children = node.children ?? [];
  switch (node.kind) {
    case "literal":
      return node.value ?? "";
    case "group": {
      const child = children[0];
      return child ? `group(${normalizeFormulaNode(child, rules)})` : "group()";
    }
    case "power": {
      const [base, exponent] = children;
      return base && exponent
        ? `pow(${normalizeFormulaNode(base, rules)},${normalizeFormulaNode(exponent, rules)})`
        : "pow()";
    }
    case "fraction": {
      const [numerator, denominator] = children;
      return numerator && denominator
        ? `frac(${normalizeFormulaNode(numerator, rules)},${normalizeFormulaNode(
            denominator,
            rules,
          )})`
        : "frac()";
    }
    case "root": {
      const [radicand] = children;
      return radicand ? `root(${normalizeFormulaNode(radicand, rules)})` : "root()";
    }
    case "binary": {
      const operator = node.value ?? "";
      const commutative =
        (operator === "+" && rules.has("commutative_addition")) ||
        (operator === "*" && rules.has("commutative_multiplication"));
      if (commutative) {
        return `${operator}(${flattenByOperator(node, operator)
          .map((item) => normalizeFormulaNode(item, rules))
          .sort()
          .join(",")})`;
      }

      const [left, right] = children;
      return left && right
        ? `${operator}(${normalizeFormulaNode(left, rules)},${normalizeFormulaNode(right, rules)})`
        : `${operator}()`;
    }
    default:
      return node.kind;
  }
}

function compareFormulaNode(
  expected: ReturnType<typeof formulaEngine.parse>["root"] | undefined,
  actual: ReturnType<typeof formulaEngine.parse>["root"] | undefined,
  issues: FormulaStructureIssue[],
): void {
  if (!expected || !actual) {
    if (expected || actual) {
      issues.push({
        kind: "missing_node",
        message: "公式结构不完整。",
        expected: expected ? formulaEngine.stringify(expected) : undefined,
        actual: actual ? formulaEngine.stringify(actual) : undefined,
      });
    }
    return;
  }

  if (expected.kind !== actual.kind) {
    issues.push({
      kind: "node_kind_mismatch",
      message: `结构类型不一致：期望 ${expected.kind}，实际为 ${actual.kind}`,
      expected: expected.kind,
      actual: actual.kind,
    });
    return;
  }

  if (expected.kind === "binary" && expected.value !== actual.value) {
    issues.push({
      kind: "operator_mismatch",
      message: `运算符不一致：期望 ${expected.value ?? ""}，实际为 ${actual.value ?? ""}`,
      expected: expected.value,
      actual: actual.value,
    });
    return;
  }

  if (expected.kind === "literal" && expected.value !== actual.value) {
    issues.push({
      kind: "literal_mismatch",
      message: `字面量不一致：期望 ${expected.value ?? ""}，实际为 ${actual.value ?? ""}`,
      expected: expected.value,
      actual: actual.value,
    });
    return;
  }

  const expectedChildren = expected.children ?? [];
  const actualChildren = actual.children ?? [];
  const length = Math.max(expectedChildren.length, actualChildren.length);
  for (let index = 0; index < length; index += 1) {
    compareFormulaNode(expectedChildren[index], actualChildren[index], issues);
    if (issues.length > 0) {
      return;
    }
  }
}

export function compareFormulaExpressions(
  expectedExpression: string,
  actualExpression: string,
  equivalenceRules: readonly string[] = [],
): FormulaComparisonResult {
  const trimmedActual = actualExpression.trim();
  if (!trimmedActual) {
    return {
      isEquivalent: false,
      normalizedExpected: expectedExpression.trim(),
      normalizedActual: "",
      errorType: "empty_answer",
      issues: [
        {
          kind: "missing_node",
          message: "请先输入公式。",
        },
      ],
      hint: "先补全公式，再检查是否与目标表达式等价。",
    };
  }

  const rules = new Set(equivalenceRules);
  let parsedExpected: ReturnType<typeof formulaEngine.parse>["root"] | undefined;
  let parsedActual: ReturnType<typeof formulaEngine.parse>["root"] | undefined;

  try {
    parsedExpected = formulaEngine.parse(expectedExpression).root;
    parsedActual = formulaEngine.parse(actualExpression).root;
  } catch (error) {
    return {
      isEquivalent: false,
      normalizedExpected: expectedExpression.trim(),
      normalizedActual: actualExpression.trim(),
      errorType: "formula_parse_error",
      issues: [
        {
          kind: "parse_error",
          message: error instanceof Error ? error.message : "公式解析失败。",
        },
      ],
      hint: "检查括号、分数和根式结构是否完整。",
    };
  }

  const normalizedExpected = normalizeFormulaNode(parsedExpected, rules);
  const normalizedActual = normalizeFormulaNode(parsedActual, rules);
  if (normalizedExpected === normalizedActual) {
    return {
      isEquivalent: true,
      normalizedExpected,
      normalizedActual,
      parsedExpected,
      parsedActual,
      issues: [],
      hint: "公式等价。",
    };
  }

  const issues: FormulaStructureIssue[] = [];
  compareFormulaNode(parsedExpected, parsedActual, issues);

  return {
    isEquivalent: false,
    normalizedExpected,
    normalizedActual,
    parsedExpected,
    parsedActual,
    errorType: issues.length > 0 ? "formula_structure_mismatch" : "formula_not_equivalent",
    issues,
    hint:
      issues.length > 0
        ? "先修正结构差异，再检查是否需要交换项或通分。"
        : "结构基本正确，但当前结果还没有与目标公式等价。",
  };
}

export class ExactMatchScoringStrategy extends AbstractScoringStrategy<
  NumericInputQuestionRenderProps,
  readonly string[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<NumericInputQuestionRenderProps, readonly string[]>,
  ): Promise<ExtendedScoreResult> {
    const actual = input.payload.map((item) => normalizeExactValue(item));
    const expected = input.definition.correctAnswers.map((item) => normalizeExactValue(item));
    const isCorrect =
      actual.length === expected.length &&
      actual.every((item, index) => item === expected[index]);

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "exact_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "保持当前答案。" : "逐项核对数值与单位。",
    );
  }
}

export class ToleranceMatchScoringStrategy extends AbstractScoringStrategy<
  NumericInputQuestionRenderProps,
  readonly string[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<NumericInputQuestionRenderProps, readonly string[]>,
  ): Promise<ExtendedScoreResult> {
    const tolerance = input.definition.tolerance ?? 0;
    const expected = input.definition.correctAnswers.map((item) => parseNumericValue(item));
    const actual = input.payload.map((item) => parseNumericValue(item));

    if (actual.some((item) => item === null)) {
      return createScoreResult(false, "invalid_number", "guided", "请输入有效数字。");
    }

    const isCorrect =
      actual.length === expected.length &&
      actual.every((item, index) => {
        const expectedValue = expected[index];
        return (
          expectedValue !== null &&
          expectedValue !== undefined &&
          item !== null &&
          Math.abs(item - expectedValue) <= tolerance
        );
      });

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "tolerance_exceeded",
      isCorrect ? "none" : "guided",
      isCorrect ? "结果在容差范围内。" : "检查计算结果是否落在允许误差范围内。",
    );
  }
}

export class SingleChoiceScoringStrategy extends AbstractScoringStrategy<
  SingleChoiceQuestionRenderProps,
  string
> {
  public async evaluate(
    input: ScoringEvaluationContext<SingleChoiceQuestionRenderProps, string>,
  ): Promise<ExtendedScoreResult> {
    const actual = normalizeChoiceId(input.payload);
    if (!actual) {
      return createScoreResult(false, "choice_unselected", "guided", "先选择一个选项。");
    }

    const isCorrect = actual === normalizeChoiceId(input.definition.correctOptionId);
    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "choice_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "单选答案正确。" : "结合题干再排除明显不符合条件的选项。",
    );
  }
}

export class MultipleChoiceScoringStrategy extends AbstractScoringStrategy<
  MultipleChoiceQuestionRenderProps,
  readonly string[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<MultipleChoiceQuestionRenderProps, readonly string[]>,
  ): Promise<ExtendedScoreResult> {
    const actual = normalizeChoiceSet(input.payload);
    if (actual.length === 0) {
      return createScoreResult(false, "choice_unselected", "guided", "至少选择一个选项。");
    }

    if (
      typeof input.definition.maxSelections === "number" &&
      actual.length > input.definition.maxSelections
    ) {
      return createScoreResult(
        false,
        "max_selections_exceeded",
        "guided",
        `最多只能选择 ${input.definition.maxSelections} 项。`,
      );
    }

    const expected = normalizeChoiceSet(input.definition.correctOptionIds);
    const isCorrect =
      actual.length === expected.length && actual.every((item, index) => item === expected[index]);

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "multiple_choice_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "多选答案完整正确。" : "检查是否有漏选或多选，再结合提示做排除。",
    );
  }
}

export class NumberLineScoringStrategy extends AbstractScoringStrategy<
  NumberLineQuestionRenderProps,
  readonly NumberLineElement[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<NumberLineQuestionRenderProps, readonly NumberLineElement[]>,
  ): Promise<ExtendedScoreResult> {
    if (input.payload.length === 0) {
      return createScoreResult(false, "empty_answer", "guided", "先在数轴上标出你的答案。");
    }

    const tolerance = input.definition.tolerance ?? 0;
    const isCorrect = compareNumberLineAnswers(
      input.definition.expectedAnswer,
      input.payload,
      tolerance,
    );

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "number_line_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "数轴作答正确。" : "检查端点位置、开闭状态和区间范围是否一致。",
    );
  }
}

export class GraphPlottingScoringStrategy extends AbstractScoringStrategy<
  GraphPlottingQuestionRenderProps,
  readonly GeometryBoardElement[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<
      GraphPlottingQuestionRenderProps,
      readonly GeometryBoardElement[]
    >,
  ): Promise<ExtendedScoreResult> {
    if (input.payload.length === 0) {
      return createScoreResult(false, "empty_answer", "guided", "先完成图形作答。");
    }

    const tolerance = input.definition.tolerance ?? 0;
    const comparison = compareGraphAnswersDetailed(
      input.definition.expectedShapes,
      input.payload,
      tolerance,
    );
    const maxPoints = comparison.breakdown.length || 1;
    const awardedPoints = comparison.breakdown.reduce((total, item) => total + item.awardedScore, 0);

    return createScoreResult(
      comparison.isCorrect,
      comparison.isCorrect ? undefined : "graph_plot_mismatch",
      comparison.isCorrect ? "none" : "guided",
      comparison.isCorrect
        ? "图形作答正确。"
        : "核对关键点坐标、线段端点或图形半径是否落在允许误差内。",
      {
        score: awardedPoints / maxPoints,
        awardedPoints,
        maxPoints,
        breakdown: comparison.breakdown,
        graphComparison: comparison.graphComparison,
      },
    );
  }
}

export class FormulaEquivalenceScoringStrategy extends AbstractScoringStrategy<
  FormulaInputQuestionRenderProps,
  string
> {
  public async evaluate(
    input: ScoringEvaluationContext<FormulaInputQuestionRenderProps, string>,
  ): Promise<ExtendedScoreResult> {
    const comparison = compareFormulaExpressions(
      input.definition.expectedExpression,
      input.payload,
      input.definition.equivalenceRules,
    );

    return createScoreResult(
      comparison.isEquivalent,
      comparison.errorType,
      comparison.isEquivalent ? "none" : comparison.issues.length > 0 ? "guided" : "light",
      comparison.hint,
    );
  }
}

export class DragOrderScoringStrategy extends AbstractScoringStrategy<
  DragOrderQuestionRenderProps,
  readonly string[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<DragOrderQuestionRenderProps, readonly string[]>,
  ): Promise<ExtendedScoreResult> {
    const actual = normalizeChoiceOrder(input.payload);
    if (actual.length === 0) {
      return createScoreResult(false, "empty_answer", "guided", "先将条目排成目标顺序。");
    }

    const expected = normalizeChoiceOrder(input.definition.correctOrder);
    const isCorrect =
      actual.length === expected.length && actual.every((item, index) => item === expected[index]);

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "drag_order_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "排序结果正确。" : "对照提示检查每个条目的先后位置。",
    );
  }
}

export class EquationBuildingScoringStrategy extends AbstractScoringStrategy<
  EquationBuildingQuestionRenderProps,
  string
> {
  public async evaluate(
    input: ScoringEvaluationContext<EquationBuildingQuestionRenderProps, string>,
  ): Promise<ExtendedScoreResult> {
    const payload = input.payload.trim();
    if (!payload) {
      return createScoreResult(false, "empty_answer", "guided", "先将 token 填入槽位。");
    }

    const comparison = compareFormulaExpressions(input.definition.correctConstruction, payload, []);
    return createScoreResult(
      comparison.isEquivalent,
      comparison.isEquivalent ? undefined : "equation_build_mismatch",
      comparison.isEquivalent ? "none" : comparison.issues.length > 0 ? "guided" : "light",
      comparison.isEquivalent ? "方程结构构造正确。" : comparison.hint ?? "检查槽位顺序与结构。",
    );
  }
}

export class FractionBuildingScoringStrategy extends AbstractScoringStrategy<
  FractionBuildingQuestionRenderProps,
  string
> {
  public async evaluate(
    input: ScoringEvaluationContext<FractionBuildingQuestionRenderProps, string>,
  ): Promise<ExtendedScoreResult> {
    const payload = input.payload.trim();
    if (!payload) {
      return createScoreResult(false, "empty_answer", "guided", "先选择分子和分母。");
    }

    const normalizedActual = normalizeFractionValue(payload, input.definition.simplifyRequired);
    const normalizedExpected = normalizeFractionValue(
      input.definition.targetValue,
      input.definition.simplifyRequired,
    );
    if (!normalizedActual || !normalizedExpected) {
      return createScoreResult(false, "fraction_build_mismatch", "guided", "当前分数格式无效。");
    }

    const actualParts = parseFractionParts(normalizedActual);
    const expectedParts = parseFractionParts(normalizedExpected);
    const isEquivalent =
      actualParts !== null &&
      expectedParts !== null &&
      actualParts.numerator * expectedParts.denominator ===
        expectedParts.numerator * actualParts.denominator;
    const isCorrect = input.definition.acceptEquivalent
      ? isEquivalent
      : normalizedActual === normalizedExpected;

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "fraction_build_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect
        ? "分数构造正确。"
        : input.definition.acceptEquivalent
          ? "检查分子分母搭配，确认是否与目标分数等值。"
          : "检查分子和分母是否与目标分数完全一致。",
    );
  }
}

export class GeometryConstructionScoringStrategy extends AbstractScoringStrategy<
  GeometryConstructionQuestionRenderProps,
  string
> {
  public async evaluate(
    input: ScoringEvaluationContext<GeometryConstructionQuestionRenderProps, string>,
  ): Promise<ExtendedScoreResult> {
    const payload = input.payload.trim();
    if (!payload) {
      return createScoreResult(false, "empty_answer", "guided", "先使用工具完成构造。");
    }

    const normalizedActual = (() => {
      try {
        return stableStringify(JSON.parse(payload) as unknown);
      } catch {
        return payload;
      }
    })();
    const normalizedExpected = stableStringify(input.definition.expectedConstruction);
    const isCorrect = normalizedActual === normalizedExpected;

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "geometry_construction_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "几何构造结果正确。" : "检查所选工具、辅助线和最终构造结果是否匹配目标。",
    );
  }
}

export class FreeResponseScoringStrategy extends AbstractScoringStrategy<
  FreeResponseQuestionRenderProps,
  string
> {
  public async evaluate(
    input: ScoringEvaluationContext<FreeResponseQuestionRenderProps, string>,
  ): Promise<ExtendedScoreResult> {
    const response = input.payload.trim();
    if (!response) {
      return createScoreResult(false, "empty_answer", "guided", "先完成开放作答。");
    }

    if (typeof input.definition.maxLength === "number" && response.length > input.definition.maxLength) {
      return createScoreResult(
        false,
        "response_too_long",
        "guided",
        `作答超过最大长度 ${input.definition.maxLength} 字符。`,
      );
    }

    const matchedKeywords = input.definition.expectedKeywords.filter((keyword) =>
      containsPhrase(response, keyword),
    );
    const missingKeywords = input.definition.expectedKeywords.filter(
      (keyword) => !matchedKeywords.includes(keyword),
    );
    const breakdown: ScoreBreakdownItem[] = [];

    if (input.definition.expectedKeywords.length > 0) {
      breakdown.push({
        criterionId: "keyword-coverage",
        label: "关键词覆盖",
        awardedScore: matchedKeywords.length,
        maxScore: input.definition.expectedKeywords.length,
        matched: missingKeywords.length === 0,
        feedback:
          missingKeywords.length === 0
            ? "已覆盖全部关键词。"
            : `仍缺少关键词：${missingKeywords.join("、")}。`,
      });
    }

    const rubricItems = input.definition.rubric.map((item, index) => normalizeRubricItem(item, index));
    for (const criterion of rubricItems) {
      const matchedCount = criterion.keywords.filter((keyword) => containsPhrase(response, keyword)).length;
      const ratio = criterion.keywords.length === 0 ? 1 : matchedCount / criterion.keywords.length;
      const awardedScore = criterion.score * ratio;
      breakdown.push({
        criterionId: criterion.id,
        label: criterion.description,
        awardedScore,
        maxScore: criterion.score,
        matched: ratio >= 1,
        feedback:
          ratio >= 1
            ? "该 rubric 条目已满足。"
            : criterion.keywords.length > 0
              ? `建议补充：${criterion.keywords.join("、")}。`
              : "该 rubric 条目尚未完全覆盖。",
      });
    }

    const awardedPoints = breakdown.reduce((total, item) => total + item.awardedScore, 0);
    const maxPoints = breakdown.reduce((total, item) => total + item.maxScore, 0) || 1;
    const isCorrect = breakdown.length > 0
      ? breakdown.every((item) => item.matched)
      : response.length > 0;
    const normalizedScore =
      breakdown.length === 0
        ? isCorrect
          ? 1
          : 0
        : awardedPoints / maxPoints;

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "free_response_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect ? "开放作答已覆盖目标要点。" : "补充缺失关键词并对照 rubric 完善答案。",
      {
        score: normalizedScore,
        awardedPoints,
        maxPoints,
        breakdown,
        matchedKeywords,
        missingKeywords,
      },
    );
  }
}

export class StepwiseSolutionScoringStrategy extends AbstractScoringStrategy<
  StepwiseSolutionQuestionRenderProps,
  readonly string[]
> {
  public async evaluate(
    input: ScoringEvaluationContext<StepwiseSolutionQuestionRenderProps, readonly string[]>,
  ): Promise<ExtendedScoreResult> {
    const responses = input.payload.map((item) => item.trim());
    if (responses.every((item) => item.length === 0)) {
      return createScoreResult(false, "empty_answer", "guided", "先完成至少一个步骤。");
    }

    const steps = input.definition.steps.map((item, index) => normalizeStepDefinition(item, index));
    const breakdown: ScoreBreakdownItem[] = steps.map((step, index) => {
      const response = responses[index] ?? "";
      if (!response) {
        return {
          criterionId: step.id,
          label: step.prompt,
          awardedScore: 0,
          maxScore: step.score,
          matched: false,
          feedback: "该步骤尚未完成。",
        };
      }

      if (step.expectedAnswer) {
        const matched = normalizeText(response) === normalizeText(step.expectedAnswer);
        return {
          criterionId: step.id,
          label: step.prompt,
          awardedScore: matched ? step.score : 0,
          maxScore: step.score,
          matched,
          feedback: matched ? "该步骤答案正确。" : "该步骤答案与目标结果不一致。",
        };
      }

      if (step.keywords.length > 0) {
        const matchedCount = step.keywords.filter((keyword) => containsPhrase(response, keyword)).length;
        const ratio = matchedCount / step.keywords.length;
        return {
          criterionId: step.id,
          label: step.prompt,
          awardedScore: step.score * ratio,
          maxScore: step.score,
          matched: ratio >= 1,
          feedback:
            ratio >= 1
              ? "该步骤已覆盖关键点。"
              : `该步骤仍缺少关键词：${step.keywords
                  .filter((keyword) => !containsPhrase(response, keyword))
                  .join("、")}。`,
        };
      }

      return {
        criterionId: step.id,
        label: step.prompt,
        awardedScore: step.score,
        maxScore: step.score,
        matched: true,
        feedback: "该步骤已填写。",
      };
    });

    const awardedPoints = breakdown.reduce((total, item) => total + item.awardedScore, 0);
    const maxPoints = breakdown.reduce((total, item) => total + item.maxScore, 0) || 1;
    const firstPendingIndex = breakdown.findIndex((item) => !item.matched);
    const isCorrect = breakdown.every((item) => item.matched);

    return createScoreResult(
      isCorrect,
      isCorrect ? undefined : "stepwise_solution_mismatch",
      isCorrect ? "none" : "guided",
      isCorrect
        ? "分步解题全部完成。"
        : firstPendingIndex >= 0
          ? `优先修正第 ${firstPendingIndex + 1} 步。`
          : "继续完善剩余步骤。",
      {
        score: awardedPoints / maxPoints,
        awardedPoints,
        maxPoints,
        breakdown,
      },
    );
  }
}
