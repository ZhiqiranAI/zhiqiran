import type {
  FormulaInputQuestionRenderProps,
  FreeResponseQuestionRenderProps,
  GraphPlottingQuestionRenderProps,
  MultipleChoiceQuestionRenderProps,
  NumberLineQuestionRenderProps,
  NumericInputQuestionRenderProps,
  SingleChoiceQuestionRenderProps,
  StepwiseSolutionQuestionRenderProps,
} from "@zhiqiran/protocol";
import { describe, expect, it } from "vitest";

import {
  GraphPlottingScoringStrategy,
  FormulaEquivalenceScoringStrategy,
  FreeResponseScoringStrategy,
  MultipleChoiceScoringStrategy,
  NumberLineScoringStrategy,
  SingleChoiceScoringStrategy,
  StepwiseSolutionScoringStrategy,
  ToleranceMatchScoringStrategy,
} from "@zhiqiran/scoring-engine";

import {
  createGraphPlottingQuestionValidator,
  createFormulaQuestionValidator,
  createFreeResponseQuestionValidator,
  createMultipleChoiceQuestionValidator,
  createNumericQuestionValidator,
  createNumberLineQuestionValidator,
  createQuestionSession,
  createSingleChoiceQuestionValidator,
  createStepwiseSolutionQuestionValidator,
} from "../index";

