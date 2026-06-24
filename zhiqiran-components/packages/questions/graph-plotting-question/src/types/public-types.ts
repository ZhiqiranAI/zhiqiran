import type { GraphPlottingQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface GraphPlottingQuestionProps extends GraphPlottingQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (
    result: QuestionEvaluationResult<GraphPlottingQuestionRenderProps["expectedShapes"]>,
  ) => void;
}

export interface GraphPlottingQuestionDescriptor {
  readonly shapeCount: number;
  readonly referencePointCount: number;
  readonly tolerance?: number;
  readonly allowFreehand: boolean;
  readonly maxAttempts?: number;
}

export interface GraphPlottingQuestionController {
  getState(): QuestionSessionState<
    GraphPlottingQuestionRenderProps,
    GraphPlottingQuestionRenderProps["expectedShapes"]
  >;
  submit(
    shapes: GraphPlottingQuestionRenderProps["expectedShapes"],
  ): Promise<QuestionEvaluationResult<GraphPlottingQuestionRenderProps["expectedShapes"]>>;
  reset(): QuestionSessionState<
    GraphPlottingQuestionRenderProps,
    GraphPlottingQuestionRenderProps["expectedShapes"]
  >;
  revealAnswer(): QuestionSessionState<
    GraphPlottingQuestionRenderProps,
    GraphPlottingQuestionRenderProps["expectedShapes"]
  >;
}
