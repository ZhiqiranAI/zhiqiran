import { describe, expect, it } from "vitest";

import {
  compareFormulaExpressions,
  ExactMatchScoringStrategy,
  FormulaEquivalenceScoringStrategy,
  FreeResponseScoringStrategy,
  GraphPlottingScoringStrategy,
  MultipleChoiceScoringStrategy,
  NumberLineScoringStrategy,
  SingleChoiceScoringStrategy,
  StepwiseSolutionScoringStrategy,
  ToleranceMatchScoringStrategy,
} from "../index";

describe("ScoringEngine", () => {
  it("scores exact and tolerance numeric matches", async () => {
    const exactStrategy = new ExactMatchScoringStrategy();
    const toleranceStrategy = new ToleranceMatchScoringStrategy();

    await expect(
      exactStrategy.evaluate({
        definition: {
          id: "q1",
          type: "numeric_input_question",
          stem: "2+2",
          blanks: ["a"],
          correctAnswers: [4],
        },
        payload: ["4"],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: true,
      score: 1,
    });

    await expect(
      toleranceStrategy.evaluate({
        definition: {
          id: "q2",
          type: "numeric_input_question",
          stem: "pi",
          blanks: ["a"],
          correctAnswers: [3.14],
          tolerance: 0.02,
        },
        payload: ["3.15"],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: true,
      score: 1,
    });
  });

  it("compares formulas with simple equivalence rules", async () => {
    const strategy = new FormulaEquivalenceScoringStrategy();

    await expect(
      strategy.evaluate({
        definition: {
          id: "q3",
          type: "formula_input_question",
          stem: "交换律",
          expectedExpression: "x+y",
          equivalenceRules: ["commutative_addition"],
          showStructureHint: true,
          allowSymbolPalette: true,
        },
        payload: "y+x",
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: true,
      score: 1,
    });
  });

  it("reports structure issues for non-equivalent formulas", () => {
    const comparison = compareFormulaExpressions("\\frac{x}{2}", "x+2", []);

    expect(comparison.isEquivalent).toBe(false);
    expect(comparison.issues.length).toBeGreaterThan(0);
    expect(comparison.errorType).toBe("formula_structure_mismatch");
  });

  it("scores choice, number line and graph plotting answers", async () => {
    const singleChoice = new SingleChoiceScoringStrategy();
    const multipleChoice = new MultipleChoiceScoringStrategy();
    const numberLine = new NumberLineScoringStrategy();
    const graphPlotting = new GraphPlottingScoringStrategy();

    await expect(
      singleChoice.evaluate({
        definition: {
          id: "q4",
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
        },
        payload: "b",
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({ isCorrect: true, score: 1 });

    await expect(
      multipleChoice.evaluate({
        definition: {
          id: "q5",
          type: "multiple_choice_question",
          stem: "多选",
          question: "质数",
          options: [
            { id: "a", label: "A", text: "2" },
            { id: "b", label: "B", text: "4" },
            { id: "c", label: "C", text: "5" },
          ],
          correctOptionIds: ["a", "c"],
          maxSelections: 2,
          shuffleOptions: false,
        },
        payload: ["c", "a"],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({ isCorrect: true, score: 1 });

    await expect(
      numberLine.evaluate({
        definition: {
          id: "q6",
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
        },
        payload: [
          {
            id: "interval-1",
            type: "interval",
            range: [2.1, 4.9],
            leftEndpointStyle: "closed",
            rightEndpointStyle: "open",
          },
        ],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({ isCorrect: true, score: 1 });

    await expect(
      graphPlotting.evaluate({
        definition: {
          id: "q7",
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
              id: "p1",
              type: "point",
              position: { x: 2, y: 3 },
            },
          ],
          allowFreehand: false,
          snapRules: { snapToGrid: true, gridStep: 1 },
          tolerance: 0.2,
        },
        payload: [
          {
            id: "p1",
            type: "point",
            position: { x: 2.1, y: 2.9 },
          },
        ],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({ isCorrect: true, score: 1 });

    await expect(
      graphPlotting.evaluate({
        definition: {
          id: "q7b",
          type: "graph_plotting_question",
          stem: "图形",
          taskDescription: "标点和线段",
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
              id: "p2",
              type: "point",
              position: { x: 1, y: 1 },
            },
            {
              id: "l1",
              type: "line",
              from: { x: 0, y: 0 },
              to: { x: 2, y: 2 },
            },
          ],
          allowFreehand: false,
          snapRules: { snapToGrid: true, gridStep: 1 },
          tolerance: 0.2,
        },
        payload: [
          {
            id: "l1",
            type: "line",
            from: { x: 0, y: 0.1 },
            to: { x: 2, y: 2 },
          },
        ],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: false,
      graphComparison: {
        expectedCount: 2,
        actualCount: 1,
      },
      breakdown: [
        { criterionId: "p2", matched: false },
        { criterionId: "l1", matched: true },
      ],
    });
  });

  it("scores free response and stepwise answers with breakdown", async () => {
    const freeResponse = new FreeResponseScoringStrategy();
    const stepwise = new StepwiseSolutionScoringStrategy();

    await expect(
      freeResponse.evaluate({
        definition: {
          id: "q8",
          type: "free_response_question",
          stem: "开放题",
          prompt: "说明解法",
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
        },
        payload: "先移项，再写出结果。",
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: true,
      breakdown: [{ criterionId: "keyword-coverage" }, { criterionId: "criterion-1" }],
      matchedKeywords: ["移项", "结果"],
    });

    await expect(
      stepwise.evaluate({
        definition: {
          id: "q9",
          type: "stepwise_solution_question",
          stem: "分步题",
          steps: [
            { id: "s1", prompt: "第一步", expectedAnswer: "移项", score: 2 },
            { id: "s2", prompt: "第二步", keywords: ["化简", "结果"], score: 2 },
          ],
          validationPerStep: true,
          allowBacktrack: true,
          showStepHints: true,
          showStepScore: true,
        },
        payload: ["移项", "化简后写出结果"],
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: true,
      awardedPoints: 4,
      maxPoints: 4,
      breakdown: [{ criterionId: "s1" }, { criterionId: "s2" }],
    });
  });

  it("treats non-empty free response answers without scoring criteria as full score when correct", async () => {
    const freeResponse = new FreeResponseScoringStrategy();

    await expect(
      freeResponse.evaluate({
        definition: {
          id: "q10",
          type: "free_response_question",
          stem: "开放题",
          prompt: "写出你的立意。",
          useMathTokens: false,
          expectedKeywords: [],
          rubric: [],
          autosave: true,
        },
        payload: "我准备写父亲，通过送伞这件事，表现默默的关爱。",
        attemptCount: 1,
      }),
    ).resolves.toMatchObject({
      isCorrect: true,
      score: 1,
      awardedPoints: 0,
      maxPoints: 1,
      breakdown: [],
    });
  });
});
