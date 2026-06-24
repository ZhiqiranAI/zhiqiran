import type {
  DragOrderQuestionRenderProps,
  EquationBuildingQuestionRenderProps,
  FormulaInputQuestionRenderProps,
  FreeResponseQuestionRenderProps,
  FractionBuildingQuestionRenderProps,
  GeometryConstructionQuestionRenderProps,
  GeometryBoardElement,
  GraphPlottingQuestionRenderProps,
  MultipleChoiceQuestionRenderProps,
  NumberLineQuestionRenderProps,
  NumericInputQuestionRenderProps,
  SingleChoiceQuestionRenderProps,
  StepwiseSolutionQuestionRenderProps,
} from "@zhiqiran/protocol";
import { compareFormulaExpressions } from "@zhiqiran/scoring-engine";

import type {
  DetailedQuestionValidationResult,
  DragOrderQuestionValidator,
  EquationBuildingQuestionValidator,
  FormulaQuestionValidator,
  FreeResponseQuestionValidator,
  FractionBuildingQuestionValidator,
  GeometryConstructionQuestionValidator,
  NumericQuestionValidator,
  QuestionAttemptRecord,
  StepwiseSolutionQuestionValidator,
} from "../types/public-types";
import { AbstractQuestionValidator } from "../types/public-types";

type NumberLineElement = NumberLineQuestionRenderProps["expectedAnswer"][number];

