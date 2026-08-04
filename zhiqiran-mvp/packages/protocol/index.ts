import type {
  DragOrderQuestionRenderProps,
  EquationBuildingQuestionRenderProps,
  FormulaInputQuestionRenderProps,
  FractionBuildingQuestionRenderProps,
  FreeResponseQuestionRenderProps,
  FunctionPlotterLiteRenderProps,
  GraphPlottingQuestionRenderProps,
  GeometryConstructionQuestionRenderProps,
  MultipleChoiceQuestionRenderProps,
  NumberLineQuestionRenderProps,
  NumericInputQuestionRenderProps,
  ParameterSliderGroupRenderProps,
  SingleChoiceQuestionRenderProps,
  StepwiseSolutionQuestionRenderProps,
} from '@zhiqiran/protocol'

export type Subject = 'shu' | 'wen'
export type TeachingMode = 'classroom' | 'note'
export type WenTaskType =
  | 'modern_reading'
  | 'classical_chinese'
  | 'essay_coaching'
  | 'language_training'
export type NoteComponentType =
  | 'single_choice_question'
  | 'multiple_choice_question'
  | 'numeric_input_question'
  | 'formula_input_question'
  | 'drag_order_question'
  | 'equation_building_question'
  | 'fraction_building_question'
  | 'number_line_question'
  | 'graph_plotting_question'
  | 'geometry_construction_question'
  | 'free_response_question'
  | 'stepwise_solution_question'
  | 'function_plotter'
  | 'parameter_slider_group'
  | 'geometry_lab'
  | 'teaching_assist'

export type Audience = 'student' | 'parent' | 'teacher'
export type ExplainMode = 'text_plus' | 'interactive'

export type AskStreamRequest = {
  question: string
  sourceText?: string
  imageDataUrls?: string[]
  taskType?: WenTaskType | string
  options?: {
    teachingMode?: TeachingMode
    preferredComponents?: NoteComponentType[]
    audience?: Audience
    explainMode?: ExplainMode
    outlineMode?: 'draft_first' | 'direct'
    detailLevel?: 'standard' | 'detailed' | 'deep'
    preferMindMap?: boolean
    preferredGeoGebraCount?: 1 | 2 | 3
  }
}

export type FollowupRequest = {
  responseId: string
  instruction: string
  mode?: 'followup' | 'outline_confirm' | 'outline_regenerate'
  taskType?: WenTaskType | string
  teachingMode?: TeachingMode
  preferredComponents?: NoteComponentType[]
  classroomInteraction?: ClassroomInteraction
  classroomInteractions?: ClassroomInteraction[]
  classroomQuestion?: ClassroomQuestionContext
  outlineAction?: {
    outlineItemId: string
    editedOutline?: string
    feedback?: string
  }
  context: {
    subject: Subject
    items: ContentItem[]
  }
}

export type InteractiveLessonStep = {
  id: string
  title: string
  explanation: string
  highlightTerms?: string[]
  visualCue?: string
}

export type InteractiveLessonScript = {
  title: string
  summary: string
  steps: InteractiveLessonStep[]
}

export type TextSegment = {
  id: string
  text: string
}

export type CitationItem = {
  id: string
  label: string
  segmentId: string
  quote: string
  analysis: string
}

export type OutlineSection = {
  id: string
  title: string
  summary: string
}

export type GeoGebraValidationStatus =
  | 'pending'
  | 'validating'
  | 'passed'
  | 'failed'
  | 'repairing'
  | 'repaired'

export type GeoGebraRuntimeError = {
  line: number
  command: string
  message: string
}

export type TextContentItem =
  {
    id: string
    kind: 'text'
    role:
      | 'problem_understanding'
      | 'strategy_analysis'
      | 'analysis_explanation'
      | 'standard_answer'
      | 'summary'
      | 'method_summary'
      | 'callout'
      | 'task_understanding'
      | 'verification'
    title?: string
    content: string
  }

export type StepsContentItem = {
  id: string
  kind: 'steps'
  title: string
  steps: Array<{ id: string; title: string; content: string }>
}

export type GeoGebraContentItem = {
  id: string
  kind: 'geogebra'
  title: string
  script: string
  caption?: string
  intent?: string
  validation?: {
    status: GeoGebraValidationStatus
    attempts: number
    message?: string
    failedCommand?: string
    errors?: GeoGebraRuntimeError[]
  }
}

