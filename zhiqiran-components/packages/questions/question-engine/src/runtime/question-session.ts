import type {
  QuestionDefinition,
} from "@zhiqiran/protocol";
import type { QuestionErrorType } from "@zhiqiran/scoring-engine";

import type {
  DetailedQuestionValidationResult,
  QuestionEvaluationResult,
  QuestionAttemptRecord,
  QuestionFeedback,
  QuestionSession,
  QuestionSessionOptions,
  QuestionSessionState,
} from "../types/public-types";

function createAttemptId(definition: QuestionDefinition, attemptCount: number): string {
  return `${definition.id}-attempt-${attemptCount}`;
}

function buildFeedback(
  validation: DetailedQuestionValidationResult,
  scoreResult: QuestionEvaluationResult["scoreResult"],
  remainingAttempts: number | null,
): QuestionFeedback {
  const errorType = scoreResult.errorType ?? validation.errorType;
  const messageByErrorType: Record<QuestionErrorType, string> = {
    empty_answer: "请先完成作答。",
    response_too_long: "当前回答超出长度限制。",
    invalid_number: "请输入有效数字。",
    exact_mismatch: "答案与目标结果还不一致。",
    tolerance_exceeded: "结果超出容差范围。",
    choice_unselected: "请先选择选项。",
    choice_mismatch: "当前选择还不是正确答案。",
    multiple_choice_mismatch: "多选结果与标准答案还不一致。",
    max_selections_exceeded: "当前选择数量超过限制。",
    drag_order_mismatch: "当前排序与目标顺序还不一致。",
    equation_build_mismatch: "当前构造的表达式还未达到目标要求。",
    fraction_build_mismatch: "当前构造的分数还未达到目标要求。",
    geometry_construction_mismatch: "当前构造结果与目标图形还不一致。",
    free_response_mismatch: "当前作答尚未覆盖目标要点。",
    stepwise_solution_mismatch: "当前步骤解答尚未全部达标。",
    formula_parse_error: "公式结构暂时无法解析。",
    formula_not_equivalent: "当前公式与目标公式还不等价。",
    formula_structure_mismatch: "公式结构与目标表达式不一致。",
    number_line_mismatch: "数轴作答与目标答案还不一致。",
    graph_plot_mismatch: "图形作答与目标结果还不一致。",
    attempts_exhausted: "尝试次数已用完。",
  };

  const defaultMessage =
    errorType && errorType in messageByErrorType
      ? (messageByErrorType[errorType] ?? "请继续尝试。")
      : scoreResult.isCorrect
        ? "回答正确。"
        : validation.reason ?? "请继续尝试。";

  return {
    message:
      remainingAttempts === 0 && !scoreResult.isCorrect
        ? `${defaultMessage} 已达到最大尝试次数。`
        : defaultMessage,
    hintLevel: scoreResult.hintLevel ?? "none",
    recommendedNextAction: scoreResult.recommendedNextAction,
    shouldAskFollowUp: scoreResult.shouldAskFollowUp,
    structureIssues: validation.structureIssues,
  };
}

export function createQuestionSession<
  TDefinition extends QuestionDefinition = QuestionDefinition,
  TPayload = Record<string, unknown>,
>(
  options: QuestionSessionOptions<TDefinition, TPayload>,
): QuestionSession<TDefinition, TPayload> {
  let state: QuestionSessionState<TDefinition, TPayload> = {
    definition: options.definition,
    attempts: [],
    lastEvaluation: null,
    status: "idle",
  };

  function now(): string {
    return options.now?.() ?? new Date().toISOString();
  }

  function getRemainingAttempts(nextAttemptCount: number): number | null {
    if (typeof options.definition.maxAttempts !== "number") {
      return null;
    }

    return Math.max(0, options.definition.maxAttempts - nextAttemptCount);
  }

  return {
    getState() {
      return state;
    },
    async submit(payload) {
      const nextAttemptCount = state.attempts.length + 1;
      const remainingBeforeSubmit = getRemainingAttempts(state.attempts.length);
      if (remainingBeforeSubmit !== null && remainingBeforeSubmit <= 0) {
        const exhaustedAttempt: QuestionAttemptRecord<TPayload> = {
          attemptId: createAttemptId(options.definition, nextAttemptCount),
          submittedAt: now(),
          payload,
        };
        const scoreResult = {
          isCorrect: false,
          score: 0,
          errorType: "attempts_exhausted" as const,
          hintLevel: "reveal" as const,
          recommendedNextAction: "重置题目或查看答案。",
          shouldAskFollowUp: false,
        };
        const evaluation: QuestionEvaluationResult<TPayload> = {
          attempt: exhaustedAttempt,
          isValid: false,
          reason: "已达到最大尝试次数。",
          errorType: "attempts_exhausted",
          scoreResult,
          feedback: buildFeedback(
            {
              isValid: false,
              reason: "已达到最大尝试次数。",
              errorType: "attempts_exhausted",
            },
            scoreResult,
            0,
          ),
          remainingAttempts: 0,
        };
        state = {
          ...state,
          lastEvaluation: evaluation,
          status: "exhausted",
        };
        return evaluation;
      }

      const attempt: QuestionAttemptRecord<TPayload> = {
        attemptId: createAttemptId(options.definition, nextAttemptCount),
        submittedAt: now(),
        payload,
      };
      const validation = await options.validator.validate(options.definition, attempt);
      const scoreResult = await options.scorer.evaluate({
        definition: options.definition,
        payload,
        attemptCount: nextAttemptCount,
        maxAttempts: options.definition.maxAttempts,
      });
      const remainingAttempts = getRemainingAttempts(nextAttemptCount);
      const evaluation: QuestionEvaluationResult<TPayload> = {
        ...validation,
        attempt,
        scoreResult,
        feedback: buildFeedback(validation, scoreResult, remainingAttempts),
        remainingAttempts,
      };

      state = {
        ...state,
        attempts: [...state.attempts, attempt],
        lastEvaluation: evaluation,
        status: scoreResult.isCorrect
          ? "correct"
          : remainingAttempts === 0
            ? "exhausted"
            : "incorrect",
      };

      return evaluation;
    },
    reset() {
      state = {
        definition: options.definition,
        attempts: [],
        lastEvaluation: null,
        status: "idle",
      };
      return state;
    },
    revealAnswer() {
      state = {
        ...state,
        status: "revealed",
        revealedAnswer: options.revealAnswer?.(options.definition),
      };
      return state;
    },
    canSubmit() {
      if (typeof options.definition.maxAttempts !== "number") {
        return true;
      }

      return state.attempts.length < options.definition.maxAttempts;
    },
  };
}
