import type {
  FormulaInputQuestionRenderProps,
  SingleChoiceQuestionRenderProps,
} from '@zhiqiran/protocol'

export type Subject = 'shu' | 'wen'
export type TeachingMode = 'classroom' | 'note' | 'video'
export type NoteComponentType =
  | 'single_choice_question'
  | 'formula_input_question'
  | 'function_plotter'
  | 'geometry_lab'
  | 'teaching_assist'

export type Audience = 'student' | 'parent' | 'teacher'
export type ExplainMode = 'text_plus' | 'interactive'

export type AskStreamRequest = {
  question: string
  sourceText?: string
  imageDataUrls?: string[]
  taskType?: string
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
  teachingMode?: TeachingMode
  preferredComponents?: NoteComponentType[]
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
  config: {
    functions: FunctionExpressionDefinition[]
    xRange: readonly [number, number]
    yRange: readonly [number, number]
    showGrid: boolean
    showLegend: boolean
    showIntercepts: boolean
    showVertex: boolean
    showVertexCoordinates: boolean
    showAxisOfSymmetry: boolean
    showRoots: boolean
    showSamplePoints: boolean
    sampleDensity: number
    showDomainMask: boolean
    showRangeHint: boolean
  }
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
  | FormulaInputQuestionContentItem
  | FunctionPlotterContentItem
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

export function isFunctionPlotterItem(item: ContentItem): item is FunctionPlotterContentItem {
  return item.kind === 'function_plotter'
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

  if (item.kind === 'function_plotter') {
    return [
      item.prompt,
      ...item.config.functions.map((fn) => `${fn.label ?? fn.id}: ${fn.expr}`),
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
      item.knowledgeCard?.content,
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