export type InteractiveContentItem = {
  id: string
  kind: 'interactive'
  title: string
  script: InteractiveLessonScript
}

export type SingleChoiceQuestionContentItem = {
  id: string
  kind: 'single_choice_question'
  title: string
  prompt?: string
  definition: SingleChoiceQuestionRenderProps
}

export type FormulaInputQuestionContentItem = {
  id: string
  kind: 'formula_input_question'
  title: string
  prompt?: string
  definition: FormulaInputQuestionRenderProps
}

export type MultipleChoiceQuestionContentItem = {
  id: string
  kind: 'multiple_choice_question'
  title: string
  prompt?: string
  definition: MultipleChoiceQuestionRenderProps
}

export type NumericInputQuestionContentItem = {
  id: string
  kind: 'numeric_input_question'
  title: string
  prompt?: string
  definition: NumericInputQuestionRenderProps
}

export type DragOrderQuestionContentItem = {
  id: string
  kind: 'drag_order_question'
  title: string
  prompt?: string
  definition: DragOrderQuestionRenderProps
}

export type EquationBuildingQuestionContentItem = {
  id: string
  kind: 'equation_building_question'
  title: string
  prompt?: string
  definition: EquationBuildingQuestionRenderProps
}

export type FractionBuildingQuestionContentItem = {
  id: string
  kind: 'fraction_building_question'
  title: string
  prompt?: string
  definition: FractionBuildingQuestionRenderProps
}

export type NumberLineQuestionContentItem = {
  id: string
  kind: 'number_line_question'
  title: string
  prompt?: string
  definition: NumberLineQuestionRenderProps
}

export type GraphPlottingQuestionContentItem = {
  id: string
  kind: 'graph_plotting_question'
  title: string
  prompt?: string
  definition: GraphPlottingQuestionRenderProps
}

export type GeometryConstructionQuestionContentItem = {
  id: string
  kind: 'geometry_construction_question'
  title: string
  prompt?: string
  definition: GeometryConstructionQuestionRenderProps
}

export type FreeResponseQuestionContentItem = {
  id: string
  kind: 'free_response_question'
  title: string
  prompt?: string
  definition: FreeResponseQuestionRenderProps
}

export type StepwiseSolutionQuestionContentItem = {
  id: string
  kind: 'stepwise_solution_question'
  title: string
  prompt?: string
  definition: StepwiseSolutionQuestionRenderProps
}

export type FunctionExpressionDefinition = {
  id: string
  expr: string
  color: string
  lineWidth: number
  lineStyle: 'solid' | 'dashed' | 'dotted'
  visible: boolean
  label?: string
}

export type FunctionPlotterContentItem = {
  id: string
  kind: 'function_plotter'
  title: string
  prompt?: string
  config: FunctionPlotterLiteRenderProps
}

export type ParameterSliderGroupContentItem = {
  id: string
  kind: 'parameter_slider_group'
  title: string
  prompt?: string
  config: ParameterSliderGroupRenderProps
}

export type GeometryPoint2D = {
  x: number
  y: number
}

export type GeometryLabContentItem = {
  id: string
  kind: 'geometry_lab'
  title: string
  prompt?: string
  variant: 'triangle_lab' | 'circle_lab' | 'polygon_lab'
  config:
    | {
        vertices: [GeometryPoint2D, GeometryPoint2D, GeometryPoint2D]
        showSideLengths: boolean
        showAngles: boolean
        showArea: boolean
        showPerimeter: boolean
        showAltitude: boolean
        showMedian: boolean
        showAngleBisector: boolean
        showCircumcenter: boolean
        showIncenter: boolean
        showCentroid: boolean
        showOrthocenter: boolean
        title?: string
      }
    | {
        center: GeometryPoint2D
        radius: number
        showRadius: boolean
        showDiameter: boolean
        showChord: boolean
        showArc: boolean
        showSector: boolean
        showTangent: boolean
        showCentralAngle: boolean
        showInscribedAngle: boolean
        title?: string
      }
    | {
        polygonType: 'triangle' | 'quadrilateral' | 'pentagon' | 'hexagon' | 'custom'
        vertices: GeometryPoint2D[]
        showInteriorAngles: boolean
        showExteriorAngles: boolean
        showDiagonals: boolean
        showArea: boolean
        allowVertexDrag: boolean
        title?: string
      }
}

