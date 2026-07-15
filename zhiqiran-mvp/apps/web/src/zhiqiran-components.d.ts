declare module '@zhiqiran/question-engine' {
  export type QuestionEvaluationResult<T = string> = {
    value?: T
    isValid: boolean
    feedback: {
      message?: string
    }
    remainingAttempts?: number | null
  }
}

declare module '@zhiqiran/single-choice-question' {
  import type { ComponentType } from 'react'
  import type { QuestionEvaluationResult } from '@zhiqiran/question-engine'

  export type SingleChoiceQuestionProps = {
    title?: string
    stem?: string
    options?: unknown[]
    onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void
    [key: string]: unknown
  }

  export const SingleChoiceQuestion: ComponentType<SingleChoiceQuestionProps>
}

declare module '@zhiqiran/formula-input-question' {
  import type { ComponentType } from 'react'
  import type { QuestionEvaluationResult } from '@zhiqiran/question-engine'

  export type FormulaInputQuestionProps = {
    title?: string
    stem?: string
    onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void
    [key: string]: unknown
  }

  export const FormulaInputQuestion: ComponentType<FormulaInputQuestionProps>
}

declare module '@zhiqiran/multiple-choice-question' {
  import type { ComponentType } from 'react'

  export const MultipleChoiceQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/numeric-input-question' {
  import type { ComponentType } from 'react'

  export const NumericInputQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/drag-order-question' {
  import type { ComponentType } from 'react'

  export const DragOrderQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/equation-building-question' {
  import type { ComponentType } from 'react'

  export const EquationBuildingQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/fraction-building-question' {
  import type { ComponentType } from 'react'

  export const FractionBuildingQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/number-line-question' {
  import type { ComponentType } from 'react'

  export const NumberLineQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/graph-plotting-question' {
  import type { ComponentType } from 'react'

  export const GraphPlottingQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/geometry-construction-question' {
  import type { ComponentType } from 'react'

  export const GeometryConstructionQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/free-response-question' {
  import type { ComponentType } from 'react'

  export const FreeResponseQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/stepwise-solution-question' {
  import type { ComponentType } from 'react'

  export const StepwiseSolutionQuestion: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/function-algebra' {
  import type { ComponentType } from 'react'

  export const FunctionPlotterLite: ComponentType<Record<string, unknown>>
  export const ParameterSliderGroup: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/geometry-lab' {
  import type { ComponentType } from 'react'

  export const CircleLab: ComponentType<Record<string, unknown>>
  export const PolygonLab: ComponentType<Record<string, unknown>>
  export const TriangleLab: ComponentType<Record<string, unknown>>
}

declare module '@zhiqiran/teaching-assist' {
  import type { ComponentType } from 'react'

  export const KnowledgeCard: ComponentType<Record<string, unknown>>
  export const StepsPanel: ComponentType<Record<string, unknown>>
}