function isFilled(value: unknown): boolean {
  return typeof value === "string" ? value.trim().length > 0 : value !== null && value !== undefined;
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

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function hasKnownChoiceOption(definitionOptions: readonly { readonly id: string }[], optionId: string): boolean {
  return definitionOptions.some((item) => item.id === optionId);
}

function isValidNumberLineElement(element: NumberLineElement): boolean {
  if (element.type === "point") {
    return isFiniteNumber(element.value);
  }

  return (
    isFiniteNumber(element.range[0]) &&
    isFiniteNumber(element.range[1]) &&
    element.range[0] <= element.range[1]
  );
}

function isValidGraphElement(element: GeometryBoardElement): boolean {
  if (element.position) {
    return isFiniteNumber(element.position.x) && isFiniteNumber(element.position.y);
  }

  if (element.from && element.to) {
    return (
      isFiniteNumber(element.from.x) &&
      isFiniteNumber(element.from.y) &&
      isFiniteNumber(element.to.x) &&
      isFiniteNumber(element.to.y)
    );
  }

  if (element.center && typeof element.radius === "number") {
    return (
      isFiniteNumber(element.center.x) &&
      isFiniteNumber(element.center.y) &&
      Number.isFinite(element.radius) &&
      element.radius >= 0
    );
  }

  if (element.vertices) {
    return element.vertices.every((vertex) => isFiniteNumber(vertex.x) && isFiniteNumber(vertex.y));
  }

  return false;
}

function normalizeChoiceOrder(items: readonly string[]): string {
  return items.map((item) => item.trim()).filter(Boolean).join("|");
}

function normalizeConstructionString(value: string): string {
  try {
    return stableStringify(JSON.parse(value) as unknown);
  } catch {
    return value.trim();
  }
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

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

export class ExactMatchQuestionValidator extends AbstractQuestionValidator<
  NumericInputQuestionRenderProps,
  readonly string[]
> {
  public async validate(
    definition: NumericInputQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly string[]>,
  ): Promise<DetailedQuestionValidationResult> {
    if (attempt.payload.some((item) => !isFilled(item))) {
      return {
        isValid: false,
        reason: "存在未填写的空格。",
        errorType: "empty_answer",
      };
    }

    const normalizedActual = attempt.payload.map((item) => normalizeExactValue(item)).join("|");
    const normalizedExpected = definition.correctAnswers
      .map((item) => normalizeExactValue(item))
      .join("|");
    const isValid =
      attempt.payload.length === definition.correctAnswers.length &&
      normalizedActual === normalizedExpected;

    return {
      isValid,
      reason: isValid ? "答案精确匹配。" : "答案与标准结果不一致。",
      errorType: isValid ? undefined : "exact_mismatch",
      normalizedActual,
      normalizedExpected,
    };
  }
}

export class ToleranceQuestionValidator extends AbstractQuestionValidator<
  NumericInputQuestionRenderProps,
  readonly string[]
> {
  public async validate(
    definition: NumericInputQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly string[]>,
  ): Promise<DetailedQuestionValidationResult> {
    if (attempt.payload.some((item) => !isFilled(item))) {
      return {
        isValid: false,
        reason: "存在未填写的空格。",
        errorType: "empty_answer",
      };
    }

    const tolerance = definition.tolerance ?? 0;
    const actual = attempt.payload.map((item) => parseNumericValue(item));
    if (actual.some((item) => item === null)) {
      return {
        isValid: false,
        reason: "存在无法解析的数字输入。",
        errorType: "invalid_number",
      };
    }

    const expected = definition.correctAnswers.map((item) => parseNumericValue(item));
    const isValid =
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

    return {
      isValid,
      reason: isValid ? "答案在容差范围内。" : "答案超出容差范围。",
      errorType: isValid ? undefined : "tolerance_exceeded",
      normalizedActual: actual.join("|"),
      normalizedExpected: expected.join("|"),
    };
  }
}

export class FormulaEquivalenceQuestionValidator extends AbstractQuestionValidator<
  FormulaInputQuestionRenderProps,
  string
> {
  public async validate(
    definition: FormulaInputQuestionRenderProps,
    attempt: QuestionAttemptRecord<string>,
  ): Promise<DetailedQuestionValidationResult> {
    const comparison = compareFormulaExpressions(
      definition.expectedExpression,
      attempt.payload,
      definition.equivalenceRules,
    );

    return {
      isValid: comparison.isEquivalent,
      reason: comparison.hint,
      errorType: comparison.errorType,
      normalizedExpected: comparison.normalizedExpected,
      normalizedActual: comparison.normalizedActual,
      structureIssues: comparison.issues,
    };
  }
}

export class SingleChoiceQuestionValidator extends AbstractQuestionValidator<
  SingleChoiceQuestionRenderProps,
  string
> {
  public async validate(
    definition: SingleChoiceQuestionRenderProps,
    attempt: QuestionAttemptRecord<string>,
  ): Promise<DetailedQuestionValidationResult> {
    const selected = attempt.payload.trim();
    if (!selected) {
      return {
        isValid: false,
        reason: "请选择一个选项。",
        errorType: "choice_unselected",
      };
    }

    if (!hasKnownChoiceOption(definition.options, selected)) {
      return {
        isValid: false,
        reason: "所选选项不在题目范围内。",
        errorType: "choice_mismatch",
      };
    }

    const isValid = selected === definition.correctOptionId;
    return {
      isValid,
      reason: isValid ? "单选答案正确。" : "当前选项不是标准答案。",
      errorType: isValid ? undefined : "choice_mismatch",
      normalizedActual: selected,
      normalizedExpected: definition.correctOptionId,
    };
  }
}

export class MultipleChoiceQuestionValidator extends AbstractQuestionValidator<
  MultipleChoiceQuestionRenderProps,
  readonly string[]
> {
  public async validate(
    definition: MultipleChoiceQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly string[]>,
  ): Promise<DetailedQuestionValidationResult> {
    const selected = [...new Set(attempt.payload.map((item) => item.trim()).filter(Boolean))];
    if (selected.length === 0) {
      return {
        isValid: false,
        reason: "请至少选择一个选项。",
        errorType: "choice_unselected",
      };
    }

    if (typeof definition.maxSelections === "number" && selected.length > definition.maxSelections) {
      return {
        isValid: false,
        reason: `最多只能选择 ${definition.maxSelections} 项。`,
        errorType: "max_selections_exceeded",
      };
    }

    if (selected.some((optionId) => !hasKnownChoiceOption(definition.options, optionId))) {
      return {
        isValid: false,
        reason: "存在无效选项。",
        errorType: "multiple_choice_mismatch",
      };
    }

    const expected = [...new Set(definition.correctOptionIds)].sort().join("|");
    const actual = [...selected].sort().join("|");
    const isValid = actual === expected;
    return {
      isValid,
      reason: isValid ? "多选答案正确。" : "当前选项集合与标准答案不一致。",
      errorType: isValid ? undefined : "multiple_choice_mismatch",
      normalizedActual: actual,
      normalizedExpected: expected,
    };
  }
}

export class NumberLineQuestionValidator extends AbstractQuestionValidator<
  NumberLineQuestionRenderProps,
  readonly NumberLineElement[]
> {
  public async validate(
    definition: NumberLineQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly NumberLineElement[]>,
  ): Promise<DetailedQuestionValidationResult> {
    if (attempt.payload.length === 0) {
      return {
        isValid: false,
        reason: "请先在数轴上完成作答。",
        errorType: "empty_answer",
      };
    }

    if (attempt.payload.some((element) => !isValidNumberLineElement(element))) {
      return {
        isValid: false,
        reason: "数轴答案包含无效位置或区间。",
        errorType: "number_line_mismatch",
      };
    }

    const isValid = attempt.payload.length === definition.expectedAnswer.length;
    return {
      isValid,
      reason: isValid ? "数轴答案结构有效。" : "数轴答案数量与目标不一致。",
      errorType: isValid ? undefined : "number_line_mismatch",
    };
  }
}

export class GraphPlottingQuestionValidator extends AbstractQuestionValidator<
  GraphPlottingQuestionRenderProps,
  readonly GeometryBoardElement[]
> {
  public async validate(
    definition: GraphPlottingQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly GeometryBoardElement[]>,
  ): Promise<DetailedQuestionValidationResult> {
    if (attempt.payload.length === 0) {
      return {
        isValid: false,
        reason: "请先完成图形作答。",
        errorType: "empty_answer",
      };
    }

    if (attempt.payload.some((element) => !isValidGraphElement(element))) {
      return {
        isValid: false,
        reason: "图形中存在无效坐标或结构。",
        errorType: "graph_plot_mismatch",
      };
    }

    const isValid = attempt.payload.length === definition.expectedShapes.length;
    return {
      isValid,
      reason: isValid ? "图形答案结构有效。" : "图形答案数量与目标不一致。",
      errorType: isValid ? undefined : "graph_plot_mismatch",
    };
  }
}

export class DragOrderQuestionValidatorImpl extends AbstractQuestionValidator<
  DragOrderQuestionRenderProps,
  readonly string[]
> {
  public async validate(
    definition: DragOrderQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly string[]>,
  ): Promise<DetailedQuestionValidationResult> {
    if (attempt.payload.length === 0) {
      return {
        isValid: false,
        reason: "请先完成排序。",
        errorType: "empty_answer",
      };
    }

    const normalizedActual = normalizeChoiceOrder(attempt.payload);
    const normalizedExpected = normalizeChoiceOrder(definition.correctOrder);
    const isValid =
      attempt.payload.length === definition.correctOrder.length &&
      normalizedActual === normalizedExpected;

    return {
      isValid,
      reason: isValid ? "排序结果正确。" : "当前顺序与目标顺序不一致。",
      errorType: isValid ? undefined : "drag_order_mismatch",
      normalizedActual,
      normalizedExpected,
    };
  }
}

export class EquationBuildingQuestionValidatorImpl extends AbstractQuestionValidator<
  EquationBuildingQuestionRenderProps,
  string
> {
  public async validate(
    definition: EquationBuildingQuestionRenderProps,
    attempt: QuestionAttemptRecord<string>,
  ): Promise<DetailedQuestionValidationResult> {
    const payload = attempt.payload.trim();
    if (!payload) {
      return {
        isValid: false,
        reason: "请先完成结构构造。",
        errorType: "empty_answer",
      };
    }

    const comparison = compareFormulaExpressions(definition.correctConstruction, payload, []);
    return {
      isValid: comparison.isEquivalent,
      reason: comparison.hint,
      errorType: comparison.isEquivalent ? undefined : "equation_build_mismatch",
      normalizedActual: comparison.normalizedActual,
      normalizedExpected: comparison.normalizedExpected,
      structureIssues: comparison.issues,
    };
  }
}

export class FractionBuildingQuestionValidatorImpl extends AbstractQuestionValidator<
  FractionBuildingQuestionRenderProps,
  string
> {
  public async validate(
    definition: FractionBuildingQuestionRenderProps,
    attempt: QuestionAttemptRecord<string>,
  ): Promise<DetailedQuestionValidationResult> {
    const payload = attempt.payload.trim();
    if (!payload) {
      return {
        isValid: false,
        reason: "请先拼出分数。",
        errorType: "empty_answer",
      };
    }

    const normalizedActual = normalizeFractionValue(payload, definition.simplifyRequired);
    const normalizedExpected = normalizeFractionValue(
      definition.targetValue,
      definition.simplifyRequired,
    );
    if (!normalizedActual || !normalizedExpected) {
      return {
        isValid: false,
        reason: "分数格式无效。",
        errorType: "fraction_build_mismatch",
      };
    }

    const actualParts = parseFractionParts(normalizedActual);
    const expectedParts = parseFractionParts(normalizedExpected);
    const isEquivalent =
      actualParts !== null &&
      expectedParts !== null &&
      actualParts.numerator * expectedParts.denominator ===
        expectedParts.numerator * actualParts.denominator;
    const isValid = definition.acceptEquivalent
      ? isEquivalent
      : normalizedActual === normalizedExpected;

    return {
      isValid,
      reason: isValid ? "分数构造正确。" : "当前分数与目标值不一致。",
      errorType: isValid ? undefined : "fraction_build_mismatch",
      normalizedActual,
      normalizedExpected,
    };
  }
}

export class GeometryConstructionQuestionValidatorImpl extends AbstractQuestionValidator<
  GeometryConstructionQuestionRenderProps,
  string
> {
  public async validate(
    definition: GeometryConstructionQuestionRenderProps,
    attempt: QuestionAttemptRecord<string>,
  ): Promise<DetailedQuestionValidationResult> {
    const payload = attempt.payload.trim();
    if (!payload) {
      return {
        isValid: false,
        reason: "请先完成构造。",
        errorType: "empty_answer",
      };
    }

    const normalizedActual = normalizeConstructionString(payload);
    const normalizedExpected = stableStringify(definition.expectedConstruction);
    const isValid = normalizedActual === normalizedExpected;

    return {
      isValid,
      reason: isValid ? "几何构造结果匹配。" : "构造结果与目标不一致。",
      errorType: isValid ? undefined : "geometry_construction_mismatch",
      normalizedActual,
      normalizedExpected,
    };
  }
}

export class FreeResponseQuestionValidatorImpl extends AbstractQuestionValidator<
  FreeResponseQuestionRenderProps,
  string
> {
  public async validate(
    definition: FreeResponseQuestionRenderProps,
    attempt: QuestionAttemptRecord<string>,
  ): Promise<DetailedQuestionValidationResult> {
    const payload = attempt.payload.trim();
    if (!payload) {
      return {
        isValid: false,
        reason: "请先填写开放作答内容。",
        errorType: "empty_answer",
      };
    }

    if (typeof definition.maxLength === "number" && payload.length > definition.maxLength) {
      return {
        isValid: false,
        reason: `作答长度超过限制（最多 ${definition.maxLength} 字符）。`,
        errorType: "response_too_long",
      };
    }

    return {
      isValid: true,
      reason: "开放作答内容结构有效。",
      normalizedActual: normalizeText(payload),
      normalizedExpected: definition.expectedKeywords.map((item) => normalizeText(item)).join("|"),
    };
  }
}

export class StepwiseSolutionQuestionValidatorImpl extends AbstractQuestionValidator<
  StepwiseSolutionQuestionRenderProps,
  readonly string[]
> {
  public async validate(
    definition: StepwiseSolutionQuestionRenderProps,
    attempt: QuestionAttemptRecord<readonly string[]>,
  ): Promise<DetailedQuestionValidationResult> {
    const payload = attempt.payload.map((item) => item.trim());
    if (payload.every((item) => item.length === 0)) {
      return {
        isValid: false,
        reason: "请先填写至少一个步骤。",
        errorType: "empty_answer",
      };
    }

    if (payload.length !== definition.steps.length) {
      return {
        isValid: false,
        reason: "步骤数量与题目定义不一致。",
        errorType: "stepwise_solution_mismatch",
        normalizedActual: payload.join("|"),
        normalizedExpected: definition.steps.length.toString(),
      };
    }

    return {
      isValid: true,
      reason: "分步作答结构有效。",
      normalizedActual: payload.join("|"),
      normalizedExpected: definition.steps.length.toString(),
    };
  }
}

export function createNumericQuestionValidator(
  definition: NumericInputQuestionRenderProps,
): NumericQuestionValidator {
  return definition.tolerance && definition.tolerance > 0
    ? new ToleranceQuestionValidator()
    : new ExactMatchQuestionValidator();
}

export function createFormulaQuestionValidator(): FormulaQuestionValidator {
  return new FormulaEquivalenceQuestionValidator();
}

export function createSingleChoiceQuestionValidator(): SingleChoiceQuestionValidator {
  return new SingleChoiceQuestionValidator();
}

export function createMultipleChoiceQuestionValidator(): MultipleChoiceQuestionValidator {
  return new MultipleChoiceQuestionValidator();
}

export function createNumberLineQuestionValidator(): NumberLineQuestionValidator {
  return new NumberLineQuestionValidator();
}

export function createGraphPlottingQuestionValidator(): GraphPlottingQuestionValidator {
  return new GraphPlottingQuestionValidator();
}

export function createDragOrderQuestionValidator(): DragOrderQuestionValidator {
  return new DragOrderQuestionValidatorImpl();
}

export function createEquationBuildingQuestionValidator(): EquationBuildingQuestionValidator {
  return new EquationBuildingQuestionValidatorImpl();
}

export function createFractionBuildingQuestionValidator(): FractionBuildingQuestionValidator {
  return new FractionBuildingQuestionValidatorImpl();
}

export function createGeometryConstructionQuestionValidator(): GeometryConstructionQuestionValidator {
  return new GeometryConstructionQuestionValidatorImpl();
}

export function createFreeResponseQuestionValidator(): FreeResponseQuestionValidator {
  return new FreeResponseQuestionValidatorImpl();
}

export function createStepwiseSolutionQuestionValidator(): StepwiseSolutionQuestionValidator {
  return new StepwiseSolutionQuestionValidatorImpl();
}