export type TeachingAssistContentItem = {
  id: string
  kind: 'teaching_assist'
  title: string
  prompt?: string
  knowledgeCard?: {
    title: string
    content: string
    summary?: string
    bullets?: string[]
    pitfalls?: string[]
    answerTemplate?: string
    scenarios?: string[]
    type: 'definition' | 'theorem' | 'formula' | 'note'
    severity: 'low' | 'medium' | 'high'
    example?: string
    showIcon: boolean
  }
  stepsPanel?: {
    steps: Array<{
      id: string
      content: string
      status?: 'pending' | 'current' | 'completed'
    }>
    showNumbers: boolean
    collapsible: boolean
    highlightCurrentStep: boolean
    allowReplay: boolean
  }
}

export type ClassroomPhase = 'diagnose' | 'teach' | 'practice' | 'assess' | 'adjust'

export type ClassroomInteraction = {
  id: string
  itemId: string
  itemTitle: string
  kind:
    | 'single_choice_question'
    | 'formula_input_question'
    | 'function_plotter'
    | 'parameter_slider_group'
    | 'geometry_lab'
    | 'teaching_assist'
    | 'source_reference'
  outcome: 'correct' | 'incorrect' | 'progress'
  feedback?: string
  detail?: string
  remainingAttempts?: number
}

export type ClassroomQuestionContext = {
  question: string
  sessionTitle?: string
  phase?: ClassroomPhase
  phaseLabel?: string
  stageId?: string
  stageTitle?: string
  stageObjective?: string
  teacherDirective?: string
  narrative?: string
  relatedItemTitles?: string[]
}

export type ClassroomAction = {
  id: string
  label: string
  instruction: string
}

export type ClassroomStageKind =
  | 'bridge'
  | 'teach'
  | 'practice'
  | 'review_choice'
  | 'assess'
  | 'summary'

export type ClassroomStage = {
  id: string
  title: string
  kind: ClassroomStageKind
  order: number
  objective: string
  teacherScript: string
  itemIds: string[]
  boardTitle?: string
  checkpoint?: string
  decisionPrompt?: string
  actions?: ClassroomAction[]
  onCorrectInstruction?: string
  onIncorrectInstruction?: string
  onProgressInstruction?: string
}

export type ClassroomSessionContentItem = {
  id: string
  kind: 'classroom_session'
  title: string
  phase: ClassroomPhase
  phaseLabel: string
  objective: string
  learnerState: string
  teacherDirective: string
  mastery: 'unknown' | 'emerging' | 'developing' | 'secure'
  focusPoints: string[]
  suggestedActions: ClassroomAction[]
  progressMode: 'sequential'
  currentStageId: string
  currentStageIndex: number
  stages: ClassroomStage[]
}

export type SourceReferenceContentItem = {
  id: string
  kind: 'source_reference'
  title: string
  segments: TextSegment[]
  citations?: CitationItem[]
}

export type MindMapContentItem = {
  id: string
  kind: 'mind_map'
  title: string
  mermaid: string
}

export type OutlineContentItem = {
  id: string
  kind: 'outline'
  title: string
  status: 'draft' | 'confirmed'
  summary?: string
  sections: OutlineSection[]
  mermaid?: string
  confirmLabel?: string
}

export type ContentItem =
  | {
      id: string
      kind: 'divider'
      title: string
    }
  | TextContentItem
  | StepsContentItem
  | GeoGebraContentItem
  | InteractiveContentItem
  | SingleChoiceQuestionContentItem
  | MultipleChoiceQuestionContentItem
  | NumericInputQuestionContentItem
  | FormulaInputQuestionContentItem
  | DragOrderQuestionContentItem
  | EquationBuildingQuestionContentItem
  | FractionBuildingQuestionContentItem
  | NumberLineQuestionContentItem
  | GraphPlottingQuestionContentItem
  | GeometryConstructionQuestionContentItem
  | FreeResponseQuestionContentItem
  | StepwiseSolutionQuestionContentItem
  | FunctionPlotterContentItem
  | ParameterSliderGroupContentItem
  | GeometryLabContentItem
  | TeachingAssistContentItem
  | ClassroomSessionContentItem
  | SourceReferenceContentItem
  | MindMapContentItem
  | OutlineContentItem