describe("QuestionEngine", () => {
  it("tracks numeric attempts and remaining attempts", async () => {
    const definition: NumericInputQuestionRenderProps = {
      id: "numeric-q1",
      type: "numeric_input_question",
      stem: "求近似值",
      blanks: ["answer"],
      correctAnswers: [3.14],
      tolerance: 0.01,
      maxAttempts: 2,
    };
    const session = createQuestionSession({
      definition,
      validator: createNumericQuestionValidator(definition),
      scorer: new ToleranceMatchScoringStrategy(),
      now: () => "2026-06-17T11:00:00.000Z",
      revealAnswer(current) {
        return current.correctAnswers;
      },
    });

    const first = await session.submit(["3.3"]);
    const second = await session.submit(["3.14"]);

    expect(first.scoreResult.isCorrect).toBe(false);
    expect(first.remainingAttempts).toBe(1);
    expect(second.scoreResult.isCorrect).toBe(true);
    expect(session.getState().attempts).toHaveLength(2);
    expect(session.revealAnswer().revealedAnswer).toEqual([3.14]);
    expect(session.reset().attempts).toHaveLength(0);
  });

  it("returns structure-aware feedback for formula sessions", async () => {
    const definition: FormulaInputQuestionRenderProps = {
      id: "formula-q1",
      type: "formula_input_question",
      stem: "输入等价公式",
      expectedExpression: "\\frac{x}{2}",
      equivalenceRules: [],
      showStructureHint: true,
      allowSymbolPalette: true,
      maxAttempts: 1,
    };
    const session = createQuestionSession({
      definition,
      validator: createFormulaQuestionValidator(),
      scorer: new FormulaEquivalenceScoringStrategy(),
      now: () => "2026-06-17T11:00:00.000Z",
      revealAnswer(current) {
        return current.expectedExpression;
      },
    });

    const evaluation = await session.submit("x+2");

    expect(evaluation.scoreResult.isCorrect).toBe(false);
    expect(evaluation.feedback.structureIssues?.length).toBeGreaterThan(0);
    expect(evaluation.remainingAttempts).toBe(0);
    expect(session.getState().status).toBe("exhausted");
  });

  it("supports choice and spatial question sessions", async () => {
    const singleChoiceDefinition: SingleChoiceQuestionRenderProps = {
      id: "single-choice-q1",
      type: "single_choice_question",
      stem: "单选",
      question: "2+2=?",
      options: [
        { id: "a", label: "A", text: "3" },
        { id: "b", label: "B", text: "4" },
      ],
      correctOptionId: "b",
      shuffleOptions: false,
      displayMode: "list",
      maxAttempts: 2,
    };
    const singleChoiceSession = createQuestionSession({
      definition: singleChoiceDefinition,
      validator: createSingleChoiceQuestionValidator(),
      scorer: new SingleChoiceScoringStrategy(),
      revealAnswer(current) {
        return current.correctOptionId;
      },
    });

    const multipleChoiceDefinition: MultipleChoiceQuestionRenderProps = {
      id: "multiple-choice-q1",
      type: "multiple_choice_question",
      stem: "多选",
      question: "请选择质数",
      options: [
        { id: "a", label: "A", text: "2" },
        { id: "b", label: "B", text: "4" },
        { id: "c", label: "C", text: "5" },
      ],
      correctOptionIds: ["a", "c"],
      maxSelections: 2,
      shuffleOptions: false,
      maxAttempts: 2,
    };
    const multipleChoiceSession = createQuestionSession({
      definition: multipleChoiceDefinition,
      validator: createMultipleChoiceQuestionValidator(),
      scorer: new MultipleChoiceScoringStrategy(),
      revealAnswer(current) {
        return current.correctOptionIds;
      },
    });

    const numberLineDefinition: NumberLineQuestionRenderProps = {
      id: "number-line-q1",
      type: "number_line_question",
      stem: "数轴",
      numberLineConfig: {
        range: [0, 10],
        tickStep: 1,
        showTickLabels: true,
        showArrows: true,
        showZero: true,
        snapToInteger: false,
        showIntervals: true,
        showDirectionHint: false,
      },
      expectedAnswer: [
        {
          id: "interval-1",
          type: "interval",
          range: [2, 5],
          leftEndpointStyle: "closed",
          rightEndpointStyle: "open",
        },
      ],
      tolerance: 0.2,
      maxAttempts: 1,
    };
    const numberLineSession = createQuestionSession({
      definition: numberLineDefinition,
      validator: createNumberLineQuestionValidator(),
      scorer: new NumberLineScoringStrategy(),
      revealAnswer(current) {
        return current.expectedAnswer;
      },
    });

    const graphDefinition: GraphPlottingQuestionRenderProps = {
      id: "graph-q1",
      type: "graph_plotting_question",
      stem: "图形",
      taskDescription: "标点",
      graphConfig: {
        showGrid: true,
        showCoordinates: true,
        showMeasurements: false,
        snapToGrid: true,
        snapToAngle: false,
        allowConstruction: false,
        allowDrag: false,
        theme: "classic",
      },
      expectedShapes: [
        {
          id: "shape-1",
          type: "point",
          position: { x: 2, y: 3 },
        },
      ],
      allowFreehand: false,
      snapRules: { snapToGrid: true, gridStep: 1 },
      tolerance: 0.2,
      maxAttempts: 1,
    };
    const graphSession = createQuestionSession({
      definition: graphDefinition,
      validator: createGraphPlottingQuestionValidator(),
      scorer: new GraphPlottingScoringStrategy(),
      revealAnswer(current) {
        return current.expectedShapes;
      },
    });

    await expect(singleChoiceSession.submit("b")).resolves.toMatchObject({
      scoreResult: { isCorrect: true },
    });
    await expect(multipleChoiceSession.submit(["a", "c"])).resolves.toMatchObject({
      scoreResult: { isCorrect: true },
    });
    await expect(
      numberLineSession.submit([
        {
          id: "interval-1",
          type: "interval",
          range: [2.1, 4.9],
          leftEndpointStyle: "closed",
          rightEndpointStyle: "open",
        },
      ]),
    ).resolves.toMatchObject({
      scoreResult: { isCorrect: true },
    });
    await expect(
      graphSession.submit([
        {
          id: "shape-1",
          type: "point",
          position: { x: 2.1, y: 2.9 },
        },
      ]),
    ).resolves.toMatchObject({
      scoreResult: { isCorrect: true },
    });
  });

  it("supports free response and stepwise sessions with breakdown scoring", async () => {
    const freeResponseDefinition: FreeResponseQuestionRenderProps = {
      id: "free-response-q1",
      type: "free_response_question",
      stem: "解释如何解题",
      prompt: "围绕方法和结果作答。",
      placeholder: "请输入",
      maxLength: 200,
      useMathTokens: true,
      expectedKeywords: ["移项", "结果"],
      rubric: [
        {
          id: "criterion-1",
          description: "说明移项",
          keywords: ["移项"],
          score: 2,
        },
      ],
      autosave: true,
      maxAttempts: 2,
    };
    const freeResponseSession = createQuestionSession({
      definition: freeResponseDefinition,
      validator: createFreeResponseQuestionValidator(),
      scorer: new FreeResponseScoringStrategy(),
      revealAnswer(current) {
        return current.expectedKeywords;
      },
    });

    const stepwiseDefinition: StepwiseSolutionQuestionRenderProps = {
      id: "stepwise-q1",
      type: "stepwise_solution_question",
      stem: "按步骤作答",
      steps: [
        { id: "s1", prompt: "第一步", expectedAnswer: "移项", score: 2 },
        { id: "s2", prompt: "第二步", keywords: ["化简", "结果"], score: 2 },
      ],
      validationPerStep: true,
      allowBacktrack: true,
      showStepHints: true,
      showStepScore: true,
      maxAttempts: 2,
    };
    const stepwiseSession = createQuestionSession({
      definition: stepwiseDefinition,
      validator: createStepwiseSolutionQuestionValidator(),
      scorer: new StepwiseSolutionScoringStrategy(),
      revealAnswer(current) {
        return current.steps;
      },
    });

    const freeResponseEvaluation = await freeResponseSession.submit("先移项，再写出结果。");
    expect(freeResponseEvaluation.scoreResult.isCorrect).toBe(true);
    expect(freeResponseEvaluation.scoreResult.breakdown?.map((item) => item.criterionId)).toEqual([
      "keyword-coverage",
      "criterion-1",
    ]);

    const stepwiseEvaluation = await stepwiseSession.submit(["移项", "化简后得到结果"]);
    expect(stepwiseEvaluation.scoreResult.isCorrect).toBe(true);
    expect(stepwiseEvaluation.scoreResult.breakdown?.map((item) => item.criterionId)).toEqual([
      "s1",
      "s2",
    ]);
  });
});