export type StructuredResponse = {
  responseId: string
  subject: Subject
  title: string
  summary?: string
  items: ContentItem[]
}

export type StreamEvent =
  | { event: 'response.started'; data: { responseId: string; subject: Subject; title: string } }
  | { event: 'item.delta'; data: { itemId: string; chunk: string } }
  | { event: 'item.completed'; data: { item: ContentItem } }
  | { event: 'response.completed'; data: { responseId: string } }
  | { event: 'response.failed'; data: { message: string } }

export type RepairGeoGebraRequest = {
  question?: string
  outline?: string
  title: string
  script: string
  intent?: string
  runtimeErrors?: GeoGebraRuntimeError[]
  failure: {
    line?: number
    failedCommand: string
    message: string
    attempt: number
  }
}

export function isGeoGebraItem(item: ContentItem): item is GeoGebraContentItem {
  return item.kind === 'geogebra'
}

export function isInteractiveItem(item: ContentItem): item is InteractiveContentItem {
  return item.kind === 'interactive'
}

export function isSingleChoiceQuestionItem(item: ContentItem): item is SingleChoiceQuestionContentItem {
  return item.kind === 'single_choice_question'
}

export function isFormulaInputQuestionItem(item: ContentItem): item is FormulaInputQuestionContentItem {
  return item.kind === 'formula_input_question'
}

export function isMultipleChoiceQuestionItem(item: ContentItem): item is MultipleChoiceQuestionContentItem {
  return item.kind === 'multiple_choice_question'
}

export function isNumericInputQuestionItem(item: ContentItem): item is NumericInputQuestionContentItem {
  return item.kind === 'numeric_input_question'
}

export function isDragOrderQuestionItem(item: ContentItem): item is DragOrderQuestionContentItem {
  return item.kind === 'drag_order_question'
}

export function isEquationBuildingQuestionItem(item: ContentItem): item is EquationBuildingQuestionContentItem {
  return item.kind === 'equation_building_question'
}

export function isFractionBuildingQuestionItem(item: ContentItem): item is FractionBuildingQuestionContentItem {
  return item.kind === 'fraction_building_question'
}

export function isNumberLineQuestionItem(item: ContentItem): item is NumberLineQuestionContentItem {
  return item.kind === 'number_line_question'
}

export function isGraphPlottingQuestionItem(item: ContentItem): item is GraphPlottingQuestionContentItem {
  return item.kind === 'graph_plotting_question'
}

export function isGeometryConstructionQuestionItem(item: ContentItem): item is GeometryConstructionQuestionContentItem {
  return item.kind === 'geometry_construction_question'
}

export function isFreeResponseQuestionItem(item: ContentItem): item is FreeResponseQuestionContentItem {
  return item.kind === 'free_response_question'
}

export function isStepwiseSolutionQuestionItem(item: ContentItem): item is StepwiseSolutionQuestionContentItem {
  return item.kind === 'stepwise_solution_question'
}

export function isFunctionPlotterItem(item: ContentItem): item is FunctionPlotterContentItem {
  return item.kind === 'function_plotter'
}

export function isParameterSliderGroupItem(item: ContentItem): item is ParameterSliderGroupContentItem {
  return item.kind === 'parameter_slider_group'
}

export function isGeometryLabItem(item: ContentItem): item is GeometryLabContentItem {
  return item.kind === 'geometry_lab'
}

export function isTeachingAssistItem(item: ContentItem): item is TeachingAssistContentItem {
  return item.kind === 'teaching_assist'
}

export function isClassroomSessionItem(item: ContentItem): item is ClassroomSessionContentItem {
  return item.kind === 'classroom_session'
}

export function isSourceReferenceItem(item: ContentItem): item is SourceReferenceContentItem {
  return item.kind === 'source_reference'
}

export function isMindMapItem(item: ContentItem): item is MindMapContentItem {
  return item.kind === 'mind_map'
}

export function isOutlineItem(item: ContentItem): item is OutlineContentItem {
  return item.kind === 'outline'
}

export function itemTextPreview(item: ContentItem): string {
  if (item.kind === 'text') {
    return item.content
  }

  if (item.kind === 'steps') {
    return item.steps.map((step) => `${step.title}：${step.content}`).join('\n')
  }

  if (item.kind === 'source_reference') {
    const segmentText = item.segments.map((segment) => segment.text).join('\n')
    const citationText = item.citations?.map((citation) => `${citation.label}：${citation.analysis}`).join('\n')
    return [segmentText, citationText].filter(Boolean).join('\n')
  }

  if (item.kind === 'geogebra') {
    return item.caption ?? item.script
  }

  if (item.kind === 'mind_map') {
    return item.mermaid
  }

  if (item.kind === 'outline') {
    return item.sections.map((section) => `${section.title}：${section.summary}`).join('\n')
  }

  if (item.kind === 'interactive') {
    return item.script.steps.map((step) => `${step.title}：${step.explanation}`).join('\n')
  }

  if (item.kind === 'single_choice_question') {
    return [
      item.prompt,
      item.definition.question,
      ...item.definition.options.map((option) => `${option.label}. ${option.text}`),
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'formula_input_question') {
    return [item.prompt, item.definition.stem, `目标表达式：${item.definition.expectedExpression}`]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'multiple_choice_question') {
    return [
      item.prompt,
      item.definition.question,
      ...item.definition.options.map((option) => `${option.label}. ${option.text}`),
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'numeric_input_question') {
    return [item.prompt, item.definition.stem, ...item.definition.blanks].filter(Boolean).join('\n')
  }

  if (item.kind === 'drag_order_question') {
    return [item.prompt, item.definition.stem, ...item.definition.items].filter(Boolean).join('\n')
  }

  if (item.kind === 'equation_building_question') {
    return [
      item.prompt,
      item.definition.stem,
      item.definition.template,
      ...item.definition.availableTokens,
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'fraction_building_question') {
    return [
      item.prompt,
      item.definition.stem,
      `目标分数：${item.definition.targetValue}`,
      ...item.definition.numerators,
      ...item.definition.denominators,
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'number_line_question') {
    return [item.prompt, item.definition.stem].filter(Boolean).join('\n')
  }

  if (item.kind === 'graph_plotting_question') {
    return [item.prompt, item.definition.stem, item.definition.taskDescription].filter(Boolean).join('\n')
  }

  if (item.kind === 'geometry_construction_question') {
    return [item.prompt, item.definition.stem, item.definition.taskDescription].filter(Boolean).join('\n')
  }

  if (item.kind === 'free_response_question') {
    return [item.prompt, item.definition.stem, item.definition.prompt].filter(Boolean).join('\n')
  }

  if (item.kind === 'stepwise_solution_question') {
    return [
      item.prompt,
      item.definition.stem,
      ...item.definition.steps.map((step) => (typeof step === 'string' ? step : step.prompt)),
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'function_plotter') {
    return [
      item.prompt,
      ...item.config.functions.map((fn) => `${fn.label ?? fn.id}: ${fn.expr}`),
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'parameter_slider_group') {
    return [
      item.prompt,
      ...item.config.sliders.map((slider) => `${slider.label}: ${slider.hint ?? '滑块参数'}`),
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'geometry_lab') {
    return [item.prompt, item.variant].filter(Boolean).join('\n')
  }

  if (item.kind === 'teaching_assist') {
    return [
      item.prompt,
      item.knowledgeCard?.title,
      item.knowledgeCard?.summary,
      item.knowledgeCard?.content,
      item.knowledgeCard?.answerTemplate,
      ...(item.knowledgeCard?.bullets ?? []),
      ...(item.knowledgeCard?.pitfalls ?? []),
      ...(item.knowledgeCard?.scenarios ?? []),
      ...(item.stepsPanel?.steps.map((step) => step.content) ?? []),
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'classroom_session') {
    const currentStage = item.stages.find((stage) => stage.id === item.currentStageId) ?? item.stages[0]
    return [
      item.phaseLabel,
      currentStage?.title,
      item.objective,
      item.learnerState,
      item.teacherDirective,
      ...item.focusPoints,
      ...item.suggestedActions.map((action) => action.label),
    ]
      .filter(Boolean)
      .join('\n')
  }

  return item.title
}
