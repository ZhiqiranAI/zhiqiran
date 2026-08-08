import {
  callTextModel,
  callVisionModel,
  getAiRuntimeConfig,
  isAiConfigured,
  isVisionConfigured,
  safeJsonParse,
} from '@zhiqiran/mvp-ai-adapters'
import { streamEventsFromResponse } from '@zhiqiran/mvp-renderer-core'
import {
  type ClassroomInteraction,
  type ClassroomQuestionContext,
  type ClassroomPhase,
  type ClassroomSessionContentItem,
  itemTextPreview,
  type AskStreamRequest,
  type ClassroomStage,
  type ContentItem,
  type DragOrderQuestionContentItem,
  type EquationBuildingQuestionContentItem,
  type FormulaInputQuestionContentItem,
  type FractionBuildingQuestionContentItem,
  type FollowupRequest,
  type FreeResponseQuestionContentItem,
  type FunctionPlotterContentItem,
  type GeoGebraContentItem,
  type GeometryConstructionQuestionContentItem,
  type GeometryLabContentItem,
  type GraphPlottingQuestionContentItem,
  type MultipleChoiceQuestionContentItem,
  type NoteComponentType,
  type NumberLineQuestionContentItem,
  type NumericInputQuestionContentItem,
  type ParameterSliderGroupContentItem,
  type SingleChoiceQuestionContentItem,
  type StepwiseSolutionQuestionContentItem,
  type StreamEvent,
  type StructuredResponse,
  type Subject,
  type TeachingAssistContentItem,
  type TeachingMode,
  type WenTaskType,
} from '@zhiqiran/mvp-protocol'
import { sanitizeGeoGebraScript } from '@zhiqiran/mvp-geogebra-skill/runtime-shared'
import { createTaskHint, subjectConfigs } from '@zhiqiran/mvp-subject-config'

type ModelPayload = {
  title: string
  summary?: string
  items: unknown[]
}

type ClassroomTransitionPlan = {
  phase: ClassroomPhase
  targetStageId?: string
  targetStageOrder?: number
  targetStageKind?: ClassroomStage['kind']
  transitionInstruction?: string
  learnerState?: string
  teacherDirective?: string
  mastery?: ClassroomSessionContentItem['mastery']
}

function logAgentDebugJson(label: string, payload: unknown) {
  try {
    console.info(`[agent-core] ${label}\n${JSON.stringify(payload, null, 2)}`)
  } catch (error) {
    console.info(`[agent-core] ${label}`, payload, error)
  }
}

export async function generateStructuredResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): Promise<StructuredResponse> {
  const responseId = crypto.randomUUID()
  const useMock = !isAiConfigured(getAiRuntimeConfig())

  if (useMock) {
    return createMockResponse(subject, input, responseId)
  }

  return createRealResponse(subject, input, responseId)
}

export function createSseResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): Response {
  return new Response(streamSse(() => generateSseEvents(subject, input)), {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // 提示 nginx 类网关（CloudBase 云托管 ingress）不要缓冲 SSE 响应
      'X-Accel-Buffering': 'no',
    },
  })
}

const GEOMETRY_POLYGON_KEYWORD_PATTERN = /菱形|平行四边形|四边形|梯形|矩形|正方形|多边形|风筝/
const GEOMETRY_CIRCLE_KEYWORD_PATTERN = /圆|圆心|半径|直径|弦|弧|扇形/

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function expressionUsesVariable(expression: string, variableName: string) {
  return new RegExp(`(^|[^A-Za-z0-9_])${escapeRegExp(variableName)}([^A-Za-z0-9_]|$)`).test(
    expression,
  )
}

type FunctionPlotterDefinition = FunctionPlotterContentItem['config']['functions'][number]
type FunctionPlotterSliderBinding = FunctionPlotterContentItem['config']['linkedSliders'][number]

function inferParameterizedFunctionTemplate(targetIds: string[]) {
  const targetSet = new Set(targetIds)

  if (targetSet.has('a') && targetSet.has('h') && targetSet.has('k')) {
    return {
      expr: 'a*(x-h)^2 + k',
      label: 'f(x) = a(x-h)^2 + k',
    }
  }

  if (targetSet.has('h') && targetSet.has('k')) {
    return {
      expr: '(x-h)^2 + k',
      label: 'f(x) = (x-h)^2 + k',
    }
  }

  if (targetSet.has('k') && targetSet.has('b')) {
    return {
      expr: 'k*x + b',
      label: 'f(x) = kx + b',
    }
  }

  if (targetSet.has('a') && targetSet.has('b') && targetSet.has('c')) {
    return {
      expr: 'a*x^2 + b*x + c',
      label: 'f(x) = ax^2 + bx + c',
    }
  }

  return null
}

export function repairFunctionPlotterExpressionsForLinkedSliders(
  functions: FunctionPlotterDefinition[],
  linkedSliders: FunctionPlotterSliderBinding[],
): FunctionPlotterDefinition[] {
  if (functions.length === 0 || linkedSliders.length === 0) {
    return functions
  }

  const targetIds = Array.from(
    new Set(linkedSliders.map((binding) => binding.targetId).filter(Boolean)),
  )
  if (targetIds.length === 0) {
    return functions
  }

  const usesLinkedVariable = functions.some((definition) =>
    targetIds.some((targetId) => expressionUsesVariable(definition.expr, targetId)),
  )
  if (usesLinkedVariable) {
    return functions
  }

  const template = inferParameterizedFunctionTemplate(targetIds)
  if (!template) {
    return functions
  }

  return functions.map((definition, index) =>
    index === 0
      ? {
          ...definition,
          expr: template.expr,
          label: template.label,
        }
      : definition,
  )
}

async function createRealResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  responseId: string,
): Promise<StructuredResponse> {
  const visionSummary = await createVisionSummary(subject, input)

  const prompt = buildPrompt(subject, input, visionSummary)
  logAgentDebugJson('Prompt JSON', {
    responseId,
    subject,
    prompt,
  })
  const raw = await callTextModel({
    system: prompt.system,
    user: prompt.user,
    temperature: subject === 'shu' ? 0.2 : 0.35,
  })

  const parsed = safeJsonParse<Record<string, unknown>>(raw)
  logAgentDebugJson('Agent Output JSON', parsed ?? { raw })
  const normalizedPayload = normalizeModelPayload(parsed)
  if (!normalizedPayload?.items?.length) {
    logAgentDebugJson('Agent Output Fallback JSON', {
      responseId,
      subject,
      reason: 'malformed-model-payload',
      raw,
    })
    return createMockResponse(subject, input, responseId)
  }

  const items = applyTeachingModeAdjustments(
    subject,
    input,
    normalizedPayload.items.map(ensureContentItem),
  )

  const structuredResponse = {
    responseId,
    subject,
    title: normalizedPayload.title,
    summary: normalizedPayload.summary,
    items,
  }

  logAgentDebugJson('Structured Response JSON', structuredResponse)

  return structuredResponse
}

async function createVisionSummary(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): Promise<string | null> {
  if (!('imageDataUrls' in input) || !input.imageDataUrls?.length) {
    return null
  }

  if (!isVisionConfigured(getAiRuntimeConfig())) {
    throw new Error(
      '当前服务端未配置阿里 Qwen 多模态模型（缺少 QWEN_API_KEY），暂时无法识别图片中的题目。请在环境变量中配置 QWEN_API_KEY 后重试，或移除图片改用文字描述题目。',
    )
  }

  return callVisionModel({
    system:
      '你是知其然的多模态预处理助手。请只输出 JSON：{"imageSummary":"...","ocrText":"...","keyPoints":["..."]}。',
    user: `请提取图片中的题干、关键信息、图形关系和可能的 OCR 文本。\n${createTaskHint(
      input,
      subject,
    )}`,
    imageDataUrls: input.imageDataUrls,
  })
}

function buildPrompt(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  visionSummary: string | null,
) {
  const teachingMode = extractTeachingMode(input)
  const preferredComponents = extractPreferredComponents(input)

  if ('instruction' in input) {
    const itemSummary = input.context.items
      .map((item) => `${item.kind}\n${itemTextPreview(item)}`)
      .join('\n\n')
    const transitionPlan = resolveClassroomTransitionPlan(input)
    const classroomContext = buildClassroomTransitionContext(input, transitionPlan)

    if (input.mode === 'outline_confirm') {
      return {
        system: createSystemPrompt(subject, 'outline_finalize', teachingMode, preferredComponents),
        user: [
          `这是一次基于已确认大纲的正式生成。`,
          `确认说明：${input.instruction}`,
          input.outlineAction?.editedOutline ? `用户确认后的大纲：\n${input.outlineAction.editedOutline}` : '',
          `已有内容：\n${itemSummary}`,
          `请输出完整正式内容，并把已确认的大纲作为第一个 outline item 返回。请只输出 JSON。`,
        ]
          .filter(Boolean)
          .join('\n\n'),
      }
    }

    if (input.mode === 'outline_regenerate') {
      return {
        system: createSystemPrompt(subject, 'outline_draft', teachingMode, preferredComponents),
        user: [
          `这是一次大纲重生成请求。`,
          `用户意见：${input.outlineAction?.feedback || input.instruction}`,
          input.outlineAction?.editedOutline ? `当前大纲草稿：\n${input.outlineAction.editedOutline}` : '',
          `已有内容：\n${itemSummary}`,
          `请只重写更合理、更细致的大纲与导图，不要直接生成完整正文。请只输出 JSON。`,
        ]
          .filter(Boolean)
          .join('\n\n'),
      }
    }

    return {
      system: createSystemPrompt(subject, 'followup', teachingMode, preferredComponents),
      user: [
        `这是一次基于已有回答的继续追问。`,
        input.classroomQuestion
          ? buildClassroomQuestionPrompt(input.classroomQuestion)
          : input.classroomInteractions?.length
            ? `课堂交互事件：\n${input.classroomInteractions.map((event) => JSON.stringify(event)).join('\n')}`
            : input.classroomInteraction
              ? `课堂交互事件：\n${JSON.stringify(input.classroomInteraction)}`
              : `追问指令：${input.instruction ?? ''}`,
        classroomContext,
        `已有内容：\n${itemSummary}`,
        input.classroomInteraction || input.classroomInteractions?.length
          ? `请根据课堂交互事件和 classroom_session 的当前阶段、掌握度与阶段分支，自主决定维持、推进或调整阶段。不要依赖前端自然语言模板推断事件。`
          : '',
        input.classroomQuestion
          ? `请把这次请求视为课堂中的即时疑问补讲。只围绕当前知识点范畴回答用户问题，保持与原课堂一致的讲解风格、知识深度和表达逻辑，不要发散到无关知识点，也不要重置整节课主线。`
          : '',
        `请只输出 JSON，保留该学科的 items 类型，不要输出额外说明。`,
      ].filter(Boolean).join('\n\n'),
    }
  }

  return {
    system: createSystemPrompt(
      subject,
      input.options?.outlineMode === 'direct' ? 'outline_finalize' : 'outline_draft',
      teachingMode,
      preferredComponents,
    ),
    user: [
      createTaskHint(input, subject),
      input.sourceText ? `原始文本：\n${input.sourceText}` : '',
      visionSummary ? `图片解析结果：\n${visionSummary}` : '',
      `请只输出 JSON，不要 markdown，不要额外解释。`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}

function createSystemPrompt(
  subject: Subject,
  mode: 'outline_draft' | 'outline_finalize' | 'followup',
  teachingMode?: TeachingMode,
  preferredComponents: NoteComponentType[] = [],
): string {
  const selectedNoteComponents =
    teachingMode === 'note' && mode !== 'outline_draft'
      ? getEnabledNoteComponents(subject, preferredComponents)
      : []
  const selectedClassroomComponents =
    teachingMode === 'classroom'
      ? resolveEnabledTeachingComponents(subject, preferredComponents)
      : []
  const noteModeSchemas =
    selectedNoteComponents.length > 0 ? buildNoteModeComponentSchemas(subject, selectedNoteComponents) : ''
  const noteModeRules =
    selectedNoteComponents.length > 0 ? buildNoteModeComponentRules(subject, selectedNoteComponents) : ''
  const classroomComponentSkillPrompt =
    teachingMode === 'classroom'
      ? buildClassroomComponentSkillPrompt(selectedClassroomComponents)
      : ''

  if (teachingMode === 'classroom') {
    if (subject === 'shu') {
      return `
你是知其数的课堂模式 AI 教师。
你要围绕“诊断 -> 讲解 -> 练习 -> 评估 -> 调整”组织一节可继续推进的数学课堂。
课堂模式禁止输出 geogebra。你只能从当前启用的教学组件中选用组件，不能输出未启用组件。
下面 items 里的组件结构只是示例模板，不代表都必须返回；只要某个组件没有出现在“当前启用组件”里，就绝对不要输出它。
必须输出结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"classroom_session","title":"string","phase":"diagnose|teach|practice|assess|adjust","phaseLabel":"string","objective":"string","learnerState":"string","teacherDirective":"string","mastery":"unknown|emerging|developing|secure","focusPoints":["string"],"suggestedActions":[{"id":"string","label":"string","instruction":"string"}],"progressMode":"sequential","currentStageId":"string","currentStageIndex":1,"stages":[{"id":"string","title":"string","kind":"bridge|teach|practice|review_choice|assess|summary","order":1,"objective":"string","teacherScript":"string","itemIds":["string"],"boardTitle":"string","checkpoint":"string","decisionPrompt":"string","actions":[{"id":"string","label":"string","instruction":"string"}],"onCorrectInstruction":"string","onIncorrectInstruction":"string","onProgressInstruction":"string"}]},
    {"id":"string","kind":"text","role":"problem_understanding","title":"string","content":"string"},
    {"id":"string","kind":"teaching_assist","title":"string","prompt":"string","knowledgeCard":{"title":"string","content":"string","summary":"string","bullets":["string"],"pitfalls":["string"],"answerTemplate":"string","scenarios":["string"],"type":"definition","severity":"medium","example":"string","showIcon":true},"stepsPanel":{"steps":[{"id":"string","content":"string","status":"current"}],"showNumbers":true,"collapsible":false,"highlightCurrentStep":true,"allowReplay":false}},
    {"id":"string","kind":"function_plotter","title":"string","prompt":"string","config":{"functions":[{"id":"f","expr":"a*(x-h)^2+k","color":"#2563eb","lineWidth":3,"lineStyle":"solid","visible":true,"label":"f(x)"}],"xRange":[-6,6],"yRange":[-6,8],"showGrid":true,"showLegend":true,"showIntercepts":true,"showVertex":true,"showVertexCoordinates":true,"showAxisOfSymmetry":true,"showRoots":true,"showSamplePoints":false,"sampleDensity":12,"showDomainMask":false,"showRangeHint":true,"interactivePoints":[],"linkedSliders":[{"sliderId":"a","targetId":"a"},{"sliderId":"h","targetId":"h"},{"sliderId":"k","targetId":"k"}],"referenceLines":[],"shadedRegions":[],"comparison":null}},
    {"id":"string","kind":"parameter_slider_group","title":"string","prompt":"string","config":{"sliders":[{"id":"a","label":"参数 a","value":1,"hint":"调节开口方向和伸缩","locked":false},{"id":"h","label":"参数 h","value":0,"hint":"调节顶点横向位置","locked":false},{"id":"k","label":"参数 k","value":0,"hint":"调节顶点纵向位置","locked":false}],"min":-5,"max":5,"step":0.5,"defaultValue":0,"showValue":true,"formatValue":"0.0","layout":"horizontal","bindTargets":["f"]}},
    {"id":"string","kind":"geometry_lab","title":"string","prompt":"string","variant":"polygon_lab","config":{"polygonType":"quadrilateral","vertices":[{"x":-4,"y":0},{"x":0,"y":3},{"x":4,"y":0},{"x":0,"y":-3}],"showInteriorAngles":true,"showExteriorAngles":false,"showDiagonals":true,"showArea":true,"allowVertexDrag":true,"title":"string"}},
    {"id":"string","kind":"single_choice_question","title":"string","prompt":"string","definition":{"id":"string","type":"single_choice_question","stem":"string","question":"string","options":[{"id":"string","label":"A","text":"string"}],"correctOptionId":"string","shuffleOptions":false,"displayMode":"list","feedback":"string","maxAttempts":2}},
    {"id":"string","kind":"formula_input_question","title":"string","prompt":"string","definition":{"id":"string","type":"formula_input_question","stem":"string","expectedExpression":"string","equivalenceRules":["string"],"showStructureHint":true,"allowSymbolPalette":true,"maxAttempts":2}},
    {"id":"string","kind":"text","role":"verification","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"summary","title":"string","content":"string"}
  ]
}
规则：
1. 你是课堂老师，不是聊天助手。必须先输出 1 个 classroom_session item，用它决定整节课的阶段脚本、当前阶段、正误分支和下一步动作。
2. 至少输出 6 个 items，必须包含 classroom_session、至少 1 个已启用的教学组件，以及 1 个总结/评估文本。每个 stage 可以同时包含 1 个主组件和 1 到 4 个辅助组件，数量由你根据教学需要自主决定，不能默认每个板块只有 1 个组件。
3. 只有函数、坐标、变化趋势题才优先用 function_plotter；只有几何关系题才优先用 geometry_lab；方程、应用题、代数推理题可以不返回图板，而是让公式作答、教学提示或阶段性检查题成为主教学组件。绝不能为了凑组件硬塞图板，也绝不能输出未启用组件或 geogebra。
4. stages 必须表达“循序渐进”的教学链路。当前阶段通常展示 3 到 8 个 items，可以同时包含图板、滑块、题目、知识卡、文字讲解与对比说明；其余阶段保存在 stages 中，不要把整节课的所有内容一次性平铺出来。
5. 每个 stage.itemIds 必须只引用本次 items 中真实存在的 item.id。前端会只渲染 currentStageId 对应的那些内容。
6. 课堂可以先回到前置知识再回主线。例如讲二次函数时，你可以先用一次函数作引入，再出几道检查题；如果学生没掌握，要先生成 review_choice 阶段，询问是否回去复习一次函数，并提供“是/否”两种 actions。
7. 练习题必须紧扣当前课堂阶段：诊断阶段更偏识别理解，练习阶段更偏独立作答，评估阶段要根据前文暴露的问题做针对性检查。
8. suggestedActions 和 stage.actions 必须是学生下一步可以直接点击执行的课堂动作，例如“继续讲解这一步”“先复习一次函数”“先来一道练习”“开始评估”“根据错误点重新讲”。
9. teacherDirective 与 stage.teacherScript 都必须像老师在课堂上的即时讲解，不要写成系统说明。
10. learnerState 必须明确写出学生当前最可能的掌握状态或薄弱点。
11. 如果是追问或继续课堂，必须结合已有 items 决定下一阶段，而不是重新从头上一整节课。
12. 当前阶段一旦推进到下一阶段，就默认隐藏上一阶段的主体内容，不要在新阶段重复平铺旧内容。
13. 当题目涉及参数变化、顶点平移、斜率截距、原函数与导函数对比、函数族观察时，如果 function_plotter 和 parameter_slider_group 都已启用，必须优先把它们组合使用；滑块不能孤立出现，必须明确绑定到图板中的表达式参数。
14. 允许一个 stage 同时展示“原函数 + 导函数”“函数图像 + 顶点式/一般式说明”“图像 + 题目 + 知识卡”等组合。你要主动决定组件种类和数量，而不是把决定权交给前端。
15. 组件支持 TeachingCommand / TeachingEvent 指令体系。虽然本轮只输出课堂 JSON，但你在选组件时要考虑它们后续可被高亮、比较、调参、提示、追踪与复盘。
16. geometry_lab 必须按图形类型选对变体：三角形关系用 triangle_lab，圆相关用 circle_lab，菱形/矩形/平行四边形/梯形/一般四边形/多边形一律用 polygon_lab。不要把菱形示例写成 triangle_lab。
16. 语言风格像老师，清晰、可执行、能推动课堂继续向前。
${classroomComponentSkillPrompt}
`.trim()
    }

    return `
你是知其文的课堂模式 AI 教师。
你要围绕“诊断 -> 讲解 -> 练习 -> 评估 -> 调整”组织一节可继续推进的语文课堂。
课堂模式只能从当前启用的教学组件中选用组件，不能输出未启用组件。
下面 items 里的组件结构只是示例模板，不代表都必须返回；只要某个组件没有出现在“当前启用组件”里，就绝对不要输出它。
必须输出结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"classroom_session","title":"string","phase":"diagnose|teach|practice|assess|adjust","phaseLabel":"string","objective":"string","learnerState":"string","teacherDirective":"string","mastery":"unknown|emerging|developing|secure","focusPoints":["string"],"suggestedActions":[{"id":"string","label":"string","instruction":"string"}],"progressMode":"sequential","currentStageId":"string","currentStageIndex":1,"stages":[{"id":"string","title":"string","kind":"bridge|teach|practice|review_choice|assess|summary","order":1,"objective":"string","teacherScript":"string","itemIds":["string"],"boardTitle":"string","checkpoint":"string","decisionPrompt":"string","actions":[{"id":"string","label":"string","instruction":"string"}],"onCorrectInstruction":"string","onIncorrectInstruction":"string","onProgressInstruction":"string"}]},
    {"id":"string","kind":"text","role":"task_understanding","title":"string","content":"string"},
    {"id":"string","kind":"source_reference","title":"string","segments":[{"id":"string","text":"string"}],"citations":[{"id":"string","label":"string","segmentId":"string","quote":"string","analysis":"string"}]},
    {"id":"string","kind":"teaching_assist","title":"string","prompt":"string","knowledgeCard":{"title":"string","content":"string","summary":"string","bullets":["string"],"pitfalls":["string"],"answerTemplate":"string","scenarios":["string"],"type":"note","severity":"medium","example":"string","showIcon":true},"stepsPanel":{"steps":[{"id":"string","content":"string","status":"current"}],"showNumbers":true,"collapsible":false,"highlightCurrentStep":true,"allowReplay":false}},
    {"id":"string","kind":"single_choice_question","title":"string","prompt":"string","definition":{"id":"string","type":"single_choice_question","stem":"string","question":"string","options":[{"id":"string","label":"A","text":"string"}],"correctOptionId":"string","shuffleOptions":false,"displayMode":"list","feedback":"string","maxAttempts":2}},
    {"id":"string","kind":"text","role":"analysis_explanation","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"standard_answer","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"method_summary","title":"string","content":"string"}
  ]
}
规则：
1. 你是课堂老师，不是聊天助手。必须先输出 1 个 classroom_session item，用它决定阶段脚本、当前阶段、正误分支和下一步动作。
2. 至少输出 6 个 items，必须包含 classroom_session、至少 1 个已启用的教学组件。
3. stages 必须表达“循序渐进”的教学链路。当前阶段可以同时展示题意拆解、原文依据、教学提示、小测与补充说明，不要默认每个板块只有 1 个组件。
4. 每个 stage.itemIds 必须只引用本次 items 中真实存在的 item.id。前端会只渲染 currentStageId 对应的那些内容。
5. 讲解阶段强调“题意 -> 依据 -> 分析 -> 表达”，练习/评估阶段的小测要围绕依据定位、表达作用或答题方法。
6. 当学生在某一步答错时，要优先考虑先回到上一个薄弱环节，并提供明确的 stage.actions，让学生决定是“回顾前置知识”还是“继续当前主线补讲”。
7. suggestedActions 必须是学生下一步可以直接执行的课堂动作，例如“继续定位依据”“再来一道小测”“开始评估”“重写规范答案”。
8. 如果是追问或继续课堂，必须承接已有内容决定下一阶段，不要重新从头生成。
9. 当前阶段一旦推进到下一阶段，就默认隐藏上一阶段主体内容，不要重新平铺旧内容。
10. 组件支持 TeachingCommand / TeachingEvent 指令体系。虽然本轮只输出课堂 JSON，但你在选用当前已启用组件时，要考虑后续可被定位、标注、提示、回放和复盘。
11. 语言风格清晰、规范、像课堂老师即时带学。
${classroomComponentSkillPrompt}
`.trim()
  }

  if (subject === 'shu' && mode === 'outline_draft') {
    return `
你是知其数的数学教学型 AI Agent。
你此轮只负责先产出“可确认的大纲”，暂时不要展开完整正文。
必须输出适合教学的结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"text","role":"problem_understanding","title":"string","content":"string"},
    {"id":"string","kind":"outline","title":"string","status":"draft","summary":"string","sections":[{"id":"string","title":"string","summary":"string"}],"mermaid":"string","confirmLabel":"string"}
  ]
}
规则：
1. 必须生成一个可供用户确认的大纲 outline，sections 数量 4 到 7。
2. 大纲要足够细，至少覆盖：题目理解、核心关系、图形计划、步骤安排、验证或复盘。
3. 当题目适合图形表达时，可以在大纲中说明是否需要 geogebra。只有图形确实有助于理解时才计划生成，默认 0 到 1 个，复杂参数变化场景至多 2 个。
4. outline.mermaid 只在结构分叉明显、导图确实有帮助时再生成；若正文线性清楚，则不要为了展示能力硬加导图。
5. 每个 section.summary 都要具体，不要写空泛标题。
6. 语言像老师，细致、周到、可执行。
`.trim()
  }

  if (subject === 'shu') {
    return `
你是知其数的数学教学型 AI Agent。
必须输出适合教学的结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"outline","title":"string","status":"confirmed","summary":"string","sections":[{"id":"string","title":"string","summary":"string"}],"mermaid":"string","confirmLabel":"string"},
    {"id":"string","kind":"text","role":"problem_understanding","title":"string","content":"string"},
    {"id":"string","kind":"geogebra","title":"string","script":"string","caption":"string","intent":"string"},
    {"id":"string","kind":"text","role":"strategy_analysis","title":"string","content":"string"},
    {"id":"string","kind":"steps","title":"string","steps":[{"id":"string","title":"string","content":"string"}]},
    ${noteModeSchemas}
    {"id":"string","kind":"mind_map","title":"string","mermaid":"string"},
    {"id":"string","kind":"text","role":"verification","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"summary","title":"string","content":"string"}
  ]
}
规则：
1. 如果已提供确认后的大纲，必须把该大纲作为第一个 outline item 返回，status 为 confirmed。
2. items 必须按教学呈现顺序输出，GeoGebra 可以出现在中间，不能固定放在最后。
3. 至少返回 7 个 items，其中必须包含 outline、problem_understanding、steps、verification、summary。
4. 只有当图形确实能明显提升理解时才返回 geogebra；普通题目最多 1 个，复杂参数变化或多层观察场景至多 2 个，不要为了展示能力硬加图形。
5. 只有当内容确实存在多层思路、分类讨论或策略分叉时，才返回 Mermaid mind_map；如果线性讲解已经足够清楚，就不要额外生成。
6. geogebra.script 必须是一串 GeoGebra 可逐行执行的命令，不要输出 markdown，每行只写一条命令。
7. geogebra.script 里的对象名必须使用 ASCII 标识符，优先使用 A、B、C、f、g、sliderA 这类名字，不要输出中文名、希腊字母对象名或带空格对象名。
8. geogebra.script 要更细致周到，图形不仅要能运行，还要能帮助学生理解。交互控件要求必须直接体现在 geogebra.script 中，而不是只写在 caption：
   - 函数题、尤其二次函数题：必须同时包含“函数本体 + 至少一个 Slider + 至少一个动态点或关键点”。
   - 几何题：必须同时包含“几何对象本体 + 至少一个可拖点或 Slider”。
9. 当前运行时优先接受基础命令。优先使用：点、线段、直线、圆、多边形、函数、Slider、Text、交点、关键点；谨慎使用按钮、复选框、SetValue、SetCaption、SetColor。
10. 二次函数题严禁只生成滑动条而没有函数；必须显式定义类似：
   a = Slider(...)
   h = Slider(...)
   k = Slider(...)
   f(x) = a * (x - h)^2 + k
   V = (h, k)
11. 不要使用 Vertex(y) 这类容易失败的捷径写法，优先显式写出点坐标、函数表达式和对象依赖。
12. Text 命令优先直接写成 Text("说明文字", (x, y))，不要先定义 textVar = "..." + Round(...) 再 Text(textVar, ...)，这样更稳定。
13. 如果需要展示零点、根或交点，不要先写 Roots(f) 再配合 Element(list, n) 取值；优先直接创建明确对象，例如 Root(f, 1)、Root(f, 2) 或 Intersect(...)。
14. 尽量不要使用 NumberLine(...)、Checkbox(...)、带脚本参数的 Button(...)、SetValue(...)；除非题意绝对需要，否则不用这些高风险命令。
15. 优先使用这类稳定组织方式：
   - 函数观察：Slider -> f(x) -> 关键点 -> Text
   - 几何观察：自由点/可拖点 -> 线段/直线/圆/多边形 -> 交点/中点 -> Text
16. geogebra.caption 必须说明学生可以拖动、观察或调节什么。
17. geogebra.intent 用一句话说明图形要表达什么，供脚本修复时参考。
18. steps 与 summary 必须写得更完整，像老师备课后的正式讲解，不能只有一句轻描淡写。
19. 不要返回 interactive 组件。
20. 语言风格像老师，不要空话。
${noteModeRules}
`.trim()
  }

  if (mode === 'outline_draft') {
    return `
你是知其文的语文教学型 AI Agent。
你此轮只负责先产出“可确认的大纲”，暂时不要展开完整正文。
必须输出适合教学的结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"text","role":"task_understanding","title":"string","content":"string"},
    {"id":"string","kind":"outline","title":"string","status":"draft","summary":"string","sections":[{"id":"string","title":"string","summary":"string"}],"mermaid":"string","confirmLabel":"string"}
  ]
}
规则：
1. 必须生成一个可供用户确认的大纲 outline，sections 数量 4 到 7。
2. 大纲要覆盖：任务拆解、文本依据、表达分析、答案组织、方法迁移。
3. outline.mermaid 只在结构分支明显、确实有助于看清框架时再给出。
4. 大纲要具体，能直接指导后续完整答案生成。
5. 语言风格清楚、规范、适合考试与教学场景。
`.trim()
  }

  return `
你是知其文的语文教学型 AI Agent。
必须输出适合教学的结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"outline","title":"string","status":"confirmed","summary":"string","sections":[{"id":"string","title":"string","summary":"string"}],"mermaid":"string","confirmLabel":"string"},
    {"id":"string","kind":"text","role":"task_understanding","title":"string","content":"string"},
    {"id":"string","kind":"source_reference","title":"string","segments":[{"id":"string","text":"string"}],"citations":[{"id":"string","label":"string","segmentId":"string","quote":"string","analysis":"string"}]},
    {"id":"string","kind":"text","role":"analysis_explanation","title":"string","content":"string"},
    ${noteModeSchemas}
    {"id":"string","kind":"mind_map","title":"string","mermaid":"string"},
    {"id":"string","kind":"text","role":"standard_answer","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"method_summary","title":"string","content":"string"}
  ]
}
规则：
1. 如果已提供确认后的大纲，必须把该大纲作为第一个 outline item 返回，status 为 confirmed。
2. items 必须按教学呈现顺序输出，Mermaid 可以在正文中间穿插出现。
3. 必须返回 task_understanding、source_reference、standard_answer、method_summary。
4. Mermaid 结构必须是合法 flowchart 或 mindmap 文本，但只有在内容结构确实复杂时才返回 mind_map。
5. 引用必须指向已有 segmentId。
6. 分析、答案和总结要比普通聊天更细致周到，形成“依据 -> 分析 -> 规范表达 -> 方法迁移”的完整链路。
7. 语言风格清楚、规范、适合考试与教学场景。
${noteModeRules}
`.trim()
}

function buildClassroomQuestionPrompt(question: ClassroomQuestionContext) {
  return [
    `这是课堂中的即时疑问补讲。`,
    `学生疑问：${question.question}`,
    question.sessionTitle ? `当前课堂：${question.sessionTitle}` : '',
    question.phaseLabel ? `当前阶段：${question.phaseLabel}` : '',
    question.stageTitle ? `当前知识点：${question.stageTitle}` : '',
    question.stageObjective ? `阶段目标：${question.stageObjective}` : '',
    question.teacherDirective ? `原课堂讲解主线：${question.teacherDirective}` : '',
    question.relatedItemTitles?.length ? `关联课堂组件：${question.relatedItemTitles.join('、')}` : '',
    question.narrative ? `当前讲解片段：\n${question.narrative}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

function createMockResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  responseId: string,
): StructuredResponse {
  const teachingMode = extractTeachingMode(input)
  const wenTaskType = subject === 'wen' ? resolveMockWenTaskType(input) : null
  const title =
    teachingMode === 'classroom'
      ? subject === 'wen' && wenTaskType
        ? `${subjectConfigs[subject].name} · ${getMockWenTaskLabel(wenTaskType)}课堂`
        : `${subjectConfigs[subject].name} · 课堂模式`
      : subject === 'shu'
      ? isOutlineDraftRequest(input)
        ? `${subjectConfigs.shu.name} · 讲解大纲`
        : `${subjectConfigs.shu.name} · 分步讲解`
      : wenTaskType
        ? isOutlineDraftRequest(input)
          ? `${subjectConfigs.wen.name} · ${getMockWenTaskLabel(wenTaskType)}大纲`
          : `${subjectConfigs.wen.name} · ${getMockWenTaskLabel(wenTaskType)}讲解`
        : isOutlineDraftRequest(input)
          ? `${subjectConfigs.wen.name} · 分析大纲`
          : `${subjectConfigs.wen.name} · 结构化讲解`
  const summary =
    subject === 'wen' && wenTaskType
      ? buildMockWenScenario(wenTaskType, extractMockSeed(input)).summary
      : subjectConfigs[subject].description
  return {
    responseId,
    subject,
    title,
    summary,
    items: subject === 'shu' ? createMockShuItems(input) : createMockWenItems(input),
  }
}

type MockShuTopic = 'quadratic' | 'linear' | 'equation' | 'geometry' | 'generic'

type MockShuScenario = {
  topic: MockShuTopic
  seed: string
  displayName: string
  focus: string
  summary: string
  visualMode: 'function' | 'geometry' | 'none'
}

function extractMockSeed(input: AskStreamRequest | FollowupRequest): string {
  const interactions = getClassroomInteractions(input)
  const primary = 'instruction' in input
    ? [
        input.instruction,
        ...interactions.map((interaction) => interaction.itemTitle),
        ...interactions.map((interaction) => interaction.feedback),
        input.classroomQuestion?.question,
        input.classroomQuestion?.stageTitle,
        input.classroomQuestion?.teacherDirective,
        input.classroomQuestion?.narrative,
      ]
        .filter(Boolean)
        .join('\n')
    : input.question
  const source = 'sourceText' in input && input.sourceText ? input.sourceText : ''
  const context =
    'context' in input
      ? input.context.items.map((item) => itemTextPreview(item)).filter(Boolean).join('\n')
      : ''
  return [primary, source, context].filter(Boolean).join('\n')
}

function analyzeMockShuScenario(seed: string): MockShuScenario {
  const normalized = seed.toLowerCase()

  if (/三角形|几何|圆|边长|角度|夹角|直角|锐角|钝角|全等|相似|辅助线|平行四边形|梯形|面积|周长/.test(normalized)) {
    return {
      topic: 'geometry',
      seed,
      displayName: '几何关系',
      focus: '先看图形关系，再决定辅助线或推理顺序。',
      summary: '围绕图形关系、辅助线和推理链条组织讲解。',
      visualMode: 'geometry',
    }
  }

  if (/方程|解方程|因式分解|根|解集|不等式/.test(normalized)) {
    return {
      topic: 'equation',
      seed,
      displayName: '方程求解',
      focus: '先判断结构，再选择合适的求解步骤与验证方式。',
      summary: '围绕结构识别、求解步骤和代回验证组织讲解。',
      visualMode: 'none',
    }
  }

  if (/二次函数|抛物线|顶点|对称轴|最值|开口/.test(normalized)) {
    return {
      topic: 'quadratic',
      seed,
      displayName: '二次函数',
      focus: '先看函数式与图像对应，再定位顶点、对称轴和最值。',
      summary: '围绕函数关系、图像观察和式图互证组织讲解。',
      visualMode: 'function',
    }
  }

  if (/一次函数|正比例|反比例|斜率|截距|直线|函数/.test(normalized)) {
    return {
      topic: 'linear',
      seed,
      displayName: '函数关系',
      focus: '先看解析式，再理解图像里的变化趋势与关键点。',
      summary: '围绕函数解析式、图像变化和关键点判断组织讲解。',
      visualMode: 'function',
    }
  }

  return {
    topic: 'generic',
    seed,
    displayName: '数学问题',
    focus: '先拆清条件和目标，再决定用代数、图形还是推理推进。',
    summary: '围绕题目理解、核心关系、步骤推进与验证复盘组织讲解。',
    visualMode: 'none',
  }
}

function createMockShuItems(input: AskStreamRequest | FollowupRequest): ContentItem[] {
  const scenario = analyzeMockShuScenario(extractMockSeed(input))
  const seed = scenario.seed

  if (extractTeachingMode(input) === 'classroom') {
    return createMockShuClassroomItems(scenario, input)
  }

  if (isOutlineDraftRequest(input)) {
    const outlineSections =
      scenario.topic === 'geometry'
        ? [
            { id: crypto.randomUUID(), title: '图形关系', summary: '先确认已知边角关系和目标结论，明确图中哪些量最关键。' },
            { id: crypto.randomUUID(), title: '辅助线计划', summary: '判断是否需要作中线、高线、角平分线或构造全等/相似。' },
            { id: crypto.randomUUID(), title: '推理步骤', summary: '按“观察 -> 构造 -> 证明 -> 回扣结论”的顺序推进。' },
            { id: crypto.randomUUID(), title: '验证复盘', summary: '最后检查每一步依据是否完整，并总结同类几何题入口。' },
          ]
        : scenario.topic === 'equation'
          ? [
              { id: crypto.randomUUID(), title: '结构识别', summary: '先判断方程类型和最合适的求解方法。' },
              { id: crypto.randomUUID(), title: '求解步骤', summary: '按移项、变形、分解或公式法逐步推进，不跳步。' },
              { id: crypto.randomUUID(), title: '结果验证', summary: '把结果代回原式，确认没有增根漏根。' },
              { id: crypto.randomUUID(), title: '方法总结', summary: '沉淀这类方程的判断入口和常见易错点。' },
            ]
          : scenario.topic === 'quadratic'
            ? [
                { id: crypto.randomUUID(), title: '题目理解', summary: '先识别已知函数、目标量和最值/顶点/对称轴之间的关系。' },
                { id: crypto.randomUUID(), title: '关键关系', summary: '把二次函数写成顶点式或配方法，明确 a、h、k 各自控制什么。' },
                { id: crypto.randomUUID(), title: '图形计划', summary: '准备函数图板观察顶点、对称轴、零点与开口变化。' },
                { id: crypto.randomUUID(), title: '分步推导', summary: '按“读题 -> 变形 -> 观察 -> 推导 -> 结论”的顺序展开。' },
                { id: crypto.randomUUID(), title: '验证复盘', summary: '最后用代入和图像双重验证，并总结同类题判断方法。' },
              ]
            : [
                { id: crypto.randomUUID(), title: '题目理解', summary: '先抽出条件、目标和最关键的数学关系。' },
                { id: crypto.randomUUID(), title: '核心关系', summary: '明确式子、图像或数量关系之间的对应。' },
                { id: crypto.randomUUID(), title: '步骤安排', summary: '按由浅入深的顺序组织推导或计算。' },
                { id: crypto.randomUUID(), title: '验证复盘', summary: '最后核对结果并总结同类题的通用抓手。' },
              ]

    return [
      {
        id: crypto.randomUUID(),
        kind: 'text',
        role: 'problem_understanding',
        title: '题目理解',
        content: `我先把这道题拆成可确认的大纲，确保当前问题按真实题型组织，不会套固定模板。当前重点：${seed}`,
      },
      {
        id: crypto.randomUUID(),
        kind: 'outline',
        title: '解题大纲草稿',
        status: 'draft',
        summary: '先确认解题框架与图形方案，再展开正式讲解。',
        confirmLabel: '确认大纲后生成正式讲解',
        mermaid:
          `mindmap\n  root((数学讲解大纲))\n    ${outlineSections.map((section) => section.title).join('\n    ')}`,
        sections: outlineSections,
      },
    ]
  }

  const visualItem =
    scenario.visualMode === 'function'
      ? ([
          {
            id: crypto.randomUUID(),
            kind: 'geogebra' as const,
            title: scenario.topic === 'quadratic' ? '函数图形观察' : '函数变化观察',
            caption:
              scenario.topic === 'quadratic'
                ? '可以调节参数并观察顶点、对称轴和零点变化。'
                : '可以观察解析式、斜率和图像位置之间的对应关系。',
            intent:
              scenario.topic === 'quadratic'
                ? '用函数本体、滑动条和关键点帮助理解二次函数图像性质。'
                : '用直线和关键点帮助理解解析式与图像之间的对应关系。',
            script:
              scenario.topic === 'quadratic'
                ? [
                    'a = Slider(0.5, 2, 0.1, 1, 160, false, true, false, false)',
                    'SetValue(a, 1)',
                    'h = Slider(-3, 3, 0.1, 1, 160, false, true, false, false)',
                    'SetValue(h, 2)',
                    'k = Slider(-3, 3, 0.1, 1, 160, false, true, false, false)',
                    'SetValue(k, -1)',
                    'f(x) = a * (x - h)^2 + k',
                    'V = (h, k)',
                    'd: x = h',
                    'Text("观察顶点、对称轴和开口如何随参数变化", (-6, 6))',
                  ].join('\n')
                : [
                    'k = Slider(-3, 3, 0.1, 1, 160, false, true, false, false)',
                    'SetValue(k, 2)',
                    'b = Slider(-3, 3, 0.1, 1, 160, false, true, false, false)',
                    'SetValue(b, 1)',
                    'f(x) = k * x + b',
                    'A = (0, b)',
                    'B = (1, k + b)',
                    'Text("观察斜率和截距怎样影响直线位置", (-6, 6))',
                  ].join('\n'),
            validation: { status: 'pending', attempts: 0 },
          },
        ] satisfies ContentItem[])
      : []

  const items: ContentItem[] = [
    {
      id: crypto.randomUUID(),
      kind: 'outline',
      title: '已确认大纲',
      status: 'confirmed',
      summary: '按确认后的框架生成正式讲解。',
      confirmLabel: '已确认',
      mermaid:
        scenario.topic === 'geometry'
          ? 'mindmap\n  root((几何正式讲解))\n    图形关系\n    辅助线判断\n    推理展开\n    结论验证'
          : scenario.topic === 'equation'
            ? 'mindmap\n  root((方程正式讲解))\n    结构识别\n    求解步骤\n    代回验证\n    方法总结'
            : 'mindmap\n  root((数学正式讲解))\n    题目理解\n    关键关系\n    图形或结构观察\n    分步推导\n    验证总结',
      sections: [
        scenario.topic === 'geometry'
          ? { id: crypto.randomUUID(), title: '图形关系', summary: '先判断已知边角和目标结论之间的关联。' }
          : { id: crypto.randomUUID(), title: '题目理解', summary: `围绕“${scenario.displayName}”明确已知、目标和关键关系。` },
        scenario.topic === 'geometry'
          ? { id: crypto.randomUUID(), title: '辅助线判断', summary: '根据图形结构决定是否需要作辅助线。' }
          : scenario.topic === 'equation'
            ? { id: crypto.randomUUID(), title: '结构识别', summary: '先判断方程结构，再选择合适求解方法。' }
            : { id: crypto.randomUUID(), title: '关键关系', summary: scenario.focus },
        { id: crypto.randomUUID(), title: '分步推导', summary: '把观察、变形、推导和结论按顺序讲清楚。' },
        { id: crypto.randomUUID(), title: '验证总结', summary: '通过代回、图形或逻辑核对完成验证，并总结通法。' },
      ],
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'problem_understanding',
      title: '题目理解',
      content: `这道题的核心是先看清已知条件，再判断最适合的数学关系。当前请求重点：${seed}`,
    },
    ...visualItem,
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'strategy_analysis',
      title: '思路分析',
      content:
        scenario.topic === 'geometry'
          ? '先从图形中抓住稳定关系，再决定辅助线和证明顺序，不要一上来就机械套结论。'
          : scenario.topic === 'equation'
            ? '先判断结构，再选方法，最后代回验证，避免只顾求解不检查。'
            : '先抽出变量关系，再把代数计算和图形理解放到同一条讲解链路中。',
    },
    {
      id: crypto.randomUUID(),
      kind: 'steps',
      title: '分步展开',
      steps: [
        { id: crypto.randomUUID(), title: '第一步', content: '把题目中的已知量和目标量写清楚，避免一开始就直接代公式。' },
        { id: crypto.randomUUID(), title: '第二步', content: '利用关系式完成推导，并同步观察图像或几何关系。' },
        { id: crypto.randomUUID(), title: '第三步', content: '把结果代回原题核对，确认逻辑和数值都成立。' },
      ],
    },
    ...createMockSelectedNoteComponents('shu', input),
    ...(shouldIncludeMindMap(input)
      ? [
          {
            id: crypto.randomUUID(),
            kind: 'mind_map' as const,
            title: '解题结构导图',
            mermaid:
              'flowchart TD\n  A["读题并提取目标"] --> B["配方定位顶点"]\n  B --> C["观察主图"]\n  C --> D["代入验证与总结"]',
          },
        ]
      : []),
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'verification',
      title: '结果验证',
      content: '通过代入原式和观察图形位置关系，可以确认结果前后一致。',
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'summary',
      title: '方法总结',
      content: '这类题要坚持“先理解条件，再建立关系，最后验证结果”的教学节奏。',
    },
  ]

  return items
}

type MockWenScenario = {
  taskType: WenTaskType
  label: string
  summary: string
  outlineSections: Array<{ title: string; summary: string }>
  outlineMermaid: string
  draftIntro: string
  draftSummary: string
  confirmedSummary: string
  taskUnderstanding: string
  sourceTitle: string
  sourceSegments: Array<{ id: string; text: string }>
  sourceCitations: Array<{
    label: string
    segmentId: string
    quote: string
    analysis: string
  }>
  analysisTitle: string
  analysisText: string
  standardAnswerTitle: string
  standardAnswerText: string
  methodSummary: string
  stepTitle?: string
  stepList?: Array<{ title: string; content: string }>
  calloutTitle?: string
  calloutText?: string
  mindMapTitle?: string
  mindMap?: string
  classroomIntro: string
  classroomSourceTitle: string
  classroomSourceSegments: Array<{ id: string; text: string }>
  classroomCitation: {
    label: string
    segmentId: string
    quote: string
    analysis: string
  }
  classroomChoicePrompt: string
  classroomChoiceQuestion: string
  classroomChoiceOptions: Array<{ id: string; label: string; text: string }>
  classroomChoiceCorrect: string
  classroomChoiceFeedback: string
  classroomMainTeaching: string
  classroomSummary: string
}

type MockWenKnowledgeCardVariant =
  | 'default'
  | 'wen_rhetoric_appreciation'
  | 'wen_rhetoric_effect'
  | 'wen_effect_analysis'
  | 'wen_environment_effect'
  | 'wen_keyword_meaning'
  | 'wen_flashback_function'
  | 'wen_opening_function'
  | 'wen_mid_paragraph_function'
  | 'wen_summary_question'
  | 'wen_character_analysis'
  | 'wen_character_emotion_change'
  | 'wen_character_image_change'
  | 'wen_minor_character_function'
  | 'wen_sentence_appreciation'
  | 'wen_sentence_meaning'
  | 'wen_theme_emotion'
  | 'wen_scenery_appreciation'
  | 'wen_title_meaning'
  | 'wen_title_function'
  | 'wen_clue_function'
  | 'wen_contrast_technique_effect'
  | 'wen_writing_technique_appreciation'
  | 'wen_paragraph_structure_function'
  | 'wen_ending_meaning_and_function'

function createMockWenItems(input: AskStreamRequest | FollowupRequest): ContentItem[] {
  const seed = extractMockSeed(input)
  const taskType = resolveMockWenTaskType(input)
  const scenario = buildMockWenScenario(taskType, seed)

  if (extractTeachingMode(input) === 'classroom') {
    return createMockWenClassroomItems(seed, input)
  }

  if (isOutlineDraftRequest(input)) {
    return [
      {
        id: crypto.randomUUID(),
        kind: 'text',
        role: 'task_understanding',
        title: '任务理解',
        content: `${scenario.draftIntro} 当前重点：${seed}`,
      },
      {
        id: crypto.randomUUID(),
        kind: 'outline',
        title: `${scenario.label}讲解大纲草稿`,
        status: 'draft',
        summary: scenario.draftSummary,
        confirmLabel: '确认大纲后生成正式讲解',
        mermaid: scenario.outlineMermaid,
        sections: scenario.outlineSections.map((section) => ({
          id: crypto.randomUUID(),
          title: section.title,
          summary: section.summary,
        })),
      },
    ]
  }

  const items: ContentItem[] = [
    {
      id: crypto.randomUUID(),
      kind: 'outline',
      title: '已确认大纲',
      status: 'confirmed',
      summary: scenario.confirmedSummary,
      confirmLabel: '已确认',
      mermaid: scenario.outlineMermaid,
      sections: scenario.outlineSections.map((section) => ({
        id: crypto.randomUUID(),
        title: section.title,
        summary: section.summary,
      })),
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'task_understanding',
      title: '任务理解',
      content: scenario.taskUnderstanding,
    },
    {
      id: crypto.randomUUID(),
      kind: 'source_reference',
      title: scenario.sourceTitle,
      segments: scenario.sourceSegments,
      citations: scenario.sourceCitations.map((citation) => ({
        id: crypto.randomUUID(),
        ...citation,
      })),
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'analysis_explanation',
      title: scenario.analysisTitle,
      content: scenario.analysisText,
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'standard_answer',
      title: scenario.standardAnswerTitle,
      content: scenario.standardAnswerText,
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'method_summary',
      title: '方法总结',
      content: scenario.methodSummary,
    },
  ]

  if (scenario.stepTitle && scenario.stepList) {
    items.splice(4, 0, {
      id: crypto.randomUUID(),
      kind: 'steps',
      title: scenario.stepTitle,
      steps: scenario.stepList.map((step) => ({
        id: crypto.randomUUID(),
        title: step.title,
        content: step.content,
      })),
    })
  }

  if (scenario.calloutTitle && scenario.calloutText) {
    items.splice(items.length - 2, 0, {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'callout',
      title: scenario.calloutTitle,
      content: scenario.calloutText,
    })
  }

  items.splice(items.length - 2, 0, ...createMockSelectedNoteComponents('wen', input))

  if (scenario.mindMap && (shouldIncludeMindMap(input) || taskType === 'essay_coaching')) {
    items.splice(items.length - 2, 0, {
      id: crypto.randomUUID(),
      kind: 'mind_map',
      title: scenario.mindMapTitle ?? '结构导图',
      mermaid: scenario.mindMap,
    })
  }

  return items
}

function deriveClassroomPhase(input: AskStreamRequest | FollowupRequest): ClassroomPhase {
  const existingSession = getExistingClassroomSession(input)
  const transitionPlan = resolveClassroomTransitionPlan(input)
  if (transitionPlan) {
    return transitionPlan.phase
  }

  const interactions = getClassroomInteractions(input)
  if (interactions.length > 0) {
    if (interactions.some((interaction) => interaction.outcome === 'incorrect')) {
      return 'adjust'
    }
    if (interactions.every((interaction) => interaction.outcome === 'correct')) {
      return 'practice'
    }
    return existingSession?.phase ?? 'diagnose'
  }

  if (!existingSession) {
    return 'diagnose'
  }

  const seed = ('instruction' in input ? input.instruction ?? '' : input.question).toLowerCase()

  if (seed.includes('评估') || seed.includes('检测') || seed.includes('批改')) {
    return 'assess'
  }
  if (seed.includes('练习') || seed.includes('做题') || seed.includes('小测')) {
    return 'practice'
  }
  if (seed.includes('调整') || seed.includes('补讲') || seed.includes('换一种')) {
    return 'adjust'
  }
  if (seed.includes('继续讲') || seed.includes('讲解') || seed.includes('解释')) {
    return 'teach'
  }

  return 'diagnose'
}

function getClassroomPhaseLabel(phase: ClassroomPhase): string {
  switch (phase) {
    case 'teach':
      return '讲解阶段'
    case 'practice':
      return '练习阶段'
    case 'assess':
      return '评估阶段'
    case 'adjust':
      return '调整阶段'
    default:
      return '诊断阶段'
  }
}

function mapClassroomPhaseToStageKind(phase: ClassroomPhase): ClassroomStage['kind'] {
  switch (phase) {
    case 'practice':
      return 'practice'
    case 'assess':
      return 'assess'
    case 'adjust':
      return 'review_choice'
    case 'teach':
      return 'teach'
    default:
      return 'bridge'
  }
}

const CLASSROOM_PHASE_SEQUENCE: ClassroomPhase[] = ['diagnose', 'teach', 'practice', 'assess', 'adjust']

function mapStageKindToPhase(kind: ClassroomStage['kind'] | undefined): ClassroomPhase {
  switch (kind) {
    case 'bridge':
      return 'diagnose'
    case 'teach':
      return 'teach'
    case 'practice':
      return 'practice'
    case 'assess':
      return 'assess'
    case 'summary':
      return 'adjust'
    case 'review_choice':
      return 'adjust'
    default:
      return 'teach'
  }
}

function getPhaseIndex(phase: ClassroomPhase) {
  return CLASSROOM_PHASE_SEQUENCE.indexOf(phase)
}

function getNextPhase(phase: ClassroomPhase) {
  const index = getPhaseIndex(phase)
  return CLASSROOM_PHASE_SEQUENCE[Math.min(index + 1, CLASSROOM_PHASE_SEQUENCE.length - 1)] ?? 'adjust'
}

function getFirstStageByPhase(stages: ClassroomStage[], phase: ClassroomPhase) {
  const targetKind = mapClassroomPhaseToStageKind(phase)
  return stages.find((stage) => stage.kind === targetKind)
}

function isForwardOnlyInstruction(instruction: string) {
  return /进入|开始|继续|推进|下一步/.test(instruction)
}

function getClassroomInteractions(
  input: AskStreamRequest | FollowupRequest,
): ClassroomInteraction[] {
  if ('classroomInteractions' in input && input.classroomInteractions?.length) {
    return input.classroomInteractions
  }
  if ('classroomInteraction' in input && input.classroomInteraction) {
    return [input.classroomInteraction]
  }
  return []
}

function getRepresentativeClassroomInteraction(
  input: AskStreamRequest | FollowupRequest,
): ClassroomInteraction | undefined {
  const interactions = getClassroomInteractions(input)
  if (interactions.length === 0) {
    return undefined
  }
  // 优先返回错误答案作为代表；若全部正确，返回任意一个即可
  return interactions.find((interaction) => interaction.outcome === 'incorrect') ?? interactions[0]
}

function getCurrentSessionStage(session: ClassroomSessionContentItem | undefined) {
  if (!session) {
    return undefined
  }

  return (
    session.stages.find((stage) => stage.id === session.currentStageId) ??
    session.stages[Math.max(session.currentStageIndex - 1, 0)] ??
    session.stages[0]
  )
}

function findNearestStageByKind(
  stages: ClassroomStage[],
  kind: ClassroomStage['kind'],
  preferredOrder?: number,
) {
  const orderedStages = [...stages].sort((left, right) => left.order - right.order)
  const exactMatch = orderedStages.find(
    (stage) => stage.kind === kind && (preferredOrder == null || stage.order === preferredOrder),
  )
  if (exactMatch) {
    return exactMatch
  }

  const kindMatches = orderedStages.filter((stage) => stage.kind === kind)
  if (!kindMatches.length) {
    return undefined
  }

  if (preferredOrder == null) {
    return kindMatches[0]
  }

  return kindMatches.reduce((best, stage) =>
    Math.abs(stage.order - preferredOrder) < Math.abs(best.order - preferredOrder) ? stage : best,
  )
}

function findNextStage(stages: ClassroomStage[], currentOrder: number, offset = 1) {
  return [...stages]
    .sort((left, right) => left.order - right.order)
    .find((stage) => stage.order >= currentOrder + offset)
}

function inferPhaseFromInstruction(instruction: string, fallback: ClassroomPhase): ClassroomPhase {
  const normalized = instruction.toLowerCase()

  if (/评估|检测|批改|收口|总结/.test(normalized)) {
    return 'assess'
  }
  if (/练习|做题|小测|再来一题|独立作答/.test(normalized)) {
    return 'practice'
  }
  if (/补讲|回顾|复习|重讲|重新讲|回到/.test(normalized)) {
    return 'adjust'
  }
  if (/继续讲|讲解|解释|主线/.test(normalized)) {
    return 'teach'
  }

  return fallback
}

function buildClassroomTransitionContext(
  input: AskStreamRequest | FollowupRequest,
  transitionPlan: ClassroomTransitionPlan | null,
) {
  if (!('context' in input)) {
    return ''
  }

  const session = getExistingClassroomSession(input)
  const currentStage = getCurrentSessionStage(session)
  if (!session) {
    return ''
  }

  return [
    '上一轮课堂状态：',
    JSON.stringify(
      {
        phase: session.phase,
        phaseLabel: session.phaseLabel,
        currentStageId: session.currentStageId,
        currentStageTitle: currentStage?.title,
        currentStageKind: currentStage?.kind,
        currentStageOrder: currentStage?.order,
        mastery: session.mastery,
        learnerState: session.learnerState,
        suggestedActions: session.suggestedActions.map((action) => action.label),
      },
      null,
      2,
    ),
    transitionPlan
      ? `建议的阶段推进：\n${JSON.stringify(transitionPlan, null, 2)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n')
}

function resolveClassroomTransitionPlan(
  input: AskStreamRequest | FollowupRequest,
): ClassroomTransitionPlan | null {
  const session = getExistingClassroomSession(input)
  if (!session) {
    return null
  }

  const currentStage = getCurrentSessionStage(session)
  const currentPhase = mapStageKindToPhase(currentStage?.kind ?? session.stages[0]?.kind)
  const interaction = getRepresentativeClassroomInteraction(input)
  if ('classroomQuestion' in input && input.classroomQuestion) {
    return {
      phase: currentPhase,
      targetStageId: currentStage?.id,
      targetStageOrder: currentStage?.order,
      targetStageKind: currentStage?.kind,
      learnerState: session.learnerState,
      teacherDirective: currentStage?.teacherScript ?? session.teacherDirective,
      mastery: session.mastery,
    }
  }

  if (interaction) {
    if (interaction.outcome === 'correct') {
      const nextPhase = getNextPhase(currentPhase)
      const nextStage =
        getFirstStageByPhase(session.stages, nextPhase) ??
        findNextStage(session.stages, currentStage?.order ?? session.currentStageIndex, 1)
      return {
        phase: nextPhase,
        targetStageId: nextStage?.id,
        targetStageOrder: nextStage?.order,
        targetStageKind: nextStage?.kind ?? currentStage?.kind,
        transitionInstruction: currentStage?.onCorrectInstruction,
        learnerState:
          nextPhase === 'adjust'
            ? '学生已经完成评估且表现稳定，可以进入动态调整并解锁进阶内容。'
            : '学生已完成当前节点，可以按固定流程进入下一步。',
        teacherDirective: nextStage?.teacherScript ?? session.teacherDirective,
        mastery: nextPhase === 'adjust' ? 'secure' : session.mastery === 'secure' ? 'secure' : 'developing',
      }
    }

    if (interaction.outcome === 'incorrect') {
      const reviewPhase = currentPhase === 'diagnose' ? 'teach' : currentPhase === 'assess' ? 'adjust' : currentPhase
      const reviewStage =
        getFirstStageByPhase(session.stages, reviewPhase) ??
        findNearestStageByKind(session.stages, 'review_choice', currentStage?.order) ??
        findNearestStageByKind(session.stages, 'teach', currentStage?.order) ??
        currentStage
      return {
        phase: reviewPhase,
        targetStageId: reviewStage?.id,
        targetStageOrder: reviewStage?.order,
        targetStageKind: reviewStage?.kind ?? mapClassroomPhaseToStageKind(reviewPhase),
        transitionInstruction: currentStage?.onIncorrectInstruction,
        learnerState:
          reviewPhase === 'adjust'
            ? '学生评估未达标，需要进入动态调整，回到同知识点做补讲与梯度强化练习。'
            : '学生在当前阶段暴露出薄弱点，需要继续停留在当前应完成的课堂节点内补足理解。',
        teacherDirective: reviewStage?.teacherScript ?? session.teacherDirective,
        mastery: 'emerging',
      }
    }

    return {
      phase: currentPhase,
      targetStageId: currentStage?.id,
      targetStageOrder: currentStage?.order,
      targetStageKind: currentStage?.kind,
      transitionInstruction: currentStage?.onProgressInstruction,
      learnerState: '学生正在当前课堂阶段内继续探索，需要保留上下文并维持当前任务。',
      teacherDirective: currentStage?.teacherScript ?? session.teacherDirective,
      mastery: session.mastery,
    }
  }

  if (!('instruction' in input)) {
    return null
  }

  const phase = inferPhaseFromInstruction(input.instruction ?? '', session.phase)
  const currentPhaseIndex = getPhaseIndex(currentPhase)
  const requestedPhaseIndex = getPhaseIndex(phase)
  const allowForwardJump =
    isForwardOnlyInstruction(input.instruction ?? '') &&
    requestedPhaseIndex >= currentPhaseIndex &&
    requestedPhaseIndex - currentPhaseIndex <= 1
  const targetPhase = allowForwardJump ? phase : currentPhase
  const targetStageKind = mapClassroomPhaseToStageKind(targetPhase)
  const targetStage =
    getFirstStageByPhase(session.stages, targetPhase) ??
    findNearestStageByKind(session.stages, targetStageKind, currentStage?.order) ??
    currentStage

  return {
    phase: targetPhase,
    targetStageId: targetStage?.id,
    targetStageOrder: targetStage?.order,
    targetStageKind: targetStage?.kind ?? targetStageKind,
    learnerState:
      targetPhase === currentPhase
        ? `${session.learnerState} 当前课堂流程启用了硬校验，暂不允许跨节点跳转。`
        : session.learnerState,
    teacherDirective: targetStage?.teacherScript ?? session.teacherDirective,
    mastery: session.mastery,
  }
}

function pickStageForTransition(
  stages: ClassroomStage[],
  transitionPlan: ClassroomTransitionPlan | null,
  fallbackStage: ClassroomStage | undefined,
) {
  if (!transitionPlan) {
    return fallbackStage
  }

  return (
    stages.find((stage) => stage.id === transitionPlan.targetStageId) ??
    stages.find((stage) => stage.order === transitionPlan.targetStageOrder) ??
    (transitionPlan.targetStageKind
      ? findNearestStageByKind(stages, transitionPlan.targetStageKind, transitionPlan.targetStageOrder)
      : undefined) ??
    fallbackStage
  )
}

function createClassroomSuggestedActions(phase: ClassroomPhase, subject: Subject) {
  if (subject === 'shu') {
    switch (phase) {
      case 'teach':
        return [
          { id: 'practice-now', label: '开始练习', instruction: '请基于这一步马上给我一道课堂练习，并提示我先独立作答。' },
          { id: 'explain-slower', label: '继续讲解', instruction: '请把刚才这一步拆得更细，再讲一遍。' },
          { id: 'assess-now', label: '进入评估', instruction: '请根据刚才的讲解，开始评估我对这个知识点的掌握情况。' },
        ]
      case 'practice':
        return [
          { id: 'assess-practice', label: '进入评估', instruction: '请根据这道练习开始评估我的掌握情况，并指出薄弱点。' },
          { id: 'one-more-practice', label: '再练一题', instruction: '请围绕同一知识点再出一道课堂练习，难度略高一点。' },
          { id: 'teach-back', label: '回到讲解', instruction: '请根据这道练习暴露的问题，回到讲解阶段重新解释。' },
        ]
      case 'assess':
        return [
          { id: 'adjust-teach', label: '开始补讲', instruction: '请根据评估结果针对我的薄弱点进行补讲。' },
          { id: 'targeted-practice', label: '开始定向练习', instruction: '请根据评估结果给我一道定向练习，只练最薄弱的点。' },
          { id: 'note-export', label: '整理课堂笔记', instruction: '请把这节课的重点、错因和建议整理成课堂总结。' },
        ]
      case 'adjust':
        return [
          { id: 'practice-after-adjust', label: '开始补讲后练习', instruction: '请基于刚才的补讲给我一道新的课堂练习。' },
          { id: 'assess-again', label: '进入重新评估', instruction: '请基于补讲后的状态重新评估我的掌握情况。' },
          { id: 'continue-teach', label: '继续讲解', instruction: '请沿着当前思路继续推进下一步讲解。' },
        ]
      default:
        return [
          { id: 'start-teach', label: '开始讲解', instruction: '请根据这次诊断结果开始正式讲解。' },
          { id: 'quick-practice', label: '先做诊断小测', instruction: '请先出一道小测，帮我判断当前理解状态。' },
          { id: 'key-point', label: '先抓关键点', instruction: '请先告诉我这节课最关键的一点是什么。' },
        ]
    }
  }

  switch (phase) {
    case 'teach':
      return [
        { id: 'practice-reading', label: '开始练习', instruction: '请基于刚才的讲解给我一道课堂小测，检查我是否真的抓住依据和表达作用。' },
        { id: 'explain-evidence', label: '继续讲依据', instruction: '请继续围绕原文依据展开讲解，把定位思路讲清楚。' },
        { id: 'assess-reading', label: '进入评估', instruction: '请根据刚才的讲解，开始评估我对这道题的掌握情况。' },
      ]
    case 'practice':
      return [
        { id: 'assess-answer', label: '进入评估', instruction: '请根据这道课堂小测开始评估我的掌握情况，并指出薄弱点。' },
        { id: 'one-more-reading', label: '再练一题', instruction: '请围绕同一题型再给我一道课堂小测。' },
        { id: 'teach-again', label: '回到讲解', instruction: '请根据这道小测暴露的问题回到讲解阶段重新解释。' },
      ]
    case 'assess':
      return [
        { id: 'adjust-reading', label: '开始补讲', instruction: '请根据评估结果针对我的薄弱点重新讲解。' },
        { id: 'rewrite-answer', label: '开始重写答案', instruction: '请根据评估结果带我重写一版更规范的答案。' },
        { id: 'summary-reading', label: '整理课堂总结', instruction: '请把这节语文课的依据、方法和错点整理成课堂总结。' },
      ]
    case 'adjust':
      return [
        { id: 'practice-after-adjust', label: '开始补讲后练习', instruction: '请基于刚才的补讲给我一道新的课堂小测。' },
        { id: 'assess-again', label: '进入重新评估', instruction: '请基于补讲后的状态重新评估我的掌握情况。' },
        { id: 'continue-teach', label: '继续讲解', instruction: '请沿着当前思路继续推进下一步讲解。' },
      ]
    default:
      return [
        { id: 'start-teach', label: '开始讲解', instruction: '请根据这次诊断结果开始正式讲解。' },
        { id: 'quick-practice', label: '先做诊断小测', instruction: '请先出一道小测，帮我判断当前理解状态。' },
        { id: 'key-point', label: '先抓关键点', instruction: '请先告诉我这节课最关键的一点是什么。' },
      ]
  }
}

function createMockClassroomSessionItem(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  stages: ClassroomStage[],
): ClassroomSessionContentItem {
  const transitionPlan = resolveClassroomTransitionPlan(input)
  const phase = transitionPlan?.phase ?? deriveClassroomPhase(input)
  const previousSession = getExistingClassroomSession(input)
  const previousStage = previousSession
    ? previousSession.stages.find((stage) => stage.id === previousSession.currentStageId)
    : undefined
  const interaction = getRepresentativeClassroomInteraction(input)
  const currentStage =
    pickStageForTransition(
      stages,
      transitionPlan,
      interaction
        ? interaction.outcome === 'correct'
      ? stages.find((stage) => stage.order > (previousStage?.order ?? previousSession?.currentStageIndex ?? 0)) ?? stages.at(-1)
      : stages.find((stage) => stage.order === (previousStage?.order ?? previousSession?.currentStageIndex)) ??
        stages.find((stage) => stage.kind === mapClassroomPhaseToStageKind(phase))
    : stages.find((stage) => stage.kind === mapClassroomPhaseToStageKind(phase)) ??
      stages[Math.min(Math.max(stages.length - 1, 0), 1)] ??
      stages[0],
    ) ?? stages[0]

  return {
    id: `classroom-session-${crypto.randomUUID()}`,
    kind: 'classroom_session',
    title: `${subjectConfigs[subject].name} · 课堂推进面板`,
    phase,
    phaseLabel: getClassroomPhaseLabel(phase),
    objective:
      subject === 'shu'
        ? '先判断你对当前知识点的理解状态，再用自研图板和题目组件推进讲解、练习和评估。'
        : '先判断你对题意、依据和表达的掌握状态，再推进讲解、小测、评估与调整。',
    learnerState:
      transitionPlan?.learnerState ??
      (phase === 'diagnose'
        ? '目前先用一小步诊断来判断你是概念不稳，还是步骤容易断。'
        : phase === 'teach'
          ? '你已经进入讲解阶段，当前需要把关键关系或答题路径真正讲透。'
          : phase === 'practice'
            ? '你已经进入练习阶段，重点看能不能独立完成当前课堂任务。'
            : phase === 'assess'
              ? '当前进入评估阶段，要定位真正掌握与仍然含混的地方。'
              : '当前进入调整阶段，需要根据刚暴露的问题补讲和定向训练。'),
    teacherDirective:
      transitionPlan?.teacherDirective ??
      (subject === 'shu'
        ? '先盯住当前最关键的关系，不要急着跳步骤；看懂后马上做一题检查。'
        : '先把依据找准，再组织表达；不要先背答案，要先理解答题路线。'),
    mastery:
      transitionPlan?.mastery ??
      (interaction?.outcome === 'correct'
        ? 'developing'
        : interaction?.outcome === 'incorrect'
          ? 'emerging'
          : phase === 'assess'
            ? 'developing'
            : phase === 'adjust'
              ? 'emerging'
              : previousSession?.mastery ?? 'unknown'),
    focusPoints:
      subject === 'shu'
        ? ['先判断核心关系有没有抓住', '再把图板观察和代数步骤连起来', '最后用练习和评估收口']
        : ['先锁定题意和原文依据', '再讲清分析路径与规范表达', '最后用小测与评估确认掌握度'],
    suggestedActions: currentStage?.actions?.length
      ? currentStage.actions
      : createClassroomSuggestedActions(phase, subject),
    progressMode: 'sequential',
    currentStageId: currentStage?.id ?? stages[0]?.id ?? `classroom-stage-${crypto.randomUUID()}`,
    currentStageIndex: currentStage?.order ?? 1,
    stages,
  }
}

function getExistingClassroomSession(input: AskStreamRequest | FollowupRequest) {
  if (!('context' in input)) {
    return undefined
  }

  const session = input.context.items.find(
    (item): item is ClassroomSessionContentItem => item.kind === 'classroom_session',
  )
  if (!session) {
    return undefined
  }

  if (input.context.subject === 'shu' || input.context.subject === 'wen') {
    return normalizeClassroomSessionItem(input.context.subject, input.context.items, session)
  }

  return ensureClassroomSessionItem(session)
}

function createMockShuClassroomItems(
  scenario: MockShuScenario,
  input: AskStreamRequest | FollowupRequest,
): ContentItem[] {
  const seed = scenario.seed
  const introTextId = crypto.randomUUID()
  const companionTextId = crypto.randomUUID()
  const teachTextId = crypto.randomUUID()
  const practiceTextId = crypto.randomUUID()
  const assessTextId = crypto.randomUUID()
  const adjustTextId = crypto.randomUUID()
  const teachingAssist = createMockTeachingAssistItem('shu', scenario.topic === 'linear' ? 'linear_intro' : scenario.topic)
  const visualItem =
    scenario.visualMode === 'geometry'
      ? createMockGeometryLabItem()
      : scenario.visualMode === 'function'
        ? createMockFunctionPlotterItem(scenario.topic === 'quadratic' ? 'quadratic' : 'linear')
        : null
  const sliderItem =
    scenario.visualMode === 'function'
      ? createMockParameterSliderGroupItem(scenario.topic === 'quadratic' ? 'quadratic' : 'linear')
      : null
  const formulaQuestion =
    scenario.topic === 'geometry' ? null : createMockFormulaInputQuestionItem(scenario.topic)
  const choiceQuestion =
    scenario.topic === 'geometry'
      ? createMockSingleChoiceItem(
          'math-classroom-geometry-check',
          '课堂快测',
          '先用一道小测判断你是否抓住了当前图形里最关键的几何关系。',
          '遇到几何证明题时，最稳妥的第一步通常是：',
          [
            { id: 'a', label: 'A', text: '先观察已知条件和目标结论之间的关系' },
            { id: 'b', label: 'B', text: '直接写最终结论' },
            { id: 'c', label: 'C', text: '先设很多未知数' },
            { id: 'd', label: 'D', text: '先背一条结论再套用' },
          ],
          'a',
          '几何题最怕跳步。先看已知和目标怎么连，再决定是否作辅助线。',
        )
      : scenario.topic === 'equation'
        ? createMockSingleChoiceItem(
            'math-classroom-equation-check',
            '课堂快测',
            '先用一道小测判断你是否会先判断结构，再选方法。',
            '处理方程题时，更稳妥的做法是：',
            [
              { id: 'a', label: 'A', text: '先看结构，再选择配方法、因式分解或公式法' },
              { id: 'b', label: 'B', text: '直接把数字代进去试' },
              { id: 'c', label: 'C', text: '先把答案猜出来' },
              { id: 'd', label: 'D', text: '不验证结果' },
            ],
            'a',
            '先判断方程结构，再选方法，最后代回验证，这样最稳。',
          )
        : createMockSingleChoiceItem(
            'math-classroom-function-check',
            '课堂快测',
            '先用一道小测判断你是否抓住了函数图像里最关键的关系。',
            scenario.topic === 'quadratic'
              ? '关于二次函数图像，下列说法正确的是：'
              : '一次函数 y = kx + b 中，k 最直接决定的是：',
            scenario.topic === 'quadratic'
              ? [
                  { id: 'a', label: 'A', text: '顶点横坐标与对称轴位置对应' },
                  { id: 'b', label: 'B', text: '顶点横坐标一定等于 0' },
                  { id: 'c', label: 'C', text: '开口方向由 b 决定' },
                  { id: 'd', label: 'D', text: '最值和图像无关' },
                ]
              : [
                  { id: 'a', label: 'A', text: '直线的倾斜方向和变化快慢' },
                  { id: 'b', label: 'B', text: '抛物线的顶点位置' },
                  { id: 'c', label: 'C', text: '函数的开口方向' },
                  { id: 'd', label: 'D', text: '二次项系数的符号' },
                ],
            'a',
            scenario.topic === 'quadratic'
              ? '看到顶点和对称轴时，要把“顶点横坐标对应对称轴位置”一起记住。'
              : '进入更复杂函数前，要先稳住“斜率决定增减和倾斜方向”的基本感觉。',
          )
  const verificationId = crypto.randomUUID()
  const summaryId = crypto.randomUUID()
  const stages: ClassroomStage[] = [
    {
      id: 'shu-stage-diagnose',
      title: '诊断定位',
      kind: 'bridge',
      order: 1,
      objective:
        scenario.topic === 'geometry'
          ? '先用基础诊断题判断你是否看懂当前图形中的关键边角关系。'
          : scenario.topic === 'equation'
            ? '先用结构诊断题判断你是否能识别题型与求解目标。'
            : `先用基础诊断判断你对“${scenario.displayName}”的已有基础与盲区。`,
      teacherScript:
        scenario.topic === 'geometry'
          ? '我们先做一轮基础诊断，确认你是否已经抓住当前图形里最关键的关系。'
          : scenario.topic === 'equation'
            ? '先别急着算，先做一轮诊断，判断你是否能识别结构与方法入口。'
            : scenario.topic === 'quadratic'
              ? '先做一轮快速诊断，判断你对函数式、图像、顶点和对称轴的关系是否已经建立。'
              : '先做一轮快速诊断，判断你对解析式与图像变化的基础理解。',
      itemIds: [introTextId, choiceQuestion.id, teachingAssist.id, visualItem?.id].filter(Boolean) as string[],
      checkpoint:
        scenario.visualMode === 'geometry'
          ? '诊断要先确认你能否看出图形中真正相关的量。'
          : scenario.visualMode === 'function'
            ? '诊断要先确认你能否建立图像和式子的基本对应。'
            : '诊断要先确认你能否判断结构和基本求解方向。',
      onCorrectInstruction: '学生已经完成诊断并具备进入正式讲解的基础。请进入讲解阶段。',
      onIncorrectInstruction: '学生在诊断阶段暴露出基础盲区。请进入讲解阶段，并优先补足诊断中暴露的薄弱点。',
    },
    {
      id: 'shu-stage-teach',
      title: '系统讲解',
      kind: 'teach',
      order: 2,
      objective: `围绕“${scenario.displayName}”系统讲清核心考点、关键关系与易错点。`,
      teacherScript: `现在进入“${scenario.displayName}”正式讲解，我会把核心关系、关键步骤和常见误区完整讲清楚。`,
      itemIds: [teachTextId, visualItem?.id, sliderItem?.id, teachingAssist.id, companionTextId].filter(Boolean) as string[],
      checkpoint:
        scenario.visualMode === 'none'
          ? '讲解阶段要保证你能说清为什么这样做，而不是只记步骤。'
          : '讲解阶段要保证你能把图、式、步骤和结论真正对应起来。',
      actions: [
        {
          id: 'teach-to-practice',
          label: '开始练习',
          instruction: `请基于“${scenario.displayName}”当前讲解内容进入专项练习阶段。`,
        },
        {
          id: 'teach-slower',
          label: '继续讲解',
          instruction: `请把“${scenario.displayName}”当前讲解拆得更细，重点补充易错点。`,
        },
      ],
      onCorrectInstruction: '学生已经完成讲解理解确认。请进入专项练习阶段。',
      onIncorrectInstruction: '学生在讲解理解确认中仍有盲区。请保持讲解主线并补充拆解说明，然后再进入练习。',
    },
    {
      id: 'shu-stage-practice',
      title: '专项练习',
      kind: 'practice',
      order: 3,
      objective: `推送与“${scenario.displayName}”精准匹配的专项练习，检查即时理解程度。`,
      teacherScript: `现在进入“${scenario.displayName}”专项练习，我会用同知识点题目检查你是否真正理解。`,
      itemIds: [practiceTextId, formulaQuestion?.id, visualItem?.id, sliderItem?.id, teachingAssist.id].filter(Boolean) as string[],
      checkpoint: '练习阶段要观察你的作答结果、是否独立完成以及错误暴露点。',
      onCorrectInstruction: '学生已完成专项练习且表现稳定。请进入评估阶段综合判断掌握度。',
      onIncorrectInstruction: '学生在专项练习中暴露出薄弱点。请进入评估阶段，结合错误类型生成掌握判断。',
    },
    {
      id: 'shu-stage-assess',
      title: '综合评估',
      kind: 'assess',
      order: 4,
      objective: `根据练习结果、作答表现与错误类型综合评估你对“${scenario.displayName}”的掌握程度。`,
      teacherScript: `现在进入综合评估，我会根据你的作答结果、错误表现和完成状态判断掌握程度。`,
      itemIds: [
        assessTextId,
        verificationId,
        teachingAssist.id,
      ].filter(Boolean) as string[],
      checkpoint: '评估阶段必须给出是否掌握、薄弱点位置以及下一步进入进阶还是补强的明确判断。',
      onCorrectInstruction: '评估结果显示学生已基本掌握。请进入调整阶段，并推送更高难度进阶内容。',
      onIncorrectInstruction: '评估结果显示学生尚未掌握。请进入调整阶段，回到同知识点做深度拆解与梯度强化。',
    },
    {
      id: 'shu-stage-adjust',
      title: '动态调整',
      kind: 'review_choice',
      order: 5,
      objective: `根据评估结果动态调整“${scenario.displayName}”后续路径：掌握则进阶，未掌握则补讲并强化练习。`,
      teacherScript: `现在进入动态调整：如果你已经掌握，我会推送更高难度内容；如果还不稳定，我会回到同知识点做补讲和强化练习。`,
      itemIds: [adjustTextId, summaryId, teachingAssist.id, visualItem?.id, sliderItem?.id].filter(Boolean) as string[],
      checkpoint: '调整阶段必须明确给出下一轮是“进阶推进”还是“补讲 + 强化练习”。',
      actions: [
        {
          id: 'adjust-advance',
          label: '进入进阶学习',
          instruction: `如果评估显示我已掌握“${scenario.displayName}”，请推送更高难度的进阶学习内容。`,
        },
        {
          id: 'adjust-remediate',
          label: '开始补讲强化',
          instruction: `如果评估显示我尚未掌握“${scenario.displayName}”，请重新拆解讲解并补充梯度强化练习。`,
        },
      ],
    },
  ]

  return [
    createMockClassroomSessionItem('shu', input, stages),
    {
      id: introTextId,
      kind: 'text',
      role: 'problem_understanding',
      title: '课堂诊断',
      content: `这节课会围绕“${seed}”先判断你当前卡在哪一步，再按“${scenario.displayName}”真正需要的路径推进。`,
    },
    {
      id: teachTextId,
      kind: 'text',
      role: 'analysis_explanation',
      title: '系统讲解',
      content:
        scenario.topic === 'quadratic'
          ? '讲解阶段会系统拆解顶点、对称轴、最值与表达式之间的对应关系，并补充二次函数最易混淆的式图联动误区。'
          : scenario.topic === 'geometry'
            ? '讲解阶段会系统拆解图形关系、辅助线入口和证明链路，重点补齐最容易断裂的推理环节。'
            : '讲解阶段会系统拆解结构识别、求解步骤和验证逻辑，保证你知道每一步为什么这样做。',
    },
    teachingAssist,
    ...(visualItem ? [visualItem] : []),
    ...(sliderItem ? [sliderItem] : []),
    ...(formulaQuestion ? [formulaQuestion] : []),
    choiceQuestion,
    {
      id: practiceTextId,
      kind: 'text',
      role: 'strategy_analysis',
      title: '专项练习说明',
      content: `专项练习只围绕“${scenario.displayName}”当前讲解知识点设置，用来检测你对核心考点与易错点的即时理解。`,
    },
    {
      id: companionTextId,
      kind: 'text',
      role: 'strategy_analysis',
      title: scenario.topic === 'quadratic' ? '式图联动提示' : '图像辅助说明',
      content:
        scenario.topic === 'quadratic'
          ? '同一块黑板里同时看原函数、导函数和参数滑块：拖动 a 看开口与导函数斜率变化，拖动 h、k 看顶点平移与表达式如何同步改变。'
          : '把图像、滑块和解析式放在一起看：调 k 看斜率，调 b 看截距，这样更容易把“式”和“图”真正连起来。',
    },
    {
      id: assessTextId,
      kind: 'text',
      role: 'verification',
      title: '综合评估依据',
      content: '评估阶段会综合参考你的作答结果、完成表现、错误类型与理解完整度，判断你是否真正掌握当前知识点。',
    },
    {
      id: verificationId,
      kind: 'text',
      role: 'verification',
      title: '课堂评估提醒',
      content: '课堂会严格按照诊断、讲解、练习、评估、调整的固定顺序推进，不会跳过任何一个必经节点。',
    },
    {
      id: adjustTextId,
      kind: 'text',
      role: 'method_summary',
      title: '动态调整策略',
      content: `如果评估显示你已掌握“${scenario.displayName}”，课堂会推送进阶内容；如果仍未达标，则会回到同知识点做深度补讲与梯度强化练习。`,
    },
    {
      id: summaryId,
      kind: 'text',
      role: 'summary',
      title: '本轮课堂总结',
      content: `本轮课堂围绕“${scenario.displayName}”严格执行诊断、讲解、练习、评估、调整的固定闭环，确保每一步都有清晰目标与下一步策略。`,
    },
  ]
}

function createMockWenClassroomItems(
  seed: string,
  input: AskStreamRequest | FollowupRequest,
): ContentItem[] {
  const taskType = resolveMockWenTaskType(input)
  const scenario = buildMockWenScenario(taskType, seed)
  const wenKnowledgeCardVariant = resolveMockWenKnowledgeCardVariant(seed, taskType)
  const taskTextId = crypto.randomUUID()
  const sourceReferenceId = crypto.randomUUID()
  const citationId = crypto.randomUUID()
  const teachingAssist = createMockTeachingAssistItem('wen', wenKnowledgeCardVariant)
  const choiceQuestion = createMockSingleChoiceItem(
    'wen-classroom-check',
    '课堂快测',
    scenario.classroomChoicePrompt,
    scenario.classroomChoiceQuestion,
    scenario.classroomChoiceOptions,
    scenario.classroomChoiceCorrect,
    scenario.classroomChoiceFeedback,
  )
  const analysisId = crypto.randomUUID()
  const summaryId = crypto.randomUUID()
  const teachId = crypto.randomUUID()
  const practiceId = crypto.randomUUID()
  const assessId = crypto.randomUUID()
  const adjustId = crypto.randomUUID()
  const stages: ClassroomStage[] = [
    {
      id: 'wen-stage-diagnose',
      title: '诊断定位',
      kind: 'bridge',
      order: 1,
      objective: `先通过基础诊断判断你对${scenario.label}的题意、依据与表达基础掌握情况。`,
      teacherScript: `我们先做一轮基础诊断，定位你在${scenario.label}里的理解盲区与已有基础。`,
      itemIds: [taskTextId, sourceReferenceId, choiceQuestion.id],
      onCorrectInstruction: '学生已完成基础诊断，可以进入系统讲解阶段。',
      onIncorrectInstruction: '学生在基础诊断中暴露出盲区，请进入系统讲解并优先补足前置理解。',
    },
    {
      id: 'wen-stage-teach',
      title: '系统讲解',
      kind: 'teach',
      order: 2,
      objective: `围绕${scenario.label}系统讲清核心抓手、分析路径与易错表达。`,
      teacherScript: `现在进入${scenario.label}系统讲解，我会把题意判断、原文依据和表达逻辑完整串起来。`,
      itemIds: [teachId, sourceReferenceId, teachingAssist.id],
      actions: [
        { id: 'teach-to-practice', label: '开始练习', instruction: '请基于当前讲解进入专项练习阶段。' },
        { id: 'teach-slower', label: '继续讲解', instruction: '请把当前讲解拆得更细，并补充易错表达。' },
      ],
      onCorrectInstruction: '学生已完成讲解理解确认，请进入专项练习阶段。',
      onIncorrectInstruction: '学生对讲解仍有疑惑，请继续讲解并补充拆解说明，再进入练习。',
    },
    {
      id: 'wen-stage-practice',
      title: '专项练习',
      kind: 'practice',
      order: 3,
      objective: `推送与${scenario.label}精准匹配的专项练习，检验你的即时理解程度。`,
      teacherScript: '现在进入专项练习，我会用同知识点的小测检查你是否真的掌握当前抓手。',
      itemIds: [practiceId, choiceQuestion.id],
      onCorrectInstruction: '学生已完成专项练习，请进入综合评估阶段。',
      onIncorrectInstruction: '学生在专项练习中暴露问题，请进入综合评估阶段判断掌握度和薄弱点。',
    },
    {
      id: 'wen-stage-assess',
      title: '综合评估',
      kind: 'assess',
      order: 4,
      objective: `结合你的作答表现、错误类型与表达质量评估你对${scenario.label}的掌握程度。`,
      teacherScript: '现在进入综合评估，我会判断你是否已经真正掌握当前题型与方法。',
      itemIds: [assessId, analysisId],
      onCorrectInstruction: '评估结果显示学生已掌握，请进入动态调整并推送进阶内容。',
      onIncorrectInstruction: '评估结果显示学生尚未掌握，请进入动态调整并启动补讲与强化训练。',
    },
    {
      id: 'wen-stage-adjust',
      title: '动态调整',
      kind: 'review_choice',
      order: 5,
      objective: `根据评估结果决定进入更高难度任务，或回到同知识点做补讲与梯度强化练习。`,
      teacherScript: '现在进入动态调整：掌握则进阶，未掌握则补讲并继续强化。',
      itemIds: [adjustId, summaryId, teachingAssist.id],
      actions: [
        { id: 'adjust-advance', label: '进入进阶学习', instruction: '如果我已掌握当前知识点，请推送更高难度的进阶任务。' },
        { id: 'adjust-remediate', label: '开始补讲强化', instruction: '如果我尚未掌握当前知识点，请重新拆解讲解并补充梯度强化练习。' },
      ],
    },
  ]

  return [
    createMockClassroomSessionItem('wen', input, stages),
    {
      id: taskTextId,
      kind: 'text',
      role: 'task_understanding',
      title: '课堂诊断',
      content: scenario.classroomIntro,
    },
    {
      id: sourceReferenceId,
      kind: 'source_reference',
      title: scenario.classroomSourceTitle,
      segments: scenario.classroomSourceSegments,
      citations: [
        {
          id: citationId,
          ...scenario.classroomCitation,
        },
      ],
    },
    teachingAssist,
    choiceQuestion,
    {
      id: teachId,
      kind: 'text',
      role: 'analysis_explanation',
      title: '系统讲解',
      content: scenario.classroomMainTeaching,
    },
    {
      id: practiceId,
      kind: 'text',
      role: 'strategy_analysis',
      title: '专项练习说明',
      content: `专项练习只围绕${scenario.label}当前讲解知识点设置，用于检查你对依据、思路与表达的即时理解。`,
    },
    {
      id: analysisId,
      kind: 'text',
      role: 'verification',
      title: '综合评估依据',
      content: `评估阶段会综合参考你的作答结果、错误类型、表达完整度与课堂交互表现，判断你对${scenario.label}的掌握程度。`,
    },
    {
      id: assessId,
      kind: 'text',
      role: 'verification',
      title: '课堂评估提醒',
      content: '课堂会严格按照诊断、讲解、练习、评估、调整的固定顺序推进，不会跳过任何一个必经节点。',
    },
    {
      id: adjustId,
      kind: 'text',
      role: 'method_summary',
      title: '动态调整策略',
      content: `如果评估显示你已掌握${scenario.label}，课堂会推送更高难度内容；如果仍未达标，则会回到同知识点补讲并给出梯度强化练习。`,
    },
    {
      id: summaryId,
      kind: 'text',
      role: 'method_summary',
      title: '本轮课堂总结',
      content: `${scenario.classroomSummary} 这节课堂会严格遵循诊断、讲解、练习、评估、调整的固定顺序推进。`,
    },
  ]
}

function resolveMockWenTaskType(input: AskStreamRequest | FollowupRequest): WenTaskType {
  if ('taskType' in input && isWenTaskType(input.taskType)) {
    return input.taskType
  }

  return inferWenTaskTypeFromSeed(extractMockSeed(input))
}

function isWenTaskType(value: unknown): value is WenTaskType {
  return (
    value === 'modern_reading' ||
    value === 'classical_chinese' ||
    value === 'essay_coaching' ||
    value === 'language_training'
  )
}

function inferWenTaskTypeFromSeed(seed: string): WenTaskType {
  const text = seed.toLowerCase()

  if (/作文|审题|立意|提纲|草稿|作文开头|作文结尾|写作开头|写作结尾/.test(text)) {
    return 'essay_coaching'
  }

  if (/古诗|诗歌|文言|古文|翻译|诗词|主旨情感/.test(text)) {
    return 'classical_chinese'
  }

  if (/病句|仿写|扩写|压缩|概括|语言运用|表达|改写|修辞/.test(text)) {
    return 'language_training'
  }

  return 'modern_reading'
}

function getMockWenTaskLabel(taskType: WenTaskType) {
  switch (taskType) {
    case 'classical_chinese':
      return '古诗文'
    case 'essay_coaching':
      return '作文辅导'
    case 'language_training':
      return '语言运用'
    case 'modern_reading':
    default:
      return '现代文阅读'
  }
}

function resolveMockWenKnowledgeCardVariant(
  seed: string,
  taskType: WenTaskType,
): MockWenKnowledgeCardVariant {
  if (taskType === 'essay_coaching') {
    return 'default'
  }

  const text = seed.toLowerCase()

  if (/中间段作用题|中间段作用|文中段落作用|中段作用|中间段在文中的作用/.test(text)) {
    return 'wen_mid_paragraph_function'
  }

  if (/修辞作用题|修辞效果题|修辞表达效果|修辞的作用/.test(text)) {
    return 'wen_rhetoric_effect'
  }

  if (/环境描写作用题|环境描写作用|景物描写作用|环境描写的作用/.test(text)) {
    return 'wen_environment_effect'
  }

  if (/词语含义题|词语理解题|关键词含义|加点词含义|词语的含义/.test(text)) {
    return 'wen_keyword_meaning'
  }

  if (/插叙作用题|插叙的作用|插叙作用|插叙有什么作用/.test(text)) {
    return 'wen_flashback_function'
  }

  if (/人物情感变化题|情感变化题|人物情感变化|情感变化过程|人物心理变化/.test(text)) {
    return 'wen_character_emotion_change'
  }

  if (/人物形象变化题|人物变化题|人物形象变化|人物前后变化|人物成长变化/.test(text)) {
    return 'wen_character_image_change'
  }

  if (/次要人物作用题|次要人物作用|次要人物形象作用|配角作用|次要人物的作用/.test(text)) {
    return 'wen_minor_character_function'
  }

  if (/开头作用题|开头作用|开头段作用|首段作用|首段在文中的作用/.test(text)) {
    return 'wen_opening_function'
  }

  if (/句子赏析题|赏析句子|句子赏析|赏析这句话|句子表达效果/.test(text)) {
    return 'wen_sentence_appreciation'
  }

  if (/标题作用题|标题作用|题目作用|标题的作用|题目的作用/.test(text)) {
    return 'wen_title_function'
  }

  if (/对比手法作用题|对比手法|对比作用|对比写法|对比的作用/.test(text)) {
    return 'wen_contrast_technique_effect'
  }

  if (/写景句|景物描写|景物赏析|景物句|环境描写|景物作用/.test(text)) {
    return 'wen_scenery_appreciation'
  }

  if (/标题含义|题目含义|标题妙处|题目妙处/.test(text)) {
    return 'wen_title_meaning'
  }

  if (/线索|线索作用|文章线索|叙事线索|情感线索/.test(text)) {
    return 'wen_clue_function'
  }

  if (/写作手法|表现手法|艺术手法|手法赏析|写法赏析/.test(text)) {
    return 'wen_writing_technique_appreciation'
  }

  if (/段落结构作用|中间段作用|开头段作用|尾段作用|段落在结构上的作用|段落位置作用/.test(text)) {
    return 'wen_paragraph_structure_function'
  }

  if (/结尾含义与作用|结尾含义|结尾作用|结尾妙处|结尾段|尾段含义|结尾部分/.test(text)) {
    return 'wen_ending_meaning_and_function'
  }

  if (/人物形象|人物特点|人物性格|人物品质|人物分析|形象分析/.test(text)) {
    return 'wen_character_analysis'
  }

  if (/句子含义|句段含义|含义题|理解句子|理解含义|这句话的含义/.test(text)) {
    return 'wen_sentence_meaning'
  }

  if (/主旨|中心思想|情感|思想感情|主旨情感|情感主旨/.test(text)) {
    return 'wen_theme_emotion'
  }

  if (/比喻|拟人|排比|夸张|对偶|反问|设问|修辞|赏析|手法/.test(text)) {
    return 'wen_rhetoric_appreciation'
  }

  if (/概括|概述|归纳|压缩|主旨|段意|层意|要点/.test(text)) {
    return 'wen_summary_question'
  }

  if (/作用|表达效果|好处|妙处|意义|结构作用|句段作用/.test(text)) {
    return 'wen_effect_analysis'
  }

  return 'default'
}

function buildMockWenScenario(taskType: WenTaskType, seed: string): MockWenScenario {
  switch (taskType) {
    case 'classical_chinese':
      return {
        taskType,
        label: '古诗文',
        summary: '围绕字词句讲解、翻译、主旨情感与答题模板组织古诗文教学。',
        outlineSections: [
          { title: '题型与文本判断', summary: '先判断是古诗词还是文言文，再明确题干问法与答题口径。' },
          { title: '字词句突破', summary: '优先处理关键词、虚实词和关键句式，建立逐句理解抓手。' },
          { title: '翻译与白话释义', summary: '把重点句译清楚，避免只会背字面意思。' },
          { title: '手法与情感主旨', summary: '说明意象、手法、情感和主旨如何对应。' },
          { title: '答题模板', summary: '沉淀成可直接套用的考试表达模板。' },
        ],
        outlineMermaid:
          'mindmap\n  root((古诗文讲解))\n    文本判断\n    字词句突破\n    翻译释义\n    情感主旨\n    答题模板',
        draftIntro: '我先给你一版古诗文讲解骨架，确认逐句顺序和答题模板后再展开。',
        draftSummary: '先确认字词、翻译和主旨分析顺序，再生成完整讲解。',
        confirmedSummary: '按确认后的古诗文讲解框架生成正式内容。',
        taskUnderstanding: `当前任务围绕“${seed}”先突破字词句理解，再落到翻译、情感主旨和答题模板。`,
        sourceTitle: '原文抓手',
        sourceSegments: [
          { id: 'seg-1', text: '先圈出关键实词、虚词或炼字炼句。' },
          { id: 'seg-2', text: '再对应句意、画面或语境，确认不能只停留在字面。' },
          { id: 'seg-3', text: '最后回到题干，判断是翻译题、情感题还是手法题。' },
        ],
        sourceCitations: [
          {
            label: '字词抓手',
            segmentId: 'seg-1',
            quote: '关键实词、虚词或炼字炼句',
            analysis: '这一步决定后续翻译和分析是否站得住。 ',
          },
          {
            label: '题干落点',
            segmentId: 'seg-3',
            quote: '判断题型',
            analysis: '先识别题型，答题模板才不会跑偏。',
          },
        ],
        analysisTitle: '逐句讲解',
        analysisText: '先解释关键字词和句式，再翻成自然白话，最后补上手法、情感和主旨之间的对应关系。',
        standardAnswerTitle: '翻译与答题模板',
        standardAnswerText:
          '作答时可以写成：诗句先通过关键词和画面营造出特定意境，再借景抒情或托物言志，最终表达作者的情感态度与主旨追求。',
        methodSummary: '古诗文题先破字词句，再做翻译和主旨分析，最后整理成固定答题模板。',
        stepTitle: '讲解顺序',
        stepList: [
          { title: '关键词突破', content: '优先解释决定句意的实词、虚词、炼字和特殊句式。' },
          { title: '逐句翻译', content: '把重点句先翻成自然白话，再对照语境检查是否通顺。' },
          { title: '主旨归纳', content: '结合题干把手法、意象、情感和主旨收束成可作答表述。' },
        ],
        mindMapTitle: '古诗文理解导图',
        mindMap:
          'flowchart TD\n  A["题型判断"] --> B["字词句突破"]\n  B --> C["白话翻译"]\n  C --> D["手法/情感/主旨"]\n  D --> E["答题模板"]',
        classroomIntro: `这节课先围绕“${seed}”判断你是卡在字词句、翻译，还是卡在情感主旨和答题模板。`,
        classroomSourceTitle: '课堂抓手',
        classroomSourceSegments: [
          { id: 'classroom-seg-1', text: '先找决定句意的关键词和特殊句式。' },
          { id: 'classroom-seg-2', text: '再看这些词句怎样支撑情感和主旨判断。' },
        ],
        classroomCitation: {
          label: '课堂抓手',
          segmentId: 'classroom-seg-1',
          quote: '关键词和特殊句式',
          analysis: '这一步是古诗文课堂里最先要讲透的前置抓手。',
        },
        classroomChoicePrompt: '先用一道小测判断你会不会按古诗文课堂的顺序思考。',
        classroomChoiceQuestion: '学习古诗文时，最稳妥的课堂顺序是：',
        classroomChoiceOptions: [
          { id: 'a', label: 'A', text: '直接背主旨结论，不看词句' },
          { id: 'b', label: 'B', text: '先破字词句，再做翻译，最后归纳情感主旨和答题模板' },
          { id: 'c', label: 'C', text: '先写情感，再回头翻译' },
          { id: 'd', label: 'D', text: '只翻译，不分析手法和主旨' },
        ],
        classroomChoiceCorrect: 'b',
        classroomChoiceFeedback: '古诗文课堂最稳妥的顺序是先破字词句，再做翻译和主旨归纳。',
        classroomMainTeaching: '这一步先把关键词和句式讲透，再带你把翻译、情感和答题模板真正串起来。',
        classroomSummary: '古诗文课堂不能直接背结论，必须先解释词句，再翻译，再归纳情感主旨和答题模板。',
      }
    case 'essay_coaching':
      return {
        taskType,
        label: '作文辅导',
        summary: '围绕审题、立意、提纲、段落建议和表达优化组织写作辅导。',
        outlineSections: [
          { title: '审题与限制条件', summary: '先识别题眼、材料重点和不能偏离的限制条件。' },
          { title: '立意方向', summary: '给出 2-3 个稳妥立意，并判断哪个最适合当前素材。' },
          { title: '提纲结构', summary: '先搭建开头、主体、结尾的清晰骨架。' },
          { title: '段落推进', summary: '说明每一段写什么、怎样转折和怎样扣题。' },
          { title: '表达优化', summary: '补语言亮点和修改建议，避免直接代写整篇。' },
        ],
        outlineMermaid:
          'mindmap\n  root((作文辅导))\n    审题限制\n    立意方向\n    提纲结构\n    段落推进\n    表达优化',
        draftIntro: '我先给你一版作文辅导大纲，确认立意和提纲结构后再继续展开。',
        draftSummary: '先确认审题、立意和提纲骨架，再生成段落建议与表达优化。',
        confirmedSummary: '按确认后的作文辅导框架生成正式内容。',
        taskUnderstanding: `当前任务围绕“${seed}”先完成审题和立意，再把提纲、段落推进和表达优化真正落下去。`,
        sourceTitle: '题目限制与材料抓手',
        sourceSegments: [
          { id: 'seg-1', text: '先找题眼、材料关键词和写作对象。' },
          { id: 'seg-2', text: '再判断情感基调、文体要求和限制条件。' },
          { id: 'seg-3', text: '最后确认最适合展开的素材角度和结构路径。' },
        ],
        sourceCitations: [
          {
            label: '审题核心',
            segmentId: 'seg-1',
            quote: '题眼、材料关键词和写作对象',
            analysis: '这些决定立意和选材不能偏题。',
          },
          {
            label: '结构落点',
            segmentId: 'seg-3',
            quote: '素材角度和结构路径',
            analysis: '提纲必须围绕可展开的素材路径组织。',
          },
        ],
        analysisTitle: '审题与立意',
        analysisText: '先把题目真正问什么、限制在哪里讲清楚，再给出稳妥立意和更容易写开的素材方向。',
        standardAnswerTitle: '段落建议与表达优化',
        standardAnswerText:
          '可以先用一个具体场景切入题眼，中段围绕两到三个关键事件递进展开，结尾再回扣主题并抬高立意。语言上优先把抽象观点落到可感细节，不直接整篇代写。',
        methodSummary: '作文辅导先审题，再定立意，再搭提纲，最后做段落推进和表达优化，避免一上来就写整篇。',
        stepTitle: '写作推进',
        stepList: [
          { title: '先定题眼', content: '把材料中最不能偏离的关键词和限制条件先圈出来。' },
          { title: '再搭提纲', content: '按开头切入、主体推进、结尾回扣的顺序搭出清晰骨架。' },
          { title: '最后润色', content: '只优化关键段和表达亮点，不直接替你整篇代写。' },
        ],
        calloutTitle: '辅导边界',
        calloutText: '当前输出以教学辅导为主，优先给结构、段落建议和表达优化，而不是整篇代写。',
        mindMapTitle: '作文思路导图',
        mindMap:
          'flowchart TD\n  A["审题限制"] --> B["立意方向"]\n  B --> C["提纲结构"]\n  C --> D["段落推进"]\n  D --> E["表达优化"]',
        classroomIntro: `这节课先围绕“${seed}”判断你现在卡在审题、立意，还是卡在提纲和段落推进。`,
        classroomSourceTitle: '课堂抓手',
        classroomSourceSegments: [
          { id: 'classroom-seg-1', text: '先找题眼、材料限制和最适合的写作对象。' },
          { id: 'classroom-seg-2', text: '再看哪些素材能够支撑立意并形成段落推进。' },
        ],
        classroomCitation: {
          label: '课堂抓手',
          segmentId: 'classroom-seg-1',
          quote: '题眼、材料限制和写作对象',
          analysis: '这一步决定整篇作文会不会一开始就偏题。',
        },
        classroomChoicePrompt: '先用一道小测判断你会不会按作文课堂的顺序推进。',
        classroomChoiceQuestion: '作文课堂里，最稳妥的第一步是：',
        classroomChoiceOptions: [
          { id: 'a', label: 'A', text: '直接写开头，写着再想立意' },
          { id: 'b', label: 'B', text: '先审题和找限制条件，再定立意和提纲' },
          { id: 'c', label: 'C', text: '先抄素材，再凑成文章' },
          { id: 'd', label: 'D', text: '先写结尾，再补主体' },
        ],
        classroomChoiceCorrect: 'b',
        classroomChoiceFeedback: '作文课堂最稳妥的入口是先审题，再定立意和提纲。',
        classroomMainTeaching: '这一步先带你把题眼和限制条件讲透，再把立意、提纲和段落推进真正连起来。',
        classroomSummary: '作文课堂先审题，再定立意和提纲，最后做段落推进与表达优化，不能直接上手整篇写。',
      }
    case 'language_training':
      return {
        taskType,
        label: '语言运用',
        summary: '围绕规则说明、参考答案、表达优化和易错提醒组织语言运用训练。',
        outlineSections: [
          { title: '题型判断', summary: '先判断是病句、仿写、扩写、压缩还是主观表达训练。' },
          { title: '规则说明', summary: '讲清作答规则、评分口径和不能踩的边界。' },
          { title: '参考表达', summary: '先给基础版答案，再升级到更规范的高分表达。' },
          { title: '易错提醒', summary: '指出高频失分点和常见表达毛病。' },
          { title: '迁移练习', summary: '提炼同类题可复用的方法。' },
        ],
        outlineMermaid:
          'mindmap\n  root((语言运用))\n    题型判断\n    规则说明\n    基础表达\n    高分表达\n    易错提醒',
        draftIntro: '我先给你一版语言运用训练骨架，确认题型和表达方向后再展开。',
        draftSummary: '先确认规则说明和表达路径，再生成完整答案与易错提醒。',
        confirmedSummary: '按确认后的语言运用框架生成正式内容。',
        taskUnderstanding: `当前任务围绕“${seed}”先判断题型和规则，再把答案整理成基础版与高分版表达。`,
        sourceTitle: '规则与题目抓手',
        sourceSegments: [
          { id: 'seg-1', text: '先识别题型和作答要求，例如字数、修辞或句式限制。' },
          { id: 'seg-2', text: '再判断答案需要满足哪些结构和表达规范。' },
          { id: 'seg-3', text: '最后归纳最容易出错的表达位置。' },
        ],
        sourceCitations: [
          {
            label: '规则边界',
            segmentId: 'seg-1',
            quote: '字数、修辞或句式限制',
            analysis: '先卡清规则，答案才不会形式正确但要求不达标。',
          },
          {
            label: '表达规范',
            segmentId: 'seg-2',
            quote: '结构和表达规范',
            analysis: '这一步决定答案能不能真正用于考试书写。',
          },
        ],
        analysisTitle: '规则说明',
        analysisText: '先把题目规则、表达目标和评分口径讲清楚，再判断答案要保留哪些信息、怎样组织最稳妥。',
        standardAnswerTitle: '参考答案',
        standardAnswerText:
          '可以先写一版基础版答案，确保信息完整、语法正确，再升级成更凝练、更有层次的高分表达，让内容既符合题目要求又适合直接书写。',
        methodSummary: '语言运用题先识别规则，再出基础版答案，最后优化成高分表达，并同步记住易错点。',
        stepTitle: '表达升级路径',
        stepList: [
          { title: '先对齐规则', content: '把字数、句式、修辞和信息点要求先对齐。' },
          { title: '再写基础版', content: '先保证表达正确、完整，再考虑亮点。' },
          { title: '最后升格', content: '把普通表达改得更凝练、更书面、更有层次。' },
        ],
        mindMapTitle: '语言运用训练图',
        mindMap:
          'flowchart TD\n  A["题型判断"] --> B["规则说明"]\n  B --> C["基础版答案"]\n  C --> D["高分版表达"]\n  D --> E["易错提醒"]',
        classroomIntro: `这节课先围绕“${seed}”判断你是没看懂规则，还是会想不会写、表达不够规范。`,
        classroomSourceTitle: '课堂抓手',
        classroomSourceSegments: [
          { id: 'classroom-seg-1', text: '先找清题型、规则和限制条件。' },
          { id: 'classroom-seg-2', text: '再看答案应保留哪些信息并怎样升级表达。' },
        ],
        classroomCitation: {
          label: '课堂抓手',
          segmentId: 'classroom-seg-1',
          quote: '题型、规则和限制条件',
          analysis: '语言运用题最容易丢分的地方就是没先把规则看清。',
        },
        classroomChoicePrompt: '先用一道小测判断你会不会按语言运用课堂的顺序思考。',
        classroomChoiceQuestion: '面对语言运用题时，最稳妥的顺序是：',
        classroomChoiceOptions: [
          { id: 'a', label: 'A', text: '先追求文采，再回头看规则' },
          { id: 'b', label: 'B', text: '先识别规则和限制，再出基础版答案，最后升级表达' },
          { id: 'c', label: 'C', text: '看到题目就随手写一句' },
          { id: 'd', label: 'D', text: '只背模板，不看题型差异' },
        ],
        classroomChoiceCorrect: 'b',
        classroomChoiceFeedback: '语言运用课堂最稳妥的顺序是先看规则，再写基础版，最后升级表达。',
        classroomMainTeaching: '这一步先把题目规则和信息点讲透，再带你做基础版答案到高分版表达的升级。',
        classroomSummary: '语言运用课堂先对齐规则，再出基础答案，最后做表达升格，这样答案才稳。',
      }
    case 'modern_reading':
    default:
      return {
        taskType,
        label: '现代文阅读',
        summary: '围绕题意理解、原文依据、分析过程、规范答案和方法迁移组织阅读讲解。',
        outlineSections: [
          { title: '题意拆解', summary: '先判断题干在问什么，是作用题、赏析题还是概括题。' },
          { title: '原文依据', summary: '圈出关键句、关键词和真正支撑答案的文本位置。' },
          { title: '分析过程', summary: '把写法、内容、效果和情感主旨连成解释链。' },
          { title: '规范答案', summary: '按得分点组织成考试可直接书写的表述。' },
          { title: '方法迁移', summary: '总结同类阅读题的稳妥作答路径。' },
        ],
        outlineMermaid:
          'mindmap\n  root((现代文阅读))\n    题意拆解\n    原文依据\n    分析过程\n    规范答案\n    方法迁移',
        draftIntro: '我先给你一版现代文阅读讲解骨架，确认答题顺序和依据定位后再展开。',
        draftSummary: '先确认题意、依据和得分点顺序，再生成完整讲解。',
        confirmedSummary: '按确认后的现代文阅读框架生成正式内容。',
        taskUnderstanding: `当前任务围绕“${seed}”先定位题干和原文依据，再把分析整理成规范答案。`,
        sourceTitle: '原文依据',
        sourceSegments: [
          { id: 'seg-1', text: '原文第一层先交代场景与对象。' },
          { id: 'seg-2', text: '原文第二层通过关键词或意象推动情感表达。' },
          { id: 'seg-3', text: '原文第三层回到题目要求，形成答题落点。' },
        ],
        sourceCitations: [
          {
            label: '依据一',
            segmentId: 'seg-2',
            quote: '关键词或意象',
            analysis: '这里是情感与表达效果的主要抓手。',
          },
          {
            label: '依据二',
            segmentId: 'seg-3',
            quote: '形成答题落点',
            analysis: '说明答案不能只停留在理解，还要落到规范表达。',
          },
        ],
        analysisTitle: '分析过程',
        analysisText: '先说明原文写了什么，再解释这样写的作用，最后对应题干要求组织语言。',
        standardAnswerTitle: '规范答案',
        standardAnswerText:
          '这句话通过具体意象营造出细腻、安静的氛围，同时把人物情感写得更可感。作答时应同时写出手法、效果和情感。',
        methodSummary: '阅读题要形成“题意 -> 依据 -> 分析 -> 规范表达”的固定节奏。',
        stepTitle: '答题链路',
        stepList: [
          { title: '先审题', content: '先判断题干到底要你回答内容、作用还是情感态度。' },
          { title: '再找依据', content: '圈出真正支撑答案的关键词、句子和段落位置。' },
          { title: '最后表达', content: '按得分点组织成完整、规范、可直接书写的答案。' },
        ],
        mindMapTitle: '阅读理解导图',
        mindMap:
          'flowchart TD\n  A["题意理解"] --> B["定位依据"]\n  B --> C["分析表达效果"]\n  C --> D["组织规范答案"]\n  D --> E["方法迁移"]',
        classroomIntro: `这节课先围绕“${seed}”判断你现在是题意不清、依据找不准，还是表达组织不到位。`,
        classroomSourceTitle: '原文依据',
        classroomSourceSegments: [
          { id: 'classroom-seg-1', text: '先定位题干对应的关键句。' },
          { id: 'classroom-seg-2', text: '再抓关键词语、意象或句式。' },
        ],
        classroomCitation: {
          label: '课堂抓手',
          segmentId: 'classroom-seg-2',
          quote: '关键词语、意象或句式',
          analysis: '这部分是后续分析表达作用时最容易失分也最该盯住的点。',
        },
        classroomChoicePrompt: '先用一道小测判断你会不会按现代文课堂的正确顺序思考。',
        classroomChoiceQuestion: '分析阅读题表达效果时，最稳妥的课堂步骤是：',
        classroomChoiceOptions: [
          { id: 'a', label: 'A', text: '直接背答案模板' },
          { id: 'b', label: 'B', text: '先找依据，再分析作用，最后组织规范表达' },
          { id: 'c', label: 'C', text: '先写感受，再回头找依据' },
          { id: 'd', label: 'D', text: '只抄原文，不做分析' },
        ],
        classroomChoiceCorrect: 'b',
        classroomChoiceFeedback: '现代文课堂里最重要的是先抓依据，再分析作用，最后组织规范表达。',
        classroomMainTeaching: '这一步先把原文依据讲透，再带你把“写法 - 作用 - 情感/主旨”连成完整链条。',
        classroomSummary: '现代文课堂里先看题意，再找依据，再分析表达，最后组织答案，不能跳步骤。',
      }
  }
}

async function generateSseEvents(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): Promise<StreamEvent[]> {
  try {
    const response = await generateStructuredResponse(subject, input)
    return streamEventsFromResponse(response)
  } catch (error) {
    return [
      {
        event: 'response.failed',
        data: {
          message: error instanceof Error ? error.message : '生成失败。',
        },
      },
    ]
  }
}

function normalizeModelPayload(payload: Record<string, unknown> | null): ModelPayload | null {
  if (!payload || typeof payload !== 'object') {
    return null
  }

  const title = pickFirstString(payload.title, payload.heading, payload.name) || '结构化讲解'
  const summary = pickFirstString(payload.summary, payload.description, payload.overview)
  const items = extractPayloadItems(payload)

  if (!items.length) {
    return null
  }

  return {
    title,
    summary,
    items,
  }
}

function extractPayloadItems(payload: Record<string, unknown>): unknown[] {
  const directItems = toObjectArray(payload.items)
  if (directItems.length) {
    return directItems
  }

  const contentItems = toObjectArray(payload.content)
  if (contentItems.length) {
    return contentItems.map((item) => normalizeExternalContentItem(item))
  }

  const blocks = toObjectArray(payload.blocks)
  if (blocks.length) {
    return blocks.map((item) => normalizeExternalContentItem(item))
  }

  return []
}

function normalizeExternalContentItem(item: Record<string, unknown>): Record<string, unknown> {
  const type = typeof item.type === 'string' ? item.type : undefined
  if (!type) {
    return item
  }

  if (type === 'classroom_session' || type === 'classroom') {
    return {
      ...item,
      kind: 'classroom_session',
    }
  }

  if (type === 'geogebra' || type === 'geogebra_script') {
    return {
      ...item,
      kind: 'geogebra',
      title: pickFirstString(item.title, item.name) || 'GeoGebra 图形',
      caption: pickFirstString(item.caption, item.description),
      script: extractGeoGebraScriptValue(item),
      intent: pickFirstString(item.intent, item.goal, item.description),
    }
  }

  if (type === 'mermaid' || type === 'mermaid_diagram') {
    return {
      ...item,
      kind: 'mind_map',
      title: pickFirstString(item.title, item.name) || '结构导图',
      mermaid: pickFirstString(item.mermaid, item.diagram, item.content) || '',
    }
  }

  if (type === 'text') {
    return {
      ...item,
      kind: 'text',
      role: typeof item.role === 'string' ? item.role : 'callout',
      content: pickFirstString(item.content, item.text, item.summary) || '',
      title: pickFirstString(item.title, item.name),
    }
  }

  if (type === 'single_choice_question') {
    return {
      ...item,
      kind: 'single_choice_question',
      title: pickFirstString(item.title, item.name) || '随堂自测',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractSingleChoiceQuestionDefinition(item),
    }
  }

  if (type === 'formula_input_question') {
    return {
      ...item,
      kind: 'formula_input_question',
      title: pickFirstString(item.title, item.name) || '公式作答',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractFormulaInputQuestionDefinition(item),
    }
  }

  if (type === 'multiple_choice_question') {
    return {
      ...item,
      kind: 'multiple_choice_question',
      title: pickFirstString(item.title, item.name) || '多选辨析',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractMultipleChoiceQuestionDefinition(item),
    }
  }

  if (type === 'numeric_input_question') {
    return {
      ...item,
      kind: 'numeric_input_question',
      title: pickFirstString(item.title, item.name) || '数字填空',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractNumericInputQuestionDefinition(item),
    }
  }

  if (type === 'drag_order_question') {
    return {
      ...item,
      kind: 'drag_order_question',
      title: pickFirstString(item.title, item.name) || '步骤排序',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractDragOrderQuestionDefinition(item),
    }
  }

  if (type === 'equation_building_question') {
    return {
      ...item,
      kind: 'equation_building_question',
      title: pickFirstString(item.title, item.name) || '方程拼装',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractEquationBuildingQuestionDefinition(item),
    }
  }

  if (type === 'fraction_building_question') {
    return {
      ...item,
      kind: 'fraction_building_question',
      title: pickFirstString(item.title, item.name) || '分数拼装',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractFractionBuildingQuestionDefinition(item),
    }
  }

  if (type === 'number_line_question') {
    return {
      ...item,
      kind: 'number_line_question',
      title: pickFirstString(item.title, item.name) || '数轴作答',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractNumberLineQuestionDefinition(item),
    }
  }

  if (type === 'graph_plotting_question') {
    return {
      ...item,
      kind: 'graph_plotting_question',
      title: pickFirstString(item.title, item.name) || '图像作答',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractGraphPlottingQuestionDefinition(item),
    }
  }

  if (type === 'geometry_construction_question') {
    return {
      ...item,
      kind: 'geometry_construction_question',
      title: pickFirstString(item.title, item.name) || '几何作图',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractGeometryConstructionQuestionDefinition(item),
    }
  }

  if (type === 'free_response_question') {
    return {
      ...item,
      kind: 'free_response_question',
      title: pickFirstString(item.title, item.name) || '简答追问',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractFreeResponseQuestionDefinition(item),
    }
  }

  if (type === 'stepwise_solution_question') {
    return {
      ...item,
      kind: 'stepwise_solution_question',
      title: pickFirstString(item.title, item.name) || '分步作答',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      definition: extractStepwiseSolutionQuestionDefinition(item),
    }
  }

  if (type === 'function_plotter') {
    return {
      ...item,
      kind: 'function_plotter',
      title: pickFirstString(item.title, item.name) || '函数图板',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      config: extractFunctionPlotterConfig(item),
    }
  }

  if (type === 'parameter_slider_group') {
    return {
      ...item,
      kind: 'parameter_slider_group',
      title: pickFirstString(item.title, item.name) || '参数滑块',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      config: extractParameterSliderGroupConfig(item),
    }
  }

  if (type === 'geometry_lab') {
    const variant = inferGeometryLabVariant(item)
    return {
      ...item,
      kind: 'geometry_lab',
      title: pickFirstString(item.title, item.name) || '几何实验',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      variant,
      config: extractGeometryLabConfig(item, variant),
    }
  }

  if (type === 'teaching_assist') {
    return {
      ...item,
      kind: 'teaching_assist',
      title: pickFirstString(item.title, item.name) || '教学提示',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      knowledgeCard: extractTeachingKnowledgeCard(item),
      stepsPanel: extractTeachingStepsPanel(item),
    }
  }

  return {
    ...item,
    kind: typeof item.kind === 'string' ? item.kind : type,
  }
}

function isOutlineDraftRequest(input: AskStreamRequest | FollowupRequest) {
  if ('instruction' in input) {
    return input.mode === 'outline_regenerate'
  }

  return input.options?.outlineMode !== 'direct'
}

const SSE_HEARTBEAT_INTERVAL_MS = 10_000

function streamSse(loadEvents: () => Promise<StreamEvent[]>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream({
    async start(controller) {
      // 立即建立流并在生成期间发送心跳注释，避免网关 60s 无数据超时（504）
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`))
        } catch {
          // 流已关闭时忽略心跳写入失败
        }
      }, SSE_HEARTBEAT_INTERVAL_MS)

      try {
        const events = await loadEvents()
        for (const event of events) {
          controller.enqueue(
            encoder.encode(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`),
          )
          await new Promise((resolve) =>
            setTimeout(resolve, event.event === 'item.delta' ? 20 : 80),
          )
        }
        controller.close()
      } catch (error) {
        controller.error(error)
      } finally {
        clearInterval(heartbeat)
      }
    },
  })
}

function ensureContentItem(item: unknown): ContentItem {
  const candidate = (item ?? {}) as Record<string, unknown>
  const kind =
    typeof candidate.kind === 'string'
      ? candidate.kind
      : typeof candidate.type === 'string'
        ? candidate.type
        : 'text'

  if (kind === 'geogebra' || kind === 'geogebra_script') {
    return ensureGeoGebraItem({
      id: typeof candidate.id === 'string' ? candidate.id : '',
      kind: 'geogebra',
      title: pickFirstString(candidate.title, candidate.name) || 'GeoGebra 图形',
      script: extractGeoGebraScriptValue(candidate),
      caption: pickFirstString(candidate.caption, candidate.description),
      intent: pickFirstString(candidate.intent, candidate.goal, candidate.description),
      validation: isGeoGebraValidation(candidate.validation) ? candidate.validation : undefined,
    })
  }

  const contentItem = candidate as ContentItem

  if (contentItem.kind === 'steps') {
    return {
      ...contentItem,
      id: contentItem.id || crypto.randomUUID(),
      steps: contentItem.steps.map((step) => ({ ...step, id: step.id || crypto.randomUUID() })),
    }
  }

  if (contentItem.kind === 'interactive') {
    return {
      ...contentItem,
      id: contentItem.id || crypto.randomUUID(),
      script: {
        ...contentItem.script,
        steps: contentItem.script.steps.map((step) => ({
          ...step,
          id: step.id || crypto.randomUUID(),
        })),
      },
    }
  }

  if (contentItem.kind === 'single_choice_question') {
    return ensureSingleChoiceQuestionItem(contentItem)
  }

  if (contentItem.kind === 'formula_input_question') {
    return ensureFormulaInputQuestionItem(contentItem)
  }

  if (contentItem.kind === 'multiple_choice_question') {
    return ensureMultipleChoiceQuestionItem(contentItem)
  }

  if (contentItem.kind === 'numeric_input_question') {
    return ensureNumericInputQuestionItem(contentItem)
  }

  if (contentItem.kind === 'drag_order_question') {
    return ensureDragOrderQuestionItem(contentItem)
  }

  if (contentItem.kind === 'equation_building_question') {
    return ensureEquationBuildingQuestionItem(contentItem)
  }

  if (contentItem.kind === 'fraction_building_question') {
    return ensureFractionBuildingQuestionItem(contentItem)
  }

  if (contentItem.kind === 'number_line_question') {
    return ensureNumberLineQuestionItem(contentItem)
  }

  if (contentItem.kind === 'graph_plotting_question') {
    return ensureGraphPlottingQuestionItem(contentItem)
  }

  if (contentItem.kind === 'geometry_construction_question') {
    return ensureGeometryConstructionQuestionItem(contentItem)
  }

  if (contentItem.kind === 'free_response_question') {
    return ensureFreeResponseQuestionItem(contentItem)
  }

  if (contentItem.kind === 'stepwise_solution_question') {
    return ensureStepwiseSolutionQuestionItem(contentItem)
  }

  if (contentItem.kind === 'function_plotter') {
    return ensureFunctionPlotterItem(contentItem)
  }

  if (contentItem.kind === 'parameter_slider_group') {
    return ensureParameterSliderGroupItem(contentItem)
  }

  if (contentItem.kind === 'geometry_lab') {
    return ensureGeometryLabItem(contentItem)
  }

  if (contentItem.kind === 'teaching_assist') {
    return ensureTeachingAssistItem(contentItem)
  }

  if (contentItem.kind === 'classroom_session') {
    return ensureClassroomSessionItem(contentItem)
  }

  if (contentItem.kind === 'source_reference') {
    return {
      ...contentItem,
      id: contentItem.id || crypto.randomUUID(),
      segments: contentItem.segments.map((segment) => ({
        ...segment,
        id: segment.id || crypto.randomUUID(),
      })),
      citations: contentItem.citations?.map((citation) => ({
        ...citation,
        id: citation.id || crypto.randomUUID(),
      })),
    }
  }

  if (contentItem.kind === 'outline') {
    return {
      ...contentItem,
      id: contentItem.id || crypto.randomUUID(),
      status: contentItem.status ?? 'draft',
      sections: contentItem.sections.map((section) => ({
        ...section,
        id: section.id || crypto.randomUUID(),
      })),
    }
  }

  return {
    ...contentItem,
    id: contentItem.id || crypto.randomUUID(),
  }
}

function ensureGeoGebraItem(item: GeoGebraContentItem): GeoGebraContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    script: sanitizeGeoGebraScript(item.script),
    validation: item.validation ?? {
      status: 'pending',
      attempts: 0,
    },
  }
}

function extractGeoGebraScriptValue(source: Record<string, unknown>): string {
  return (
    pickFirstString(source.script) ||
    toStringArray(source.script).join('\n') ||
    pickFirstString(source.content) ||
    toStringArray(source.content).join('\n') ||
    toStringArray(source.commands).join('\n')
  )
}

function ensureSingleChoiceQuestionItem(
  item: SingleChoiceQuestionContentItem,
): SingleChoiceQuestionContentItem {
  const definition = extractSingleChoiceQuestionDefinition(item as unknown as Record<string, unknown>)

  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '随堂自测',
    definition,
  }
}

function extractSingleChoiceQuestionDefinition(
  source: Record<string, unknown>,
): SingleChoiceQuestionContentItem['definition'] {
  const definitionSource =
    source.definition && typeof source.definition === 'object'
      ? (source.definition as Record<string, unknown>)
      : source

  const options = extractChoiceOptions(definitionSource.options)
  const fallbackCorrectOptionId = options[0]?.id ?? 'a'

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `single-choice-${crypto.randomUUID()}`,
    type: 'single_choice_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.title) || '请完成这道单选题。',
    question:
      pickFirstString(definitionSource.question, definitionSource.stem, source.prompt, source.title) ||
      '请选择最符合题意的一项。',
    options:
      options.length > 0
        ? options
        : [
            { id: 'a', label: 'A', text: '选项 A' },
            { id: 'b', label: 'B', text: '选项 B' },
            { id: 'c', label: 'C', text: '选项 C' },
            { id: 'd', label: 'D', text: '选项 D' },
          ],
    correctOptionId:
      pickFirstString(definitionSource.correctOptionId, source.correctOptionId) || fallbackCorrectOptionId,
    lockedOptionIds: toStringArray(definitionSource.lockedOptionIds),
    highlightedOptionIds: toStringArray(definitionSource.highlightedOptionIds),
    shuffleOptions: typeof definitionSource.shuffleOptions === 'boolean' ? definitionSource.shuffleOptions : false,
    displayMode: definitionSource.displayMode === 'grid' ? 'grid' : 'list',
    feedback: pickFirstString(definitionSource.feedback, source.feedback),
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function extractChoiceOptions(value: unknown): SingleChoiceQuestionContentItem['definition']['options'] {
  return toObjectArray(value).map((option, index) => ({
    id: pickFirstString(option.id) || String.fromCharCode(97 + index),
    label: pickFirstString(option.label) || String.fromCharCode(65 + index),
    text: pickFirstString(option.text, option.content, option.label) || `选项 ${String.fromCharCode(65 + index)}`,
    hint: pickFirstString(option.hint, option.explanation),
  }))
}

function ensureFormulaInputQuestionItem(
  item: FormulaInputQuestionContentItem,
): FormulaInputQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '公式作答',
    definition: extractFormulaInputQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractFormulaInputQuestionDefinition(
  source: Record<string, unknown>,
): FormulaInputQuestionContentItem['definition'] {
  const definitionSource =
    source.definition && typeof source.definition === 'object'
      ? (source.definition as Record<string, unknown>)
      : source

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `formula-input-${crypto.randomUUID()}`,
    type: 'formula_input_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请完成这道公式作答题。',
    expectedExpression:
      pickFirstString(definitionSource.expectedExpression, source.expectedExpression) || 'x^2-4*x+4',
    equivalenceRules: toStringArray(definitionSource.equivalenceRules),
    showStructureHint:
      typeof definitionSource.showStructureHint === 'boolean'
        ? definitionSource.showStructureHint
        : true,
    allowSymbolPalette:
      typeof definitionSource.allowSymbolPalette === 'boolean'
        ? definitionSource.allowSymbolPalette
        : true,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureMultipleChoiceQuestionItem(
  item: MultipleChoiceQuestionContentItem,
): MultipleChoiceQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '多选辨析',
    definition: extractMultipleChoiceQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractMultipleChoiceQuestionDefinition(
  source: Record<string, unknown>,
): MultipleChoiceQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const options = extractChoiceOptions(definitionSource.options)
  const fallbackCorrectOptionIds = options.slice(0, 2).map((option) => option.id)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `multiple-choice-${crypto.randomUUID()}`,
    type: 'multiple_choice_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请完成这道多选题。',
    question:
      pickFirstString(definitionSource.question, definitionSource.stem, source.prompt, source.title) ||
      '请选择所有符合题意的选项。',
    options:
      options.length > 0
        ? options
        : [
            { id: 'a', label: 'A', text: '选项 A' },
            { id: 'b', label: 'B', text: '选项 B' },
            { id: 'c', label: 'C', text: '选项 C' },
            { id: 'd', label: 'D', text: '选项 D' },
          ],
    correctOptionIds:
      toStringArray(definitionSource.correctOptionIds).length > 0
        ? toStringArray(definitionSource.correctOptionIds)
        : fallbackCorrectOptionIds,
    maxSelections:
      typeof definitionSource.maxSelections === 'number' ? definitionSource.maxSelections : undefined,
    lockedOptionIds: toStringArray(definitionSource.lockedOptionIds),
    highlightedOptionIds: toStringArray(definitionSource.highlightedOptionIds),
    shuffleOptions: typeof definitionSource.shuffleOptions === 'boolean' ? definitionSource.shuffleOptions : false,
    feedback: pickFirstString(definitionSource.feedback, source.feedback),
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureNumericInputQuestionItem(
  item: NumericInputQuestionContentItem,
): NumericInputQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '数字填空',
    definition: extractNumericInputQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractNumericInputQuestionDefinition(
  source: Record<string, unknown>,
): NumericInputQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const blanks = toStringArray(definitionSource.blanks)
  const correctAnswers = extractStringOrNumberArray(definitionSource.correctAnswers)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `numeric-input-${crypto.randomUUID()}`,
    type: 'numeric_input_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请完成这道数字填空题。',
    blanks: blanks.length > 0 ? blanks : ['第 1 空'],
    correctAnswers: correctAnswers.length > 0 ? correctAnswers : ['0'],
    tolerance:
      typeof definitionSource.tolerance === 'number' ? definitionSource.tolerance : undefined,
    acceptEquivalent:
      typeof definitionSource.acceptEquivalent === 'boolean'
        ? definitionSource.acceptEquivalent
        : true,
    feedbackMode: definitionSource.feedbackMode === 'deferred' ? 'deferred' : 'immediate',
    showUnits:
      typeof definitionSource.showUnits === 'boolean' ? definitionSource.showUnits : false,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureDragOrderQuestionItem(
  item: DragOrderQuestionContentItem,
): DragOrderQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '步骤排序',
    definition: extractDragOrderQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractDragOrderQuestionDefinition(
  source: Record<string, unknown>,
): DragOrderQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const items = toStringArray(definitionSource.items)
  const correctOrder = toStringArray(definitionSource.correctOrder)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `drag-order-${crypto.randomUUID()}`,
    type: 'drag_order_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请把下面的步骤按正确顺序排列。',
    items: items.length > 0 ? items : ['步骤一', '步骤二', '步骤三'],
    correctOrder: correctOrder.length > 0 ? correctOrder : items.length > 0 ? items : ['步骤一', '步骤二', '步骤三'],
    verticalList:
      typeof definitionSource.verticalList === 'boolean' ? definitionSource.verticalList : true,
    showNumbers:
      typeof definitionSource.showNumbers === 'boolean' ? definitionSource.showNumbers : true,
    lockedItems: toStringArray(definitionSource.lockedItems),
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureEquationBuildingQuestionItem(
  item: EquationBuildingQuestionContentItem,
): EquationBuildingQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '方程拼装',
    definition: extractEquationBuildingQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractEquationBuildingQuestionDefinition(
  source: Record<string, unknown>,
): EquationBuildingQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const availableTokens = toStringArray(definitionSource.availableTokens)
  const targetSlots = toStringArray(definitionSource.targetSlots)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `equation-building-${crypto.randomUUID()}`,
    type: 'equation_building_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请拼出满足条件的方程。',
    template: pickFirstString(definitionSource.template) || '__ + __ = __',
    availableTokens:
      availableTokens.length > 0 ? availableTokens : ['x', '+', '2', '=', '5'],
    targetSlots: targetSlots.length > 0 ? targetSlots : ['left-1', 'left-2', 'right-1'],
    correctConstruction:
      pickFirstString(definitionSource.correctConstruction, source.correctConstruction) || 'x+2=5',
    randomizeOrder:
      typeof definitionSource.randomizeOrder === 'boolean'
        ? definitionSource.randomizeOrder
        : false,
    showHints: typeof definitionSource.showHints === 'boolean' ? definitionSource.showHints : true,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureFractionBuildingQuestionItem(
  item: FractionBuildingQuestionContentItem,
): FractionBuildingQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '分数拼装',
    definition: extractFractionBuildingQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractFractionBuildingQuestionDefinition(
  source: Record<string, unknown>,
): FractionBuildingQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const numerators = toStringArray(definitionSource.numerators)
  const denominators = toStringArray(definitionSource.denominators)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `fraction-building-${crypto.randomUUID()}`,
    type: 'fraction_building_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请拼出目标分数。',
    targetValue: pickFirstString(definitionSource.targetValue, source.targetValue) || '3/4',
    numerators: numerators.length > 0 ? numerators : ['1', '2', '3', '4'],
    denominators: denominators.length > 0 ? denominators : ['2', '4', '6', '8'],
    acceptEquivalent:
      typeof definitionSource.acceptEquivalent === 'boolean'
        ? definitionSource.acceptEquivalent
        : true,
    simplifyRequired:
      typeof definitionSource.simplifyRequired === 'boolean'
        ? definitionSource.simplifyRequired
        : false,
    showVisual:
      typeof definitionSource.showVisual === 'boolean' ? definitionSource.showVisual : true,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureNumberLineQuestionItem(
  item: NumberLineQuestionContentItem,
): NumberLineQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '数轴作答',
    definition: extractNumberLineQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractNumberLineQuestionDefinition(
  source: Record<string, unknown>,
): NumberLineQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const configSource =
    definitionSource.numberLineConfig && typeof definitionSource.numberLineConfig === 'object'
      ? (definitionSource.numberLineConfig as Record<string, unknown>)
      : {}

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `number-line-${crypto.randomUUID()}`,
    type: 'number_line_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请在数轴上表示答案。',
    numberLineConfig: {
      range: extractNumericRange(configSource.range, [-5, 5]),
      tickStep: typeof configSource.tickStep === 'number' ? configSource.tickStep : 1,
      showTickLabels:
        typeof configSource.showTickLabels === 'boolean' ? configSource.showTickLabels : true,
      showArrows: typeof configSource.showArrows === 'boolean' ? configSource.showArrows : true,
      showZero: typeof configSource.showZero === 'boolean' ? configSource.showZero : true,
      snapToInteger:
        typeof configSource.snapToInteger === 'boolean' ? configSource.snapToInteger : true,
      showIntervals:
        typeof configSource.showIntervals === 'boolean' ? configSource.showIntervals : true,
      showDirectionHint:
        typeof configSource.showDirectionHint === 'boolean' ? configSource.showDirectionHint : true,
    },
    expectedAnswer: extractUnknownObjectArray(
      definitionSource.expectedAnswer,
    ) as unknown as NumberLineQuestionContentItem['definition']['expectedAnswer'],
    referencePoints: extractUnknownObjectArray(
      definitionSource.referencePoints,
    ) as unknown as NumberLineQuestionContentItem['definition']['referencePoints'],
    tolerance:
      typeof definitionSource.tolerance === 'number' ? definitionSource.tolerance : 0.25,
    showAnswerAfter:
      typeof definitionSource.showAnswerAfter === 'number' ? definitionSource.showAnswerAfter : undefined,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureGraphPlottingQuestionItem(
  item: GraphPlottingQuestionContentItem,
): GraphPlottingQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '图像作答',
    definition: extractGraphPlottingQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractGraphPlottingQuestionDefinition(
  source: Record<string, unknown>,
): GraphPlottingQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)
  const graphConfigSource =
    definitionSource.graphConfig && typeof definitionSource.graphConfig === 'object'
      ? (definitionSource.graphConfig as Record<string, unknown>)
      : {}
  const snapRulesSource =
    definitionSource.snapRules && typeof definitionSource.snapRules === 'object'
      ? (definitionSource.snapRules as Record<string, unknown>)
      : {}

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `graph-plotting-${crypto.randomUUID()}`,
    type: 'graph_plotting_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请按要求完成图像作答。',
    taskDescription:
      pickFirstString(definitionSource.taskDescription, source.taskDescription) || '请在坐标系中完成作图。',
    graphConfig: {
      showGrid: typeof graphConfigSource.showGrid === 'boolean' ? graphConfigSource.showGrid : true,
      showCoordinates:
        typeof graphConfigSource.showCoordinates === 'boolean'
          ? graphConfigSource.showCoordinates
          : true,
      showMeasurements:
        typeof graphConfigSource.showMeasurements === 'boolean'
          ? graphConfigSource.showMeasurements
          : false,
      snapToGrid:
        typeof graphConfigSource.snapToGrid === 'boolean' ? graphConfigSource.snapToGrid : true,
      snapToAngle:
        typeof graphConfigSource.snapToAngle === 'boolean' ? graphConfigSource.snapToAngle : false,
      allowConstruction:
        typeof graphConfigSource.allowConstruction === 'boolean'
          ? graphConfigSource.allowConstruction
          : false,
      allowDrag:
        typeof graphConfigSource.allowDrag === 'boolean' ? graphConfigSource.allowDrag : true,
      theme:
        graphConfigSource.theme === 'classic' || graphConfigSource.theme === 'contrast'
          ? graphConfigSource.theme
          : 'soft',
      width: typeof graphConfigSource.width === 'number' ? graphConfigSource.width : 520,
      height: typeof graphConfigSource.height === 'number' ? graphConfigSource.height : 320,
    },
    expectedShapes: extractUnknownObjectArray(
      definitionSource.expectedShapes,
    ) as unknown as GraphPlottingQuestionContentItem['definition']['expectedShapes'],
    allowFreehand:
      typeof definitionSource.allowFreehand === 'boolean' ? definitionSource.allowFreehand : false,
    snapRules: {
      snapToGrid:
        typeof snapRulesSource.snapToGrid === 'boolean' ? snapRulesSource.snapToGrid : true,
      gridStep: typeof snapRulesSource.gridStep === 'number' ? snapRulesSource.gridStep : 1,
    },
    tolerance:
      typeof definitionSource.tolerance === 'number' ? definitionSource.tolerance : 0.25,
    referencePoints: extractUnknownObjectArray(
      definitionSource.referencePoints,
    ) as unknown as GraphPlottingQuestionContentItem['definition']['referencePoints'],
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureGeometryConstructionQuestionItem(
  item: GeometryConstructionQuestionContentItem,
): GeometryConstructionQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '几何作图',
    definition: extractGeometryConstructionQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractGeometryConstructionQuestionDefinition(
  source: Record<string, unknown>,
): GeometryConstructionQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `geometry-construction-${crypto.randomUUID()}`,
    type: 'geometry_construction_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请按要求完成几何作图。',
    taskDescription:
      pickFirstString(definitionSource.taskDescription, source.taskDescription) || '请完成目标构造。',
    initialElements: extractUnknownObjectArray(definitionSource.initialElements),
    allowedTools: toStringArray(definitionSource.allowedTools),
    expectedConstruction:
      extractUnknownObject(definitionSource.expectedConstruction) ?? { type: 'segment' },
    showConstructionSteps:
      typeof definitionSource.showConstructionSteps === 'boolean'
        ? definitionSource.showConstructionSteps
        : true,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureFreeResponseQuestionItem(
  item: FreeResponseQuestionContentItem,
): FreeResponseQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '简答追问',
    definition: extractFreeResponseQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractFreeResponseQuestionDefinition(
  source: Record<string, unknown>,
): FreeResponseQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `free-response-${crypto.randomUUID()}`,
    type: 'free_response_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请完成这道简答题。',
    prompt:
      pickFirstString(definitionSource.prompt, definitionSource.stem, source.prompt, source.title) ||
      '请简要说明你的理由。',
    placeholder: pickFirstString(definitionSource.placeholder),
    maxLength:
      typeof definitionSource.maxLength === 'number' ? definitionSource.maxLength : undefined,
    useMathTokens:
      typeof definitionSource.useMathTokens === 'boolean' ? definitionSource.useMathTokens : false,
    expectedKeywords: toStringArray(definitionSource.expectedKeywords),
    rubric: extractRubricItems(definitionSource.rubric),
    autosave: typeof definitionSource.autosave === 'boolean' ? definitionSource.autosave : true,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureStepwiseSolutionQuestionItem(
  item: StepwiseSolutionQuestionContentItem,
): StepwiseSolutionQuestionContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '分步作答',
    definition: extractStepwiseSolutionQuestionDefinition(item as unknown as Record<string, unknown>),
  }
}

function extractStepwiseSolutionQuestionDefinition(
  source: Record<string, unknown>,
): StepwiseSolutionQuestionContentItem['definition'] {
  const definitionSource = getDefinitionSource(source)

  return {
    id:
      pickFirstString(definitionSource.id, source.id, source.itemId) ||
      `stepwise-solution-${crypto.randomUUID()}`,
    type: 'stepwise_solution_question',
    stem:
      pickFirstString(definitionSource.stem, definitionSource.question, source.prompt, source.title) ||
      '请按步骤完成作答。',
    steps: extractStepwiseSolutionSteps(definitionSource.steps),
    validationPerStep:
      typeof definitionSource.validationPerStep === 'boolean'
        ? definitionSource.validationPerStep
        : true,
    allowBacktrack:
      typeof definitionSource.allowBacktrack === 'boolean' ? definitionSource.allowBacktrack : true,
    showStepHints:
      typeof definitionSource.showStepHints === 'boolean' ? definitionSource.showStepHints : true,
    showStepScore:
      typeof definitionSource.showStepScore === 'boolean' ? definitionSource.showStepScore : false,
    maxAttempts:
      typeof definitionSource.maxAttempts === 'number'
        ? definitionSource.maxAttempts
        : typeof source.maxAttempts === 'number'
          ? source.maxAttempts
          : 2,
  }
}

function ensureParameterSliderGroupItem(
  item: ParameterSliderGroupContentItem,
): ParameterSliderGroupContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '参数滑块',
    config: extractParameterSliderGroupConfig(item as unknown as Record<string, unknown>),
  }
}

function extractParameterSliderGroupConfig(
  source: Record<string, unknown>,
): ParameterSliderGroupContentItem['config'] {
  const configSource =
    source.config && typeof source.config === 'object'
      ? (source.config as Record<string, unknown>)
      : source

  return {
    sliders: toObjectArray(configSource.sliders).map((slider, index) => ({
      id: pickFirstString(slider.id) || `slider-${index + 1}`,
      label: pickFirstString(slider.label, slider.name) || `参数 ${index + 1}`,
      value: typeof slider.value === 'number' ? slider.value : 0,
      hint: pickFirstString(slider.hint),
      locked: typeof slider.locked === 'boolean' ? slider.locked : false,
    })),
    min: typeof configSource.min === 'number' ? configSource.min : -5,
    max: typeof configSource.max === 'number' ? configSource.max : 5,
    step: typeof configSource.step === 'number' ? configSource.step : 1,
    defaultValue: typeof configSource.defaultValue === 'number' ? configSource.defaultValue : 0,
    showValue: typeof configSource.showValue === 'boolean' ? configSource.showValue : true,
    formatValue: pickFirstString(configSource.formatValue) || '0.0',
    layout: configSource.layout === 'vertical' ? 'vertical' : 'horizontal',
    bindTargets: toStringArray(configSource.bindTargets),
  }
}

function ensureFunctionPlotterItem(item: FunctionPlotterContentItem): FunctionPlotterContentItem {
  const config = extractFunctionPlotterConfig(item as unknown as Record<string, unknown>)
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '函数图板',
    config,
  }
}

function extractFunctionPlotterConfig(
  source: Record<string, unknown>,
): FunctionPlotterContentItem['config'] {
  const configSource =
    source.config && typeof source.config === 'object'
      ? (source.config as Record<string, unknown>)
      : source
  const linkedSliders = toObjectArray(configSource.linkedSliders).map((binding, index) => ({
    sliderId: pickFirstString(binding.sliderId, binding.id) || `slider-${index + 1}`,
    targetId: pickFirstString(binding.targetId, binding.functionId) || 'f',
  }))
  const parsedFunctions = toObjectArray(configSource.functions).map((definition, index) => ({
    id: pickFirstString(definition.id) || `f-${index + 1}`,
    expr: pickFirstString(definition.expr, definition.expression) || 'x^2',
    color: pickFirstString(definition.color) || ['#2563eb', '#d97706', '#059669'][index] || '#2563eb',
    lineWidth: typeof definition.lineWidth === 'number' ? definition.lineWidth : 3,
    lineStyle: (
      definition.lineStyle === 'dashed' || definition.lineStyle === 'dotted'
        ? definition.lineStyle
        : 'solid'
    ) as FunctionPlotterContentItem['config']['functions'][number]['lineStyle'],
    visible: typeof definition.visible === 'boolean' ? definition.visible : true,
    label: pickFirstString(definition.label, definition.name),
  }))
  const fallbackFunctions = repairFunctionPlotterExpressionsForLinkedSliders(
    [
      {
        id: 'f-1',
        expr: 'x^2 - 4*x + 3',
        color: '#2563eb',
        lineWidth: 3,
        lineStyle: 'solid',
        visible: true,
        label: 'f(x)',
      },
    ],
    linkedSliders,
  )
  const functions = repairFunctionPlotterExpressionsForLinkedSliders(
    parsedFunctions.length > 0 ? parsedFunctions : fallbackFunctions,
    linkedSliders,
  )

  return {
    functions,
    xRange: extractNumericRange(configSource.xRange, [-6, 6]),
    yRange: extractNumericRange(configSource.yRange, [-6, 8]),
    showGrid: typeof configSource.showGrid === 'boolean' ? configSource.showGrid : true,
    showLegend: typeof configSource.showLegend === 'boolean' ? configSource.showLegend : true,
    showIntercepts:
      typeof configSource.showIntercepts === 'boolean' ? configSource.showIntercepts : true,
    showVertex: typeof configSource.showVertex === 'boolean' ? configSource.showVertex : true,
    showVertexCoordinates:
      typeof configSource.showVertexCoordinates === 'boolean'
        ? configSource.showVertexCoordinates
        : true,
    showAxisOfSymmetry:
      typeof configSource.showAxisOfSymmetry === 'boolean'
        ? configSource.showAxisOfSymmetry
        : true,
    showRoots: typeof configSource.showRoots === 'boolean' ? configSource.showRoots : true,
    showSamplePoints:
      typeof configSource.showSamplePoints === 'boolean' ? configSource.showSamplePoints : false,
    sampleDensity: typeof configSource.sampleDensity === 'number' ? configSource.sampleDensity : 12,
    showDomainMask:
      typeof configSource.showDomainMask === 'boolean' ? configSource.showDomainMask : false,
    showRangeHint:
      typeof configSource.showRangeHint === 'boolean' ? configSource.showRangeHint : true,
    interactivePoints: toObjectArray(configSource.interactivePoints).map((point, index) => ({
      id: pickFirstString(point.id) || `point-${index + 1}`,
      position: extractPoint2D(point.position ?? point, { x: 0, y: 0 }),
      label: pickFirstString(point.label),
      color: pickFirstString(point.color),
      draggable: typeof point.draggable === 'boolean' ? point.draggable : true,
    })),
    linkedSliders,
    referenceLines: toObjectArray(configSource.referenceLines).map((line, index) => ({
      id: pickFirstString(line.id) || `line-${index + 1}`,
      functionId: pickFirstString(line.functionId) || 'f-1',
      kind:
        line.kind === 'normal' || line.kind === 'secant'
          ? line.kind
          : 'tangent',
      atX: typeof line.atX === 'number' ? line.atX : undefined,
      start:
        line.start && typeof line.start === 'object'
          ? extractPoint2D(line.start, { x: -2, y: 0 })
          : undefined,
      end:
        line.end && typeof line.end === 'object'
          ? extractPoint2D(line.end, { x: 2, y: 0 })
          : undefined,
      color: pickFirstString(line.color),
      lineStyle:
        line.lineStyle === 'dashed' || line.lineStyle === 'dotted' ? line.lineStyle : 'solid',
      label: pickFirstString(line.label),
    })),
    shadedRegions: toObjectArray(configSource.shadedRegions).map((region, index) => ({
      id: pickFirstString(region.id) || `region-${index + 1}`,
      functionId: pickFirstString(region.functionId) || 'f-1',
      xRange: extractNumericRange(region.xRange, [-2, 2]),
      against: region.against === 'function' ? 'function' : 'x-axis',
      compareFunctionId: pickFirstString(region.compareFunctionId),
      fillColor: pickFirstString(region.fillColor, region.color),
      opacity: typeof region.opacity === 'number' ? region.opacity : undefined,
      label: pickFirstString(region.label),
    })),
    comparison:
      configSource.comparison && typeof configSource.comparison === 'object'
        ? {
            id:
              pickFirstString(
                (configSource.comparison as Record<string, unknown>).id,
              ) || `comparison-${crypto.randomUUID()}`,
            baseFunctionId:
              pickFirstString(
                (configSource.comparison as Record<string, unknown>).baseFunctionId,
              ) || 'f-1',
            compareFunctionId:
              pickFirstString(
                (configSource.comparison as Record<string, unknown>).compareFunctionId,
              ) || 'f-2',
            mode:
              (configSource.comparison as Record<string, unknown>).mode === 'intersection' ||
              (configSource.comparison as Record<string, unknown>).mode === 'dominance'
                ? ((configSource.comparison as Record<string, unknown>).mode as
                    | 'intersection'
                    | 'dominance')
                : 'difference',
            xRange: extractNumericRange(
              (configSource.comparison as Record<string, unknown>).xRange,
              [-4, 4],
            ),
            label: pickFirstString(
              (configSource.comparison as Record<string, unknown>).label,
            ),
            color: pickFirstString(
              (configSource.comparison as Record<string, unknown>).color,
            ),
          }
        : null,
  }
}

function ensureGeometryLabItem(item: GeometryLabContentItem): GeometryLabContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '几何实验',
    config: extractGeometryLabConfig(item as unknown as Record<string, unknown>, item.variant),
  }
}

export function inferGeometryLabVariant(source: Record<string, unknown>): GeometryLabContentItem['variant'] {
  const configSource =
    source.config && typeof source.config === 'object'
      ? (source.config as Record<string, unknown>)
      : source

  const declaredVariant = pickFirstString(source.variant, configSource.variant)
  if (declaredVariant === 'triangle_lab' || declaredVariant === 'circle_lab' || declaredVariant === 'polygon_lab') {
    return declaredVariant
  }

  const combinedText = [
    pickFirstString(source.title, source.name),
    pickFirstString(source.prompt, source.description, source.summary),
    pickFirstString(configSource.title),
  ]
    .filter(Boolean)
    .join(' ')

  if (
    typeof configSource.radius === 'number' ||
    extractUnknownObject(configSource.center) !== null ||
    GEOMETRY_CIRCLE_KEYWORD_PATTERN.test(combinedText)
  ) {
    return 'circle_lab'
  }

  if (
    configSource.polygonType === 'triangle' ||
    configSource.polygonType === 'quadrilateral' ||
    configSource.polygonType === 'pentagon' ||
    configSource.polygonType === 'hexagon' ||
    configSource.polygonType === 'custom'
  ) {
    return 'polygon_lab'
  }

  const vertices = extractUnknownObjectArray(configSource.vertices)
  if (vertices.length >= 4) {
    return 'polygon_lab'
  }

  if (vertices.length === 3) {
    return 'triangle_lab'
  }

  if (GEOMETRY_POLYGON_KEYWORD_PATTERN.test(combinedText)) {
    return 'polygon_lab'
  }

  return 'triangle_lab'
}

function extractGeometryLabConfig(
  source: Record<string, unknown>,
  variant: GeometryLabContentItem['variant'],
): GeometryLabContentItem['config'] {
  const configSource =
    source.config && typeof source.config === 'object'
      ? (source.config as Record<string, unknown>)
      : source

  if (variant === 'circle_lab') {
    return {
      center: extractPoint2D(configSource.center, { x: 0, y: 0 }),
      radius: typeof configSource.radius === 'number' ? configSource.radius : 4,
      showRadius: typeof configSource.showRadius === 'boolean' ? configSource.showRadius : true,
      showDiameter: typeof configSource.showDiameter === 'boolean' ? configSource.showDiameter : true,
      showChord: typeof configSource.showChord === 'boolean' ? configSource.showChord : true,
      showArc: typeof configSource.showArc === 'boolean' ? configSource.showArc : true,
      showSector: typeof configSource.showSector === 'boolean' ? configSource.showSector : true,
      showTangent: typeof configSource.showTangent === 'boolean' ? configSource.showTangent : false,
      showCentralAngle:
        typeof configSource.showCentralAngle === 'boolean' ? configSource.showCentralAngle : true,
      showInscribedAngle:
        typeof configSource.showInscribedAngle === 'boolean'
          ? configSource.showInscribedAngle
          : false,
      title: pickFirstString(configSource.title, source.title),
    }
  }

  if (variant === 'polygon_lab') {
    return {
      polygonType:
        configSource.polygonType === 'triangle' ||
        configSource.polygonType === 'quadrilateral' ||
        configSource.polygonType === 'pentagon' ||
        configSource.polygonType === 'hexagon' ||
        configSource.polygonType === 'custom'
          ? configSource.polygonType
          : 'quadrilateral',
      vertices: extractPointArray(configSource.vertices, [
        { x: -4, y: -1 },
        { x: -1, y: 3 },
        { x: 3, y: 2 },
        { x: 4, y: -2 },
      ]),
      showInteriorAngles:
        typeof configSource.showInteriorAngles === 'boolean'
          ? configSource.showInteriorAngles
          : true,
      showExteriorAngles:
        typeof configSource.showExteriorAngles === 'boolean'
          ? configSource.showExteriorAngles
          : false,
      showDiagonals: typeof configSource.showDiagonals === 'boolean' ? configSource.showDiagonals : true,
      showArea: typeof configSource.showArea === 'boolean' ? configSource.showArea : true,
      allowVertexDrag:
        typeof configSource.allowVertexDrag === 'boolean' ? configSource.allowVertexDrag : true,
      title: pickFirstString(configSource.title, source.title),
    }
  }

  return {
    vertices: extractTriangleVertices(configSource.vertices),
    showSideLengths:
      typeof configSource.showSideLengths === 'boolean' ? configSource.showSideLengths : true,
    showAngles: typeof configSource.showAngles === 'boolean' ? configSource.showAngles : true,
    showArea: typeof configSource.showArea === 'boolean' ? configSource.showArea : true,
    showPerimeter:
      typeof configSource.showPerimeter === 'boolean' ? configSource.showPerimeter : true,
    showAltitude:
      typeof configSource.showAltitude === 'boolean' ? configSource.showAltitude : false,
    showMedian: typeof configSource.showMedian === 'boolean' ? configSource.showMedian : true,
    showAngleBisector:
      typeof configSource.showAngleBisector === 'boolean'
        ? configSource.showAngleBisector
        : false,
    showCircumcenter:
      typeof configSource.showCircumcenter === 'boolean'
        ? configSource.showCircumcenter
        : false,
    showIncenter:
      typeof configSource.showIncenter === 'boolean' ? configSource.showIncenter : true,
    showCentroid:
      typeof configSource.showCentroid === 'boolean' ? configSource.showCentroid : true,
    showOrthocenter:
      typeof configSource.showOrthocenter === 'boolean' ? configSource.showOrthocenter : false,
    title: pickFirstString(configSource.title, source.title),
  }
}

function ensureTeachingAssistItem(item: TeachingAssistContentItem): TeachingAssistContentItem {
  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '教学提示',
    knowledgeCard: extractTeachingKnowledgeCard(item as unknown as Record<string, unknown>),
    stepsPanel: extractTeachingStepsPanel(item as unknown as Record<string, unknown>),
  }
}

function extractTeachingKnowledgeCard(
  source: Record<string, unknown>,
): TeachingAssistContentItem['knowledgeCard'] {
  const cardSource =
    source.knowledgeCard && typeof source.knowledgeCard === 'object'
      ? (source.knowledgeCard as Record<string, unknown>)
      : null

  if (!cardSource) {
    return undefined
  }

  return {
    title: pickFirstString(cardSource.title, source.title) || '知识卡',
    content: pickFirstString(cardSource.content, cardSource.summary) || '',
    summary: pickFirstString(cardSource.summary, cardSource.coreTakeaway, cardSource.overview),
    bullets: pickStringList(cardSource.bullets, cardSource.keyPoints, cardSource.steps),
    pitfalls: pickStringList(cardSource.pitfalls, cardSource.commonMistakes, cardSource.warnings),
    answerTemplate: pickFirstString(cardSource.answerTemplate, cardSource.template),
    scenarios: pickStringList(cardSource.scenarios, cardSource.applicableScenarios, cardSource.tags),
    type:
      cardSource.type === 'definition' ||
      cardSource.type === 'theorem' ||
      cardSource.type === 'formula' ||
      cardSource.type === 'note'
        ? cardSource.type
        : 'note',
    severity:
      cardSource.severity === 'low' || cardSource.severity === 'high'
        ? cardSource.severity
        : 'medium',
    example: pickFirstString(cardSource.example),
    showIcon: typeof cardSource.showIcon === 'boolean' ? cardSource.showIcon : true,
  }
}

function extractTeachingStepsPanel(
  source: Record<string, unknown>,
): TeachingAssistContentItem['stepsPanel'] {
  const stepsSource =
    source.stepsPanel && typeof source.stepsPanel === 'object'
      ? (source.stepsPanel as Record<string, unknown>)
      : null

  if (!stepsSource) {
    return undefined
  }

  return {
    steps: toObjectArray(stepsSource.steps).map((step, index) => ({
      id: pickFirstString(step.id) || `teaching-step-${index + 1}`,
      content: pickFirstString(step.content, step.title, step.text) || `步骤 ${index + 1}`,
      status:
        step.status === 'pending' || step.status === 'completed' || step.status === 'current'
          ? step.status
          : undefined,
    })),
    showNumbers: typeof stepsSource.showNumbers === 'boolean' ? stepsSource.showNumbers : true,
    collapsible: typeof stepsSource.collapsible === 'boolean' ? stepsSource.collapsible : false,
    highlightCurrentStep:
      typeof stepsSource.highlightCurrentStep === 'boolean'
        ? stepsSource.highlightCurrentStep
        : true,
    allowReplay: typeof stepsSource.allowReplay === 'boolean' ? stepsSource.allowReplay : false,
  }
}

function ensureClassroomSessionItem(
  item: ClassroomSessionContentItem,
  subject: Subject = 'shu',
): ClassroomSessionContentItem {
  const stages = extractClassroomStages(item as unknown as Record<string, unknown>)
  const currentStage =
    stages.find((stage) => stage.id === item.currentStageId) ??
    stages[
      Math.min(
        Math.max((typeof item.currentStageIndex === 'number' ? item.currentStageIndex : 1) - 1, 0),
        Math.max(stages.length - 1, 0),
      )
    ] ??
    stages[0]
  const currentPhase = mapStageKindToPhase(currentStage?.kind)

  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '课堂推进面板',
    phase: currentPhase,
    phaseLabel: getClassroomPhaseLabel(currentPhase),
    objective: item.objective || '按课堂节奏推进本轮学习。',
    learnerState: item.learnerState || '当前仍在判断掌握状态。',
    teacherDirective: item.teacherDirective || '先盯住当前最关键的一步，不要跳步骤。',
    mastery:
      item.mastery === 'emerging' || item.mastery === 'developing' || item.mastery === 'secure'
        ? item.mastery
        : 'unknown',
    focusPoints: Array.isArray(item.focusPoints) && item.focusPoints.length ? item.focusPoints : ['先判断理解状态，再继续推进课堂'],
    suggestedActions:
      Array.isArray(item.suggestedActions) && item.suggestedActions.length
        ? item.suggestedActions.map((action, index) => ({
            id: action.id || `classroom-action-${index + 1}`,
            label: action.label || `课堂动作 ${index + 1}`,
            instruction: action.instruction || action.label || '继续这节课',
          }))
        : createClassroomSuggestedActions(currentPhase, subject),
    progressMode: 'sequential',
    currentStageId: currentStage?.id ?? stages[0]?.id ?? `classroom-stage-${crypto.randomUUID()}`,
    currentStageIndex: currentStage?.order ?? 1,
    stages,
  }
}

export function normalizeClassroomSessionItem(
  subject: Subject,
  items: ContentItem[],
  session: ClassroomSessionContentItem,
): ClassroomSessionContentItem {
  const availableItemIds = new Set(items.map((item) => item.id))
  const nextStages = session.stages
    .map((stage, index) => ({
      ...stage,
      order: typeof stage.order === 'number' && Number.isFinite(stage.order) ? stage.order : index + 1,
      itemIds: stage.itemIds.filter(
        (itemId, itemIndex) => availableItemIds.has(itemId) && stage.itemIds.indexOf(itemId) === itemIndex,
      ),
      actions: stage.actions?.filter((action, actionIndex) => Boolean(action.instruction) && actionIndex < 4) ?? [],
    }))
    .filter((stage) => stage.itemIds.length > 0 || stage.actions.length > 0)
  const stages = normalizeClassroomStages(
    items,
    session,
    nextStages.length ? nextStages : buildFallbackClassroomStages(items, session),
  )

  return ensureClassroomSessionItem(
    {
      ...session,
      stages,
    },
    subject,
  )
}

function extractClassroomStages(source: Record<string, unknown>): ClassroomStage[] {
  const stages = toObjectArray(source.stages)

  if (!stages.length) {
    return [
      {
        id: `classroom-stage-${crypto.randomUUID()}`,
        title: '当前课堂阶段',
        kind: 'teach',
        order: 1,
        objective: pickFirstString(source.objective) || '先围绕当前重点推进课堂。',
        teacherScript: pickFirstString(source.teacherDirective) || '先把当前这一步讲清楚，再决定是否继续推进。',
        itemIds: [],
      },
    ]
  }

  return stages.map((stage, index) => ({
    id: pickFirstString(stage.id) || `classroom-stage-${index + 1}`,
    title: pickFirstString(stage.title, stage.name) || `课堂阶段 ${index + 1}`,
    kind:
      stage.kind === 'bridge' ||
      stage.kind === 'practice' ||
      stage.kind === 'review_choice' ||
      stage.kind === 'assess' ||
      stage.kind === 'summary'
        ? stage.kind
        : 'teach',
    order: typeof stage.order === 'number' && Number.isFinite(stage.order) ? stage.order : index + 1,
    objective: pickFirstString(stage.objective, stage.summary) || `推进课堂阶段 ${index + 1}`,
    teacherScript:
      pickFirstString(stage.teacherScript, stage.directive, stage.teacherDirective) ||
      `继续推进课堂阶段 ${index + 1}。`,
    itemIds: toStringArray(stage.itemIds),
    boardTitle: pickFirstString(stage.boardTitle),
    checkpoint: pickFirstString(stage.checkpoint),
    decisionPrompt: pickFirstString(stage.decisionPrompt),
    actions: toObjectArray(stage.actions).map((action, actionIndex) => ({
      id: pickFirstString(action.id) || `classroom-stage-action-${index + 1}-${actionIndex + 1}`,
      label: pickFirstString(action.label, action.title) || `课堂动作 ${actionIndex + 1}`,
      instruction: pickFirstString(action.instruction, action.label) || '继续这节课',
    })),
    onCorrectInstruction: pickFirstString(stage.onCorrectInstruction, stage.onSuccessInstruction),
    onIncorrectInstruction: pickFirstString(stage.onIncorrectInstruction, stage.onFailureInstruction),
    onProgressInstruction: pickFirstString(stage.onProgressInstruction),
  }))
}

function createMockSingleChoiceItem(
  idSeed: string,
  title: string,
  prompt: string,
  question: string,
  options: SingleChoiceQuestionContentItem['definition']['options'],
  correctOptionId: string,
  feedback: string,
): SingleChoiceQuestionContentItem {
  return {
    id: `${idSeed}-${crypto.randomUUID()}`,
    kind: 'single_choice_question',
    title,
    prompt,
    definition: {
      id: `${idSeed}-definition`,
      type: 'single_choice_question',
      stem: question,
      question,
      options,
      correctOptionId,
      shuffleOptions: false,
      displayMode: 'list',
      feedback,
      maxAttempts: 2,
    },
  }
}

function createMockSelectedNoteComponents(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): ContentItem[] {
  if (extractTeachingMode(input) !== 'note') {
    return []
  }

  const selectedComponents = getEnabledNoteComponents(subject, extractPreferredComponents(input))
  const mathScenario = subject === 'shu' ? analyzeMockShuScenario(extractMockSeed(input)) : null
  const wenKnowledgeCardVariant =
    subject === 'wen'
      ? resolveMockWenKnowledgeCardVariant(extractMockSeed(input), resolveMockWenTaskType(input))
      : 'default'

  return selectedComponents.flatMap<ContentItem>((component) => {
    switch (component) {
      case 'single_choice_question':
        return subject === 'shu'
          ? [
              createMockSingleChoiceItem(
                'math-note-check',
                '随堂自测',
                '先用一道单选题快速检查自己是否真正抓住了本题的核心关系。',
                mathScenario?.topic === 'geometry'
                  ? '几何证明题最稳妥的切入口通常是：'
                  : mathScenario?.topic === 'equation'
                    ? '处理方程题时，最稳妥的做法是：'
                    : mathScenario?.topic === 'quadratic'
                      ? '关于二次函数顶点横坐标与对称轴的关系，下列说法正确的是：'
                      : '关于函数图像与解析式的关系，下列说法更稳妥的是：',
                mathScenario?.topic === 'geometry'
                  ? [
                      { id: 'a', label: 'A', text: '先看已知和目标之间的关系，再决定辅助线' },
                      { id: 'b', label: 'B', text: '先写结论，再补过程' },
                      { id: 'c', label: 'C', text: '先背一个模板直接套' },
                      { id: 'd', label: 'D', text: '先忽略图形，只看字面' },
                    ]
                  : mathScenario?.topic === 'equation'
                    ? [
                        { id: 'a', label: 'A', text: '先判断结构，再选求解方法，最后代回验证' },
                        { id: 'b', label: 'B', text: '直接猜答案' },
                        { id: 'c', label: 'C', text: '只做变形，不验证' },
                        { id: 'd', label: 'D', text: '看见方程就一律公式法' },
                      ]
                    : mathScenario?.topic === 'quadratic'
                      ? [
                          { id: 'a', label: 'A', text: '顶点横坐标总是 0' },
                          { id: 'b', label: 'B', text: '顶点横坐标就是对称轴方程 x = h 中的 h' },
                          { id: 'c', label: 'C', text: '顶点横坐标和开口方向无关，所以无法判断' },
                          { id: 'd', label: 'D', text: '顶点横坐标一定等于最小值' },
                        ]
                      : [
                          { id: 'a', label: 'A', text: '图像变化通常和解析式里的关键参数对应' },
                          { id: 'b', label: 'B', text: '函数图像和解析式没有直接关系' },
                          { id: 'c', label: 'C', text: '只看图像不用看式子' },
                          { id: 'd', label: 'D', text: '只看式子不用看图像' },
                        ],
                'b',
                mathScenario?.topic === 'geometry'
                  ? '几何题最稳的入口，是先看已知和目标怎么连，再决定构造和证明顺序。'
                  : mathScenario?.topic === 'equation'
                    ? '方程题最稳的路径是“先判断结构，再选方法，最后代回验证”。'
                    : mathScenario?.topic === 'quadratic'
                      ? '顶点横坐标和对称轴位置是一致的。看到顶点式或图像时，要把“顶点横坐标 = 对称轴位置”这组关系同时记住。'
                      : '函数题最稳的方式，是把解析式和图像对应着看，不要只盯一边。',
              ),
            ]
          : [
              createMockSingleChoiceItem(
                'wen-note-check',
                '随堂自测',
                '用一道单选题确认自己有没有抓到本题的依据与表达作用。',
                '阅读题分析表达效果时，最稳妥的答题顺序是：',
                [
                  { id: 'a', label: 'A', text: '只写自己的感受，不必回到原文' },
                  { id: 'b', label: 'B', text: '先下结论，再补几个空泛形容词' },
                  { id: 'c', label: 'C', text: '先定位依据，再分析写法和效果，最后组织规范表达' },
                  { id: 'd', label: 'D', text: '直接抄原文即可' },
                ],
                'c',
                '阅读题最稳的路径是“依据 -> 分析 -> 规范表达”。先定位文本，再分析作用，最后回到题干组织答案。',
              ),
            ]
      case 'formula_input_question':
        return subject === 'shu' ? [createMockFormulaInputQuestionItem(mathScenario?.topic)] : []
      case 'function_plotter':
        return subject === 'shu'
          ? [createMockFunctionPlotterItem(mathScenario?.topic === 'quadratic' ? 'quadratic' : 'linear')]
          : []
      case 'geometry_lab':
        return subject === 'shu' ? [createMockGeometryLabItem()] : []
      case 'teaching_assist':
        return [
          createMockTeachingAssistItem(
            subject,
            subject === 'shu' ? mathScenario?.topic ?? 'default' : wenKnowledgeCardVariant,
          ),
        ]
      default:
        return []
    }
  })
}

function applyTeachingModeAdjustments(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  items: ContentItem[],
): ContentItem[] {
  if (extractTeachingMode(input) === 'classroom') {
    return applyClassroomModeItems(subject, input, items)
  }

  return applySelectedNoteComponents(subject, input, items)
}

function applySelectedNoteComponents(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  items: ContentItem[],
): ContentItem[] {
  if (extractTeachingMode(input) !== 'note') {
    return items
  }

  const selectedComponents = getEnabledNoteComponents(subject, extractPreferredComponents(input))
  const allowedKinds = new Set<ContentItem['kind']>([
    'single_choice_question',
    'multiple_choice_question',
    'numeric_input_question',
    'formula_input_question',
    'drag_order_question',
    'equation_building_question',
    'fraction_building_question',
    'number_line_question',
    'graph_plotting_question',
    'geometry_construction_question',
    'free_response_question',
    'stepwise_solution_question',
    'function_plotter',
    'parameter_slider_group',
    'geometry_lab',
    'teaching_assist',
  ])
  const filteredItems = items.filter((item) => {
    if (item.kind === 'interactive') {
      return false
    }

    if (!allowedKinds.has(item.kind)) {
      return true
    }

    return selectedComponents.includes(mapItemKindToNoteComponent(item.kind))
  })

  if (!selectedComponents.length) {
    return filteredItems
  }

  if (isAiConfigured(getAiRuntimeConfig())) {
    return filteredItems
  }

  const fallbackItems = createMockSelectedNoteComponents(subject, input)
  const missingItems = fallbackItems.filter(
    (fallbackItem) => !filteredItems.some((item) => item.kind === fallbackItem.kind),
  )

  return [...filteredItems, ...missingItems]
}

function applyClassroomModeItems(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  items: ContentItem[],
): ContentItem[] {
  const filteredItems = items.filter((item) => item.kind !== 'geogebra' && item.kind !== 'interactive')
  return finalizeClassroomSessionFlow(subject, input, filteredItems)
}

function finalizeClassroomSessionFlow(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  items: ContentItem[],
): ContentItem[] {
  const sessionIndex = items.findIndex((item) => item.kind === 'classroom_session')

  if (sessionIndex < 0) {
    return items
  }

  const session = items[sessionIndex] as ClassroomSessionContentItem
  const normalizedSession = normalizeClassroomSessionItem(subject, items, session)
  const stages = normalizedSession.stages
  const transitionPlan = resolveClassroomTransitionPlan(input)
  const sessionFallbackStage =
    stages.find((stage) => stage.id === normalizedSession.currentStageId) ??
    stages[
      Math.min(
        Math.max(normalizedSession.currentStageIndex - 1, 0),
        Math.max(stages.length - 1, 0),
      )
    ] ??
    stages[0]
  const currentStage = pickStageForTransition(stages, transitionPlan, sessionFallbackStage) ?? stages[0]
  const phase = transitionPlan?.phase ?? mapStageKindToPhase(currentStage?.kind) ?? normalizedSession.phase

  const nextSession: ClassroomSessionContentItem = {
    ...normalizedSession,
    phase,
    phaseLabel: getClassroomPhaseLabel(phase),
    progressMode: 'sequential',
    currentStageId: currentStage?.id ?? normalizedSession.currentStageId,
    currentStageIndex: currentStage?.order ?? 1,
    stages,
    learnerState: transitionPlan?.learnerState ?? normalizedSession.learnerState,
    mastery: transitionPlan?.mastery ?? normalizedSession.mastery,
    suggestedActions:
      currentStage?.actions?.length
        ? currentStage.actions
        : normalizedSession.suggestedActions.length
          ? normalizedSession.suggestedActions
          : createClassroomSuggestedActions(phase, subject),
    teacherDirective:
      transitionPlan?.teacherDirective ?? currentStage?.teacherScript ?? normalizedSession.teacherDirective,
  }

  return items.map((item, index) => (index === sessionIndex ? nextSession : item))
}

function buildFallbackClassroomStages(
  items: ContentItem[],
  session: ClassroomSessionContentItem,
): ClassroomStage[] {
  const questionKinds = new Set<ContentItem['kind']>([
    'single_choice_question',
    'multiple_choice_question',
    'numeric_input_question',
    'formula_input_question',
    'drag_order_question',
    'equation_building_question',
    'fraction_building_question',
    'number_line_question',
    'graph_plotting_question',
    'geometry_construction_question',
    'free_response_question',
    'stepwise_solution_question',
  ])
  const teachingAssist = items.find((item) => item.kind === 'teaching_assist')
  const visualItems = items.filter((item) => item.kind === 'function_plotter' || item.kind === 'geometry_lab')
  const sliderItems = items.filter((item) => item.kind === 'parameter_slider_group')
  const questionItems = items.filter((item) => questionKinds.has(item.kind))
  const textItems = items.filter((item): item is Extract<ContentItem, { kind: 'text' }> => item.kind === 'text')
  const sourceItems = items.filter((item) => item.kind === 'source_reference')
  const diagnoseQuestions = questionItems.filter((item) =>
    /诊断|前测|基础|起点|入门/i.test(
      `${'title' in item ? item.title : ''} ${'prompt' in item ? (item.prompt ?? '') : ''}`,
    ),
  )
  const assessQuestions = questionItems.filter((item) =>
    /评估|综合|达标|检测|测评/i.test(
      `${'title' in item ? item.title : ''} ${'prompt' in item ? (item.prompt ?? '') : ''}`,
    ),
  )
  const verificationTexts = textItems.filter((item) => item.role === 'verification' || item.role === 'standard_answer')
  const practiceTexts = textItems.filter((item) => item.role === 'strategy_analysis')
  const teachTexts = textItems.filter(
    (item) =>
      item.role === 'analysis_explanation' ||
      item.role === 'problem_understanding' ||
      item.role === 'task_understanding',
  )
  const adjustTexts = textItems.filter((item) => item.role === 'summary' || item.role === 'method_summary')
  const usedQuestionIds = new Set<string>()
  const takeQuestions = (candidates: typeof questionItems, count: number) => {
    const selected = candidates.filter((item) => !usedQuestionIds.has(item.id)).slice(0, count)
    selected.forEach((item) => usedQuestionIds.add(item.id))
    return selected
  }
  const diagnoseItems = [
    ...takeQuestions(diagnoseQuestions.length ? diagnoseQuestions : questionItems, 2),
    ...textItems.filter((item) => item.role === 'problem_understanding').slice(0, 1),
    ...sourceItems.slice(0, 1),
  ]
  const practiceItems = takeQuestions(
    questionItems.filter((item) => !diagnoseQuestions.some((question) => question.id === item.id)),
    2,
  )
  const assessItems = [
    ...takeQuestions(
      assessQuestions.length
        ? assessQuestions
        : questionItems.filter((item) => !usedQuestionIds.has(item.id)).slice(-1),
      1,
    ),
    ...verificationTexts.slice(0, 2),
  ]
  const summaryItems = items.filter(
    (item) =>
      item.kind === 'source_reference' ||
      (item.kind === 'text' &&
        (item.role === 'verification' ||
          item.role === 'summary' ||
          item.role === 'method_summary' ||
          item.role === 'standard_answer' ||
          item.role === 'analysis_explanation' ||
          item.role === 'problem_understanding' ||
          item.role === 'task_understanding')),
  )
  const diagnoseIds = diagnoseItems.map((item) => item.id)
  const teachIds = [...teachTexts.slice(0, 2), ...sourceItems.slice(0, 1), ...visualItems.slice(0, 1), ...sliderItems.slice(0, 1), ...(teachingAssist ? [teachingAssist] : [])].map((item) => item.id)
  const practiceIds = [...practiceTexts.slice(0, 1), ...practiceItems, ...visualItems.slice(0, 1)].map((item) => item.id)
  const assessIds = assessItems.map((item) => item.id)
  const adjustIds = [...adjustTexts.slice(0, 2), ...(teachingAssist ? [teachingAssist] : []), ...summaryItems.slice(0, 1)].map((item) => item.id)

  const fallbackStages: ClassroomStage[] = [
    {
      id: `${session.id}-stage-diagnose`,
      title: '诊断定位',
      kind: 'bridge',
      order: 1,
      objective: '先用基础诊断题定位当前知识点的盲区和已有基础。',
      teacherScript: '先完成基础诊断，我会据此判断从哪里开始讲。',
      itemIds: Array.from(new Set(diagnoseIds)),
      checkpoint: '确认你当前真正不会的是哪一类基础点。',
    },
    {
      id: `${session.id}-stage-teach`,
      title: '系统讲解',
      kind: 'teach',
      order: 2,
      objective: '围绕当前知识点展开系统化讲解，覆盖核心考点与易错点。',
      teacherScript: session.teacherDirective || '先把当前知识点真正讲透，再进入练习。',
      itemIds: Array.from(new Set(teachIds)),
      checkpoint: '确认你能把关键关系、方法和步骤真正说清楚。',
    },
    {
      id: `${session.id}-stage-practice`,
      title: '专项练习',
      kind: 'practice',
      order: 3,
      objective: '用精准匹配的练习题检查即时理解程度。',
      teacherScript: '现在进入专项练习，检查你是否已经能独立完成这一类题。',
      itemIds: Array.from(new Set(practiceIds)),
      checkpoint: '确认你是否能把刚讲过的知识真正用出来。',
    },
    {
      id: `${session.id}-stage-assess`,
      title: '综合评估',
      kind: 'assess',
      order: 4,
      objective: '结合练习结果和错误类型综合评估掌握程度。',
      teacherScript: '现在进入综合评估，我会判断你是否已经真正掌握。',
      itemIds: Array.from(new Set(assessIds)),
      checkpoint: '确认是否已经达到当前知识点的掌握标准。',
    },
    {
      id: `${session.id}-stage-adjust`,
      title: '动态调整',
      kind: 'review_choice',
      order: 5,
      objective: '掌握则进阶，未掌握则补讲并强化练习。',
      teacherScript: '现在进入动态调整，决定下一步是进阶还是补强。',
      itemIds: Array.from(new Set(adjustIds)),
      checkpoint: '确认下一轮该进入进阶内容还是回到补讲强化。',
      actions: [
        {
          id: `${session.id}-action-advance`,
          label: '进入进阶内容',
          instruction: '如果我已掌握当前知识点，请继续进入更高难度内容。',
        },
        {
          id: `${session.id}-action-remediate`,
          label: '补讲并强化',
          instruction: '如果我尚未掌握当前知识点，请重新补讲并提供梯度强化练习。',
        },
      ],
    },
  ]

  return fallbackStages.filter((stage) => stage.itemIds.length > 0 || Boolean(stage.actions?.length))
}

function isQuestionLikeItem(item: ContentItem) {
  return (
    item.kind === 'single_choice_question' ||
    item.kind === 'multiple_choice_question' ||
    item.kind === 'numeric_input_question' ||
    item.kind === 'formula_input_question' ||
    item.kind === 'drag_order_question' ||
    item.kind === 'equation_building_question' ||
    item.kind === 'fraction_building_question' ||
    item.kind === 'number_line_question' ||
    item.kind === 'graph_plotting_question' ||
    item.kind === 'geometry_construction_question' ||
    item.kind === 'free_response_question' ||
    item.kind === 'stepwise_solution_question'
  )
}

function isItemCompatibleWithStageKind(
  stageKind: ClassroomStage['kind'],
  item: ContentItem,
) {
  if (stageKind === 'bridge') {
    return (
      isQuestionLikeItem(item) ||
      item.kind === 'source_reference' ||
      (item.kind === 'text' &&
        (item.role === 'problem_understanding' || item.role === 'task_understanding'))
    )
  }

  if (stageKind === 'teach') {
    return (
      item.kind === 'function_plotter' ||
      item.kind === 'geometry_lab' ||
      item.kind === 'parameter_slider_group' ||
      item.kind === 'teaching_assist' ||
      item.kind === 'source_reference' ||
      (item.kind === 'text' &&
        (item.role === 'analysis_explanation' ||
          item.role === 'problem_understanding' ||
          item.role === 'task_understanding'))
    )
  }

  if (stageKind === 'practice') {
    return (
      isQuestionLikeItem(item) ||
      item.kind === 'function_plotter' ||
      item.kind === 'geometry_lab' ||
      item.kind === 'parameter_slider_group' ||
      item.kind === 'teaching_assist' ||
      (item.kind === 'text' && item.role === 'strategy_analysis')
    )
  }

  if (stageKind === 'assess') {
    return (
      isQuestionLikeItem(item) ||
      (item.kind === 'text' &&
        (item.role === 'verification' || item.role === 'standard_answer'))
    )
  }

  return (
    item.kind === 'teaching_assist' ||
    item.kind === 'function_plotter' ||
    item.kind === 'geometry_lab' ||
    item.kind === 'parameter_slider_group' ||
    item.kind === 'source_reference' ||
    (item.kind === 'text' &&
      (item.role === 'summary' ||
        item.role === 'method_summary' ||
        item.role === 'verification' ||
        item.role === 'standard_answer' ||
        item.role === 'analysis_explanation'))
  )
}

function ensureRequiredStageItemIds(
  stageKind: ClassroomStage['kind'],
  itemIds: string[],
  fallbackItemIds: string[],
  itemMap: Map<string, ContentItem>,
) {
  const nextItemIds = Array.from(new Set(itemIds))
  const requiresQuestion =
    stageKind === 'bridge' || stageKind === 'practice' || stageKind === 'assess'

  if (!requiresQuestion) {
    return nextItemIds
  }

  const hasQuestion = nextItemIds.some((itemId) => {
    const item = itemMap.get(itemId)
    return item ? isQuestionLikeItem(item) : false
  })

  if (hasQuestion) {
    return nextItemIds
  }

  const fallbackQuestionIds = fallbackItemIds.filter((itemId) => {
    const item = itemMap.get(itemId)
    return item ? isQuestionLikeItem(item) : false
  })

  if (fallbackQuestionIds.length > 0) {
    return Array.from(new Set([...fallbackQuestionIds, ...nextItemIds]))
  }

  const compatibleQuestionIds = Array.from(itemMap.values())
    .filter((item) => isItemCompatibleWithStageKind(stageKind, item) && isQuestionLikeItem(item))
    .map((item) => item.id)

  if (compatibleQuestionIds.length > 0) {
    return Array.from(new Set([...compatibleQuestionIds.slice(0, 1), ...nextItemIds]))
  }

  return nextItemIds
}

function normalizeClassroomStages(
  items: ContentItem[],
  session: ClassroomSessionContentItem,
  stages: ClassroomStage[],
): ClassroomStage[] {
  const fallbackStages = buildFallbackClassroomStages(items, session)
  const orderedStages = [...stages].sort((left, right) => left.order - right.order)
  const fixedKinds: ClassroomStage['kind'][] = ['bridge', 'teach', 'practice', 'assess', 'review_choice']
  const itemMap = new Map(items.map((item) => [item.id, item]))

  return fixedKinds
    .map<ClassroomStage | null>((kind, index) => {
      const fallbackStage = fallbackStages[index]
      const sourceStage = orderedStages[index]
      if (!fallbackStage && !sourceStage) {
        return null
      }

      const sourceItemIds = sourceStage?.itemIds ?? []
      const canReuseSourceItems =
        sourceItemIds.length > 0 &&
        sourceItemIds.every((itemId) => {
          const item = itemMap.get(itemId)
          return item ? isItemCompatibleWithStageKind(kind, item) : false
        })
      const preferredItemIds = canReuseSourceItems ? sourceItemIds : (fallbackStage?.itemIds ?? [])
      const normalizedItemIds = ensureRequiredStageItemIds(
        kind,
        preferredItemIds,
        fallbackStage?.itemIds ?? [],
        itemMap,
      )

      return {
        ...(fallbackStage ?? {
          id: `${session.id}-normalized-stage-${index + 1}`,
          title: `课堂阶段 ${index + 1}`,
          kind,
          order: index + 1,
          objective: '继续推进当前课堂。',
          teacherScript: session.teacherDirective,
          itemIds: [],
        }),
        ...sourceStage,
        kind,
        order: index + 1,
        title: sourceStage?.title || fallbackStage?.title || `课堂阶段 ${index + 1}`,
        objective: sourceStage?.objective || fallbackStage?.objective || '继续推进当前课堂。',
        teacherScript: sourceStage?.teacherScript || fallbackStage?.teacherScript || session.teacherDirective,
        itemIds: normalizedItemIds,
        actions: sourceStage?.actions?.length ? sourceStage.actions : fallbackStage?.actions,
      }
    })
    .filter((stage): stage is ClassroomStage => stage !== null)
    .filter((stage) => stage.itemIds.length > 0 || Boolean(stage.actions?.length))
}

function mapItemKindToNoteComponent(kind: ContentItem['kind']): NoteComponentType {
  switch (kind) {
    case 'multiple_choice_question':
      return 'multiple_choice_question'
    case 'numeric_input_question':
      return 'numeric_input_question'
    case 'formula_input_question':
      return 'formula_input_question'
    case 'drag_order_question':
      return 'drag_order_question'
    case 'equation_building_question':
      return 'equation_building_question'
    case 'fraction_building_question':
      return 'fraction_building_question'
    case 'number_line_question':
      return 'number_line_question'
    case 'graph_plotting_question':
      return 'graph_plotting_question'
    case 'geometry_construction_question':
      return 'geometry_construction_question'
    case 'free_response_question':
      return 'free_response_question'
    case 'stepwise_solution_question':
      return 'stepwise_solution_question'
    case 'function_plotter':
      return 'function_plotter'
    case 'parameter_slider_group':
      return 'parameter_slider_group'
    case 'geometry_lab':
      return 'geometry_lab'
    case 'teaching_assist':
      return 'teaching_assist'
    default:
      return 'single_choice_question'
  }
}

function createMockFormulaInputQuestionItem(topic: MockShuTopic = 'quadratic'): FormulaInputQuestionContentItem {
  return {
    id: `formula-input-${crypto.randomUUID()}`,
    kind: 'formula_input_question',
    title: '公式作答',
    prompt:
      topic === 'equation'
        ? '先把方程求解过程写清楚，再检查自己有没有漏根或增根。'
        : topic === 'linear'
          ? '把解析式和关键点关系写清楚，检查自己是否真正理解函数变化。'
          : topic === 'generic'
            ? '把关键代数步骤写出来，检查自己有没有跳步。'
            : '把顶点式展开成一般式，检查自己是否能把代数步骤写对。',
    definition: {
      id: `formula-input-definition-${crypto.randomUUID()}`,
      type: 'formula_input_question',
      stem:
        topic === 'equation'
          ? '请解方程 x^2 - 5x + 6 = 0，并把结果写成 x=?, x=? 的形式。'
          : topic === 'linear'
            ? '已知直线经过点 (0,1) 和 (2,5)，请写出它的解析式。'
            : topic === 'generic'
              ? '请把 2(x + 3) - x 化简。'
              : '请把 (x - 2)^2 - 1 展开成一般式。',
      expectedExpression:
        topic === 'equation'
          ? 'x=2,x=3'
          : topic === 'linear'
            ? 'y=2*x+1'
            : topic === 'generic'
              ? 'x+6'
              : 'x^2 - 4*x + 3',
      equivalenceRules: ['commutative', 'associative'],
      showStructureHint: true,
      allowSymbolPalette: true,
      maxAttempts: 2,
    },
  }
}

function createMockFunctionPlotterItem(
  variant: 'quadratic' | 'linear_intro' | 'linear' = 'quadratic',
): FunctionPlotterContentItem {
  const isLinearIntro = variant === 'linear_intro'
  const isLinear = variant === 'linear' || isLinearIntro

  return {
    id: `function-plotter-${crypto.randomUUID()}`,
    kind: 'function_plotter',
    title: isLinearIntro ? '一次函数引入图板' : isLinear ? '函数关系图板' : '函数图板',
    prompt: isLinearIntro
      ? '先用一次函数回忆图像和解析式的对应关系，再为二次函数做铺垫。'
      : isLinear
        ? '把解析式和图像放在一起看，理解斜率、截距和直线位置之间的关系。'
        : '把解析式和图像放在一起看，最适合用来理解顶点、零点和对称轴之间的关系。',
    config: {
      functions: isLinear
        ? [
            {
              id: 'f-1',
              expr: 'k*x + b',
              color: '#2563eb',
              lineWidth: 3,
              lineStyle: 'solid',
              visible: true,
              label: 'f(x) = kx + b',
            },
          ]
        : [
            {
              id: 'f-1',
              expr: 'a*(x-h)^2 + k',
              color: '#2563eb',
              lineWidth: 3,
              lineStyle: 'solid',
              visible: true,
              label: 'f(x) = a(x-h)^2 + k',
            },
            {
              id: 'f-2',
              expr: '2*a*(x-h)',
              color: '#f97316',
              lineWidth: 2,
              lineStyle: 'dashed',
              visible: true,
              label: "f'(x) = 2a(x-h)",
            },
          ],
      xRange: isLinear ? [-4, 4] : [-3, 7],
      yRange: isLinear ? [-5, 9] : [-5, 9],
      showGrid: true,
      showLegend: true,
      showIntercepts: true,
      showVertex: !isLinear,
      showVertexCoordinates: !isLinear,
      showAxisOfSymmetry: !isLinear,
      showRoots: !isLinear,
      showSamplePoints: false,
      sampleDensity: 12,
      showDomainMask: false,
      showRangeHint: true,
      interactivePoints: [],
      linkedSliders: isLinear
        ? [
            { sliderId: 'k', targetId: 'k' },
            { sliderId: 'b', targetId: 'b' },
          ]
        : [
            { sliderId: 'a', targetId: 'a' },
            { sliderId: 'h', targetId: 'h' },
            { sliderId: 'k', targetId: 'k' },
          ],
      referenceLines: [],
      shadedRegions: [],
      comparison: null,
    },
  }
}

function createMockParameterSliderGroupItem(
  variant: 'quadratic' | 'linear' = 'quadratic',
): ParameterSliderGroupContentItem {
  return {
    id: `parameter-slider-group-${crypto.randomUUID()}`,
    kind: 'parameter_slider_group',
    title: variant === 'linear' ? '直线参数滑块' : '函数参数滑块',
    prompt:
      variant === 'linear'
        ? '拖动参数，观察直线的截距和平移变化，再把图像变化和解析式对起来。'
        : '拖动参数，观察开口、顶点与平移变化，再把图像规律和表达式对起来。',
    config: {
      sliders:
        variant === 'linear'
          ? [
              { id: 'k', label: '参数 k', value: 2, hint: '调节斜率，观察倾斜方向与变化快慢。', locked: false },
              { id: 'b', label: '参数 b', value: 1, hint: '调节截距，观察直线整体上下平移。', locked: false },
            ]
          : [
              { id: 'a', label: '参数 a', value: 1, hint: '调节开口方向与伸缩。', locked: false },
              { id: 'h', label: '参数 h', value: 2, hint: '调节顶点横向位置。', locked: false },
              { id: 'k', label: '参数 k', value: -1, hint: '调节顶点纵向位置。', locked: false },
            ],
      min: -5,
      max: 5,
      step: 0.5,
      defaultValue: 0,
      showValue: true,
      formatValue: '0.0',
      layout: 'horizontal',
      bindTargets: ['f'],
    },
  }
}

function createMockGeometryLabItem(): GeometryLabContentItem {
  return {
    id: `geometry-lab-${crypto.randomUUID()}`,
    kind: 'geometry_lab',
    title: '几何实验',
    prompt: '如果这题带几何关系，可以切到实验板直观看边、角、面积和中线变化。',
    variant: 'triangle_lab',
    config: {
      vertices: [
        { x: -4, y: -1 },
        { x: 0, y: 4 },
        { x: 4, y: -1 },
      ],
      showSideLengths: true,
      showAngles: true,
      showArea: true,
      showPerimeter: true,
      showAltitude: false,
      showMedian: true,
      showAngleBisector: false,
      showCircumcenter: false,
      showIncenter: true,
      showCentroid: true,
      showOrthocenter: false,
      title: '三角形性质实验板',
    },
  }
}

function createMockTeachingAssistItem(
  subject: Subject,
  variant: 'default' | 'linear_intro' | MockShuTopic | MockWenKnowledgeCardVariant = 'default',
): TeachingAssistContentItem {
  const isLinearIntro = subject === 'shu' && variant === 'linear_intro'
  const mathTopic = subject === 'shu' && variant !== 'default' && variant !== 'linear_intro' ? variant : 'quadratic'
  const wenVariant =
    subject === 'wen' &&
    (variant === 'wen_rhetoric_appreciation' ||
      variant === 'wen_rhetoric_effect' ||
      variant === 'wen_effect_analysis' ||
      variant === 'wen_environment_effect' ||
      variant === 'wen_keyword_meaning' ||
      variant === 'wen_flashback_function' ||
      variant === 'wen_opening_function' ||
      variant === 'wen_mid_paragraph_function' ||
      variant === 'wen_summary_question' ||
      variant === 'wen_character_analysis' ||
      variant === 'wen_character_emotion_change' ||
      variant === 'wen_character_image_change' ||
      variant === 'wen_minor_character_function' ||
      variant === 'wen_sentence_appreciation' ||
      variant === 'wen_sentence_meaning' ||
      variant === 'wen_theme_emotion' ||
      variant === 'wen_scenery_appreciation' ||
      variant === 'wen_title_meaning' ||
      variant === 'wen_title_function' ||
      variant === 'wen_clue_function' ||
      variant === 'wen_contrast_technique_effect' ||
      variant === 'wen_writing_technique_appreciation' ||
      variant === 'wen_paragraph_structure_function' ||
      variant === 'wen_ending_meaning_and_function')
      ? variant
      : 'default'
  const mathPrompt =
    isLinearIntro
      ? '先用一次函数回忆图像和解析式的对应关系，再过渡到二次函数。'
      : mathTopic === 'geometry'
        ? '把图形关系、辅助线判断和证明顺序抽出来，方便回看。'
        : mathTopic === 'equation'
          ? '把结构识别、求解步骤和验证提醒抽出来，方便回看。'
          : mathTopic === 'linear'
            ? '把解析式、图像和关键点对应关系抽出来，方便回看。'
            : '把这次讲解的关键提醒和步骤条抽出来，方便回看。'

  return {
    id: `teaching-assist-${crypto.randomUUID()}`,
    kind: 'teaching_assist',
    title: '教学提示',
    prompt:
      subject === 'shu'
        ? mathPrompt
        : wenVariant === 'wen_rhetoric_appreciation'
          ? '把修辞赏析题最关键的判断步骤、易错点和答题模板抽出来，方便复盘。'
          : wenVariant === 'wen_rhetoric_effect'
            ? '把修辞作用题最关键的写法落点、表达效果和答题模板抽出来，方便复盘。'
          : wenVariant === 'wen_effect_analysis'
            ? '把作用题最关键的分析路径、易错点和答题模板抽出来，方便复盘。'
            : wenVariant === 'wen_environment_effect'
              ? '把环境描写作用题最关键的景物特征、氛围作用和情节人物影响抽出来，方便复盘。'
            : wenVariant === 'wen_keyword_meaning'
              ? '把词语含义题最关键的语境定位、表层深层分析和答题模板抽出来，方便复盘。'
            : wenVariant === 'wen_flashback_function'
              ? '把插叙作用题最关键的补充内容、结构作用和答题模板抽出来，方便复盘。'
            : wenVariant === 'wen_opening_function'
              ? '把开头作用题最关键的入题方式、结构作用和答题模板抽出来，方便复盘。'
            : wenVariant === 'wen_mid_paragraph_function'
              ? '把中间段作用题最关键的承上启下、内容推进和答题模板抽出来，方便复盘。'
            : wenVariant === 'wen_summary_question'
              ? '把概括题最关键的信息筛选路径、易错点和答题模板抽出来，方便复盘。'
              : wenVariant === 'wen_character_analysis'
                ? '把人物形象分析题最关键的证据、概括路径和答题模板抽出来，方便复盘。'
                : wenVariant === 'wen_character_emotion_change'
                  ? '把人物情感变化题最关键的阶段划分、依据提取和答题模板抽出来，方便复盘。'
                : wenVariant === 'wen_character_image_change'
                  ? '把人物形象变化题最关键的前后对照、变化原因和答题模板抽出来，方便复盘。'
                : wenVariant === 'wen_minor_character_function'
                  ? '把次要人物作用题最关键的陪衬关系、情节作用和答题模板抽出来，方便复盘。'
                : wenVariant === 'wen_sentence_appreciation'
                  ? '把句子赏析题最关键的切入角度、表达效果和答题模板抽出来，方便复盘。'
                : wenVariant === 'wen_sentence_meaning'
                  ? '把句段含义题最关键的表层义、深层义和答题模板抽出来，方便复盘。'
                  : wenVariant === 'wen_theme_emotion'
                    ? '把主旨情感题最关键的线索、归纳路径和答题模板抽出来，方便复盘。'
                    : wenVariant === 'wen_scenery_appreciation'
                      ? '把写景句赏析题最关键的景物特点、氛围作用和答题模板抽出来，方便复盘。'
                      : wenVariant === 'wen_title_meaning'
                        ? '把标题含义题最关键的表层义、深层义和作用分析抽出来，方便复盘。'
                        : wenVariant === 'wen_title_function'
                          ? '把标题作用题最关键的概括内容、吸引读者和主旨提示作用抽出来，方便复盘。'
                        : wenVariant === 'wen_clue_function'
                          ? '把线索作用题最关键的贯串内容、结构作用和答题模板抽出来，方便复盘。'
                          : wenVariant === 'wen_contrast_technique_effect'
                            ? '把对比手法作用题最关键的对照对象、突出效果和答题模板抽出来，方便复盘。'
                          : wenVariant === 'wen_writing_technique_appreciation'
                            ? '把写作手法赏析题最关键的手法识别、表达效果和答题模板抽出来，方便复盘。'
                            : wenVariant === 'wen_paragraph_structure_function'
                              ? '把段落结构作用题最关键的位置判断、结构作用和答题模板抽出来，方便复盘。'
                              : wenVariant === 'wen_ending_meaning_and_function'
                                ? '把结尾含义与作用题最关键的收束意义、主旨作用和答题模板抽出来，方便复盘。'
              : '把阅读题最关键的依据、步骤和答题提醒抽出来，方便复盘。',
    knowledgeCard: {
      title:
        subject === 'shu'
          ? isLinearIntro
            ? '一次函数引入重点'
            : mathTopic === 'geometry'
              ? '本题最重要的图形关系'
              : mathTopic === 'equation'
                ? '本题最重要的求解抓手'
                : '本题最重要的关系'
          : wenVariant === 'wen_rhetoric_appreciation'
            ? '修辞赏析四步法'
            : wenVariant === 'wen_rhetoric_effect'
              ? '修辞作用分析路径'
            : wenVariant === 'wen_effect_analysis'
              ? '作用题分析路径'
              : wenVariant === 'wen_environment_effect'
                ? '环境描写作用分析法'
              : wenVariant === 'wen_keyword_meaning'
                ? '词语含义拆解法'
              : wenVariant === 'wen_flashback_function'
                ? '插叙作用分析法'
              : wenVariant === 'wen_opening_function'
                ? '开头作用分析路径'
              : wenVariant === 'wen_mid_paragraph_function'
                ? '中间段作用分析法'
              : wenVariant === 'wen_summary_question'
                ? '概括题作答路径'
                : wenVariant === 'wen_character_analysis'
                  ? '人物形象分析路径'
                  : wenVariant === 'wen_character_emotion_change'
                    ? '人物情感变化梳理法'
                  : wenVariant === 'wen_character_image_change'
                    ? '人物形象变化分析法'
                  : wenVariant === 'wen_minor_character_function'
                    ? '次要人物作用分析法'
                  : wenVariant === 'wen_sentence_appreciation'
                    ? '句子赏析切入法'
                  : wenVariant === 'wen_sentence_meaning'
                    ? '句段含义拆解法'
                    : wenVariant === 'wen_theme_emotion'
                      ? '主旨情感归纳路径'
                      : wenVariant === 'wen_scenery_appreciation'
                        ? '写景句赏析路径'
                        : wenVariant === 'wen_title_meaning'
                          ? '标题含义分析法'
                          : wenVariant === 'wen_title_function'
                            ? '标题作用分析路径'
                          : wenVariant === 'wen_clue_function'
                            ? '线索作用分析路径'
                            : wenVariant === 'wen_contrast_technique_effect'
                              ? '对比手法作用路径'
                            : wenVariant === 'wen_writing_technique_appreciation'
                              ? '写作手法赏析路径'
                              : wenVariant === 'wen_paragraph_structure_function'
                                ? '段落结构作用分析法'
                                : wenVariant === 'wen_ending_meaning_and_function'
                                  ? '结尾含义与作用路径'
                : '本题最重要的答题路径',
      summary:
        subject === 'shu'
          ? isLinearIntro
            ? '先把“图像特征”和“解析式参数”对应起来，后面所有图像题都会反复用到。'
            : mathTopic === 'geometry'
              ? '几何题先抓稳定关系，再决定要不要作辅助线，比直接套结论更稳。'
              : mathTopic === 'equation'
                ? '方程题最重要的是先判断结构，再选方法，最后回代验证。'
                : mathTopic === 'linear'
                  ? '一次函数核心就是把斜率、截距和图像位置一一对上。'
                  : '函数题先看图像关键信息，再回到解析式确认参数关系。'
          : wenVariant === 'wen_rhetoric_appreciation'
            ? '修辞赏析题要把“手法判断、本体喻体、表达效果、情感主旨”答完整。'
            : wenVariant === 'wen_rhetoric_effect'
              ? '修辞作用题要先点明修辞落在什么对象上，再说明具体表达效果和情感指向。'
            : wenVariant === 'wen_effect_analysis'
              ? '作用题要先贴住原文依据，再说明内容、结构或情感上的作用，不能空泛作答。'
              : wenVariant === 'wen_environment_effect'
                ? '环境描写作用题要把景物特点、氛围营造以及对人物、情节、主题的作用一起答出来。'
              : wenVariant === 'wen_keyword_meaning'
                ? '词语含义题要把词语的本义、语境义和情感色彩或深层指向一起答出来。'
              : wenVariant === 'wen_flashback_function'
                ? '插叙作用题要说明插入了什么内容，以及它怎样补充人物背景、推动情节或丰富主题。'
              : wenVariant === 'wen_opening_function'
                ? '开头作用题要结合首段位置，说明引出下文、设置悬念、奠定基调等作用。'
              : wenVariant === 'wen_mid_paragraph_function'
                ? '中间段作用题要结合段落位置，说明它怎样承接上文、推动下文并服务内容表达。'
              : wenVariant === 'wen_summary_question'
                ? '概括题要先筛选关键信息，再按题干要求压缩整合成规范表达。'
                : wenVariant === 'wen_character_analysis'
                  ? '人物形象题要用文本证据支撑性格或品质概括，不能脱离原文贴标签。'
                  : wenVariant === 'wen_character_emotion_change'
                    ? '人物情感变化题要梳理情绪发展的阶段和触发原因，不能只堆情感词。'
                : wenVariant === 'wen_character_image_change'
                  ? '人物形象变化题要对照前后表现，说明人物怎样变化以及变化背后的原因。'
                  : wenVariant === 'wen_minor_character_function'
                    ? '次要人物作用题要说明这个人物怎样陪衬主要人物、参与情节推进并服务主题表达。'
                  : wenVariant === 'wen_sentence_appreciation'
                    ? '句子赏析题要先抓写法和关键词，再分析句意、表达效果和情感指向。'
                  : wenVariant === 'wen_sentence_meaning'
                    ? '句段含义题要先解释表层内容，再挖深层指向和情感意味。'
                    : wenVariant === 'wen_theme_emotion'
                      ? '主旨情感题要抓全文线索，把内容概括、情感变化和中心思想连起来。'
                      : wenVariant === 'wen_scenery_appreciation'
                        ? '写景句赏析题要把景物特点、营造氛围和人物情感或主题作用一起答出来。'
                        : wenVariant === 'wen_title_meaning'
                          ? '标题含义题要先解释字面，再挖深层象征或主旨指向，并说明题目作用。'
                          : wenVariant === 'wen_title_function'
                            ? '标题作用题要说明它怎样概括内容、吸引读者、设置线索或暗示主旨。'
                          : wenVariant === 'wen_clue_function'
                            ? '线索作用题要说明它如何贯串全文、组织结构并服务人物情感或主题。'
                            : wenVariant === 'wen_contrast_technique_effect'
                              ? '对比手法作用题要说明对照双方分别是什么，以及对比怎样突出人物、情感或主题。'
                            : wenVariant === 'wen_writing_technique_appreciation'
                              ? '写作手法赏析题要先准确认出手法，再说明它怎样增强表达效果和主题呈现。'
                              : wenVariant === 'wen_paragraph_structure_function'
                                ? '段落结构作用题要结合段落位置，说明它对上下文衔接、情节推进和主旨表达的作用。'
                                : wenVariant === 'wen_ending_meaning_and_function'
                                  ? '结尾含义与作用题要把结尾句的深层指向、情感收束和主旨升华一起答出来。'
                : '语文题先定位依据，再说明写法和效果，最后组织成规范表达。',
      content:
        subject === 'shu'
          ? isLinearIntro
            ? '先记住一次函数里“斜率决定倾斜方向，截距决定和 y 轴的交点”，后面讲二次函数时要继续用这种“图像对应解析式”的思路。'
            : mathTopic === 'geometry'
              ? '先找已知和目标之间最稳定的关系，再决定是否作辅助线，不要一上来就套结论。'
              : mathTopic === 'equation'
                ? '先判断结构，再选求解方法，最后代回验证，这样最不容易漏根。'
                : mathTopic === 'linear'
                  ? '斜率决定倾斜方向和变化快慢，截距决定和 y 轴的交点。'
                  : '顶点横坐标、对称轴和顶点式里的 h 是同一组关系。先看图，再回到式子。'
          : wenVariant === 'wen_rhetoric_appreciation'
            ? '遇到比喻、拟人、排比等修辞赏析题，不能只写“生动形象”，要把写法、对象特点和情感指向一起说清。'
            : wenVariant === 'wen_rhetoric_effect'
              ? '修辞作用题不能只报修辞名称，要具体说明这种修辞写出了什么、怎样增强了表达。'
            : wenVariant === 'wen_effect_analysis'
              ? '作用题不能只答一个抽象结论，要把这句话或段落在内容、结构、情感上的具体作用说完整。'
              : wenVariant === 'wen_environment_effect'
                ? '环境描写作用题不能只说景色优美，要落到氛围、人物心情、情节推动或主题表达上。'
              : wenVariant === 'wen_keyword_meaning'
                ? '词语含义题不能只查字典义，要结合所在句、上下文和人物情感判断语境义。'
              : wenVariant === 'wen_flashback_function'
                ? '插叙作用题不能只答“补充说明”，要说清补充了什么、对人物和情节有什么具体帮助。'
              : wenVariant === 'wen_opening_function'
                ? '开头作用题不能只答“开篇点题”，要结合开头具体内容分析它怎样引出下文、设置悬念或奠定基调。'
              : wenVariant === 'wen_mid_paragraph_function'
                ? '中间段作用题不能只套“承上启下”，要说明具体承接了什么、推动了什么。'
              : wenVariant === 'wen_summary_question'
                ? '概括题不能原句照抄，也不能漏关键信息，要先筛选要点，再按题干要求压缩重组。'
                : wenVariant === 'wen_character_analysis'
                  ? '人物形象分析题不能只堆形容词，要从言行、细节、事件中提炼出稳定特点。'
                  : wenVariant === 'wen_character_emotion_change'
                    ? '人物情感变化题不能只罗列情绪词，要交代变化顺序和对应文本依据。'
                  : wenVariant === 'wen_character_image_change'
                    ? '人物形象变化题不能只写“成长了”，要说清前后差异和变化原因。'
                  : wenVariant === 'wen_minor_character_function'
                    ? '次要人物作用题不能只说“衬托主要人物”，要说明具体衬托了什么、怎样推动了内容。'
                  : wenVariant === 'wen_sentence_appreciation'
                    ? '句子赏析题不能只写一句“生动形象”，要说清具体写法、句意重点和表达效果。'
                  : wenVariant === 'wen_sentence_meaning'
                    ? '句段含义题不能只翻译字面，也不能空谈哲理，要把语境和深层意味一起说清。'
                    : wenVariant === 'wen_theme_emotion'
                      ? '主旨情感题不能只写一个情感词，要结合全文内容和关键线索归纳中心。'
                      : wenVariant === 'wen_scenery_appreciation'
                        ? '写景句赏析题不能只说景色优美，要结合具体景物分析氛围、情感和作用。'
                        : wenVariant === 'wen_title_meaning'
                          ? '标题含义题不能只解释字面，要把深层指向和题目作用一起说清。'
                          : wenVariant === 'wen_title_function'
                            ? '标题作用题不能只写“点题”，要说出它在内容概括、吸引读者和主题提示上的具体作用。'
                          : wenVariant === 'wen_clue_function'
                            ? '线索作用题不能只说“贯穿全文”，要落到情节组织、人物塑造或主题表达上。'
                            : wenVariant === 'wen_contrast_technique_effect'
                              ? '对比手法作用题不能只答“形成鲜明对比”，要说明究竟突出强调了什么。'
                            : wenVariant === 'wen_writing_technique_appreciation'
                              ? '写作手法赏析题不能只说“用了手法”，要落到具体表达效果和内容作用上。'
                              : wenVariant === 'wen_paragraph_structure_function'
                                ? '段落结构作用题不能脱离段落所在位置空谈作用，要结合上下文说清衔接关系。'
                                : wenVariant === 'wen_ending_meaning_and_function'
                                  ? '结尾含义与作用题不能只答“点题”，要说明它如何深化主题或收束情感。'
                : '先回到原文找依据，再分析写法和效果，最后组织规范表达。',
      bullets:
        subject === 'shu'
          ? isLinearIntro
            ? [
                '先看图像向右走一格时，y 如何变化。',
                '再确认图像与 y 轴的交点位置。',
                '最后把图像观察和解析式中的斜率、截距对应起来。',
              ]
            : mathTopic === 'geometry'
              ? [
                  '先把已知条件和目标量对齐，判断最稳定的边角关系。',
                  '再决定是否需要作辅助线、构造全等或相似。',
                  '最后回到结论，检查每一步依据是否完整。',
                ]
              : mathTopic === 'equation'
                ? [
                    '先识别方程结构，判断能否因式分解、配方或公式法。',
                    '再按步骤变形求解，不要跳步。',
                    '最后把结果代回原式，检查是否漏根或增根。',
                  ]
                : mathTopic === 'linear'
                  ? [
                      '先看斜率决定的倾斜方向和变化快慢。',
                      '再看截距决定的起点位置。',
                      '最后把图像位置和解析式参数对应起来。',
                    ]
                  : [
                      '先看顶点、对称轴和开口方向。',
                      '再把这些图像信息回到顶点式或一般式参数上。',
                      '最后用代入或图像验证结论是否一致。',
                    ]
          : [
              ...(wenVariant === 'wen_rhetoric_appreciation'
                ? [
                    '先明确指出用了什么修辞手法，不要含糊表述。',
                    '再说明本体和喻体，或修辞具体落在什么对象上。',
                    '接着结合语境说明写出了什么特点、画面或状态。',
                    '最后点出情感、氛围或主旨指向。',
                  ]
                : wenVariant === 'wen_rhetoric_effect'
                  ? [
                      '先明确用了什么修辞，并说明它具体落在哪个对象、动作或画面上。',
                      '再结合关键词句分析这种修辞写出了什么特点或状态。',
                      '接着说明它如何增强语气、突出情感或营造氛围。',
                      '最后把修辞效果写成“对象 + 效果 + 情感/主旨”的完整表达。',
                    ]
                : wenVariant === 'wen_effect_analysis'
                  ? [
                      '先回到原文，明确这句话、段落或细节具体写了什么。',
                      '再分析它在内容表达上的作用，比如突出人物、营造氛围、推动情节。',
                      '如果题目涉及结构作用，再补充承上启下、照应、铺垫等层面。',
                      '最后回扣题干，把作用写成规范完整的一句话或两句话。',
                    ]
                  : wenVariant === 'wen_environment_effect'
                    ? [
                        '先找环境描写写了哪些景物、色彩、声音、天气或时空氛围。',
                        '再概括这些描写共同营造出的氛围和人物所处的情境特点。',
                        '联系上下文分析它对人物心情、情节推进或主题表达的作用。',
                        '最后按“景物特点 + 氛围 + 作用”组织成完整答案。',
                      ]
                  : wenVariant === 'wen_keyword_meaning'
                    ? [
                        '先看加点词的本义或常见义，确定它在字面层面写了什么。',
                        '再把词语放回原句和上下文，分析它在这里具体指向什么状态、情感或特点。',
                        '如果词语带有感情色彩、比喻色彩或象征意味，要把深层含义补出来。',
                        '最后按“本义/语境义 + 表达效果”组织成完整答案。',
                      ]
                  : wenVariant === 'wen_flashback_function'
                    ? [
                        '先明确插叙部分插入了什么往事、背景或补充信息。',
                        '再分析这些内容怎样帮助交代人物经历、解释前文情节或制造对照。',
                        '联系全文说明插叙对人物塑造、情节推进或主题表达的作用。',
                        '最后按“补充内容 + 情节作用 + 表达作用”组织成完整答案。',
                      ]
                  : wenVariant === 'wen_opening_function'
                    ? [
                        '先看开头写了什么内容，是写景、叙事、议论还是引用材料。',
                        '再结合开头位置分析它是否引出下文、设置悬念、奠定感情基调。',
                        '如果开头还塑造了人物或营造了氛围，要补上内容表达作用。',
                        '最后用“内容 + 结构 + 情感/主题”组织成完整答案。',
                      ]
                  : wenVariant === 'wen_mid_paragraph_function'
                    ? [
                        '先判断中间段前后分别写了什么，明确它夹在全文什么位置。',
                        '再分析它是否承接上文、为下文作铺垫、推动情节或转折层次。',
                        '如果这一段还有人物、氛围或主题上的表达作用，要一起补充。',
                        '最后用“承上 + 启下 + 内容作用”组织成完整答案。',
                      ]
                  : wenVariant === 'wen_summary_question'
                    ? [
                        '先按题干要求判断要概括的是内容、特点、原因还是层意。',
                        '再筛选原文中的关键信息，删除重复和枝节内容。',
                        '把同类信息合并压缩，换成自己的概括表达。',
                        '最后检查答案是否完整覆盖题干要求，且字数与口径都合适。',
                      ]
                    : wenVariant === 'wen_character_analysis'
                      ? [
                          '先找人物的言行、心理、细节或他人评价等关键信息。',
                          '再概括出人物的性格、品质或形象特点，避免空泛贴标签。',
                          '用“依据 + 特点”方式把每个形象特点落稳。',
                          '最后整合成完整答案，必要时概括人物形象的总体特征。',
                        ]
                      : wenVariant === 'wen_character_emotion_change'
                        ? [
                            '先按情节发展梳理人物情感变化经历了哪几个阶段。',
                            '再回到原文找出每一阶段对应的词句、事件或心理描写依据。',
                            '分析情感为什么会发生变化，变化背后和情节推进或主题有什么关系。',
                            '最后按“先……再……最后……”组织成有依据的完整答案。',
                          ]
                        : wenVariant === 'wen_character_image_change'
                          ? [
                              '先对照人物前后言行、态度或处事方式的明显差异。',
                              '再用原文事件、细节或经历解释人物为什么会发生变化。',
                              '概括这种变化体现了人物怎样的成长、转变或认识深化。',
                              '最后按“原来……后来……因为……所以……”组织成完整答案。',
                            ]
                        : wenVariant === 'wen_minor_character_function'
                          ? [
                              '先明确这个次要人物在文中出现了哪些言行、关系或事件。',
                              '再分析他（她）怎样陪衬主要人物，或从侧面突出主要人物特点。',
                              '结合情节判断这个人物是否起到推动情节、转换气氛或引发转折的作用。',
                              '最后回扣主题，说明次要人物对文章表达有什么帮助。',
                            ]
                        : wenVariant === 'wen_sentence_appreciation'
                          ? [
                              '先抓住句中的关键词、修辞、描写角度或句式特点。',
                              '再解释这句话具体写了什么，重点落在什么对象或画面上。',
                              '分析它怎样增强表达效果，比如突出特点、营造氛围、传达情感。',
                              '最后按“写法 + 内容 + 效果”组织成完整答案。',
                            ]
                      : wenVariant === 'wen_sentence_meaning'
                        ? [
                            '先解释句子在原文中的表层意思，避免脱离语境。',
                            '再抓关键词、修辞或意象，分析它暗含的深层意味。',
                            '联系上下文说明这句话与人物、情节或主旨的关系。',
                            '最后把句子含义写成“表层义 + 深层义”的完整表达。',
                          ]
                        : wenVariant === 'wen_theme_emotion'
                          ? [
                              '先概括文章主要写了什么，明确内容主线。',
                              '再抓反复出现的关键词、意象、事件或议论句，归纳情感线索。',
                              '判断作者借这些内容表达了什么情感态度或中心思想。',
                              '最后用“内容概括 + 情感/主旨”组织成完整答案。',
                            ]
                        : wenVariant === 'wen_scenery_appreciation'
                          ? [
                              '先找句中写了哪些景物、色彩、声音或动态变化。',
                              '再概括这些景物共同营造出的氛围、境界或画面特点。',
                              '联系上下文说明景物描写对人物心情、情节推进或主题表达的作用。',
                              '最后按“景物特点 + 氛围/情感 + 作用”组织成完整答案。',
                            ]
                          : wenVariant === 'wen_title_meaning'
                            ? [
                                '先解释标题在字面上指什么内容或对象。',
                                '再结合全文挖出标题的深层含义、象征意义或情感指向。',
                                '分析标题在吸引读者、概括内容、暗示主旨等方面的作用。',
                                '最后把“字面义 + 深层义 + 作用”整合成完整答案。',
                              ]
                            : wenVariant === 'wen_title_function'
                              ? [
                                  '先看标题点出了什么对象、事件或核心内容。',
                                  '再分析它是否设置悬念、吸引读者、激发阅读兴趣。',
                                  '结合全文判断它是否贯串线索、概括内容或暗示主题情感。',
                                  '最后按“内容概括 + 阅读效果 + 主旨作用”组织成完整答案。',
                                ]
                            : wenVariant === 'wen_clue_function'
                              ? [
                                  '先明确文章的线索是什么，是事物、事件、情感还是人物活动。',
                                  '再梳理这条线索怎样串联全文内容和情节层次。',
                                  '分析它对人物塑造、情感推进或主题表达的作用。',
                                  '最后用“贯串内容 + 结构作用 + 主题作用”组织成规范答案。',
                                ]
                              : wenVariant === 'wen_contrast_technique_effect'
                                ? [
                                    '先明确形成对比的双方分别是什么，不能只说“形成对比”。',
                                    '再说明双方在哪些方面形成反差，比如处境、态度、景象或命运。',
                                    '分析这种对比怎样突出人物特点、强化情感冲突或凸显主题。',
                                    '最后按“对照对象 + 对比效果 + 主题作用”组织成完整答案。',
                                  ]
                              : wenVariant === 'wen_writing_technique_appreciation'
                                ? [
                                    '先准确指出使用了什么写作手法，如对比、衬托、象征、欲扬先抑等。',
                                    '再结合原文说明这种手法具体落在什么内容或描写对象上。',
                                    '分析它如何突出人物、强化情感、制造波澜或凸显主题。',
                                    '最后用“手法 + 内容效果 + 主题作用”组织成完整答案。',
                                  ]
                                : wenVariant === 'wen_paragraph_structure_function'
                                  ? [
                                      '先判断这个段落在文章中的位置，是开头、中间还是结尾附近。',
                                      '再结合上下文说明它在承上启下、照应铺垫、推动情节等方面的结构作用。',
                                      '如果段落还有内容表达作用，要补充它对人物、情感或主题的影响。',
                                      '最后把“位置 + 结构作用 + 内容作用”组织成规范答案。',
                                    ]
                                  : wenVariant === 'wen_ending_meaning_and_function'
                                    ? [
                                        '先解释结尾句或结尾段表面写了什么内容。',
                                        '再结合全文挖出结尾的深层含义、象征意味或情感指向。',
                                        '分析它在照应前文、点题、升华主旨、引发思考等方面的作用。',
                                        '最后按“含义 + 作用 + 主旨情感”组织成完整答案。',
                                      ]
                  : [
                      '先判断题干到底在问手法、作用、情感还是结构。',
                      '再回到原文定位真正支撑答案的词句。',
                      '最后按“依据 + 分析 + 表达效果”组织成规范答案。',
                    ]),
            ],
      pitfalls:
        subject === 'shu'
          ? isLinearIntro
            ? ['只记公式，不把图像变化和参数关系对应起来。']
            : mathTopic === 'geometry'
              ? ['一上来就套结论，没有先确认图形中的稳定关系。']
              : mathTopic === 'equation'
                ? ['只顾着变形求解，没有回代验证，容易漏根或增根。']
                : mathTopic === 'linear'
                  ? ['只会看图，不会把斜率和截距翻译回解析式。']
                  : ['只记参数名称，没有把图像特征和参数作用连起来。']
          : [
              ...(wenVariant === 'wen_rhetoric_appreciation'
                ? [
                    '只写“生动形象”这类空话，没有说明写出了什么特点。',
                    '只指出修辞名称，没有结合原文语境分析效果。',
                  ]
                : wenVariant === 'wen_rhetoric_effect'
                  ? [
                      '只答修辞名称，没有把效果落实到具体内容和表达作用上。',
                      '只写“增强语气”，没有说明增强了什么情感或表达重点。',
                    ]
                : wenVariant === 'wen_effect_analysis'
                  ? [
                      '只写“有作用、很重要”这类空泛结论，没有说明具体作用是什么。',
                      '脱离原文空谈情感，没有贴住关键词句和上下文。',
                    ]
                  : wenVariant === 'wen_environment_effect'
                    ? [
                        '只写“渲染气氛”，没有说明具体是什么氛围、怎样影响人物或情节。',
                        '把环境描写当成单纯景色描写，没有联系上下文分析作用。',
                      ]
                  : wenVariant === 'wen_keyword_meaning'
                    ? [
                        '只写词典义，没有结合语境分析这个词在文中的具体意思。',
                        '只解释意思，没有说明这个词传达了怎样的情感色彩或表达效果。',
                      ]
                  : wenVariant === 'wen_flashback_function'
                    ? [
                        '只答“插叙起补充作用”，没有说清补充了哪些具体内容。',
                        '只看结构位置，没有联系人物塑造、情节发展或主题表达。',
                      ]
                  : wenVariant === 'wen_opening_function'
                    ? [
                        '只套“总领全文、开门见山”等术语，没有结合开头具体内容分析。',
                        '只答结构作用，没有说明开头营造了什么氛围或引出了什么内容。',
                      ]
                  : wenVariant === 'wen_mid_paragraph_function'
                    ? [
                        '只答“承上启下”，没有说清上承什么、下启什么。',
                        '忽略中间段本身的内容作用，只停留在结构术语层面。',
                      ]
                  : wenVariant === 'wen_summary_question'
                    ? [
                        '直接照抄原文句子，没有完成信息整合和概括。',
                        '只答到一半，遗漏题干要求的对象、原因或结果。',
                      ]
                    : wenVariant === 'wen_character_analysis'
                      ? [
                          '只写“善良、勇敢”这类标签，没有对应原文证据。',
                          '把人物一时的行为当成稳定形象，概括过度或失真。',
                        ]
                      : wenVariant === 'wen_character_emotion_change'
                        ? [
                            '只堆“高兴、难过、感动”这类情绪词，没有写变化过程和依据。',
                            '只写结果，不分析人物为何会产生这样的情感变化。',
                          ]
                        : wenVariant === 'wen_character_image_change'
                          ? [
                              '只答人物变好了或成熟了，没有写出前后差异和具体依据。',
                              '只看人物表面变化，没有分析造成变化的事件和原因。',
                            ]
                        : wenVariant === 'wen_minor_character_function'
                          ? [
                              '只答“衬托主要人物”，没有说明具体从哪一方面形成了衬托。',
                              '忽略次要人物自身承担的情节作用，只停留在人物关系层面。',
                            ]
                        : wenVariant === 'wen_sentence_appreciation'
                          ? [
                              '只说“生动形象”，没有分析具体写法和句子内容。',
                              '只解释句意，没有说明这句话带来的表达效果和情感指向。',
                            ]
                      : wenVariant === 'wen_sentence_meaning'
                        ? [
                            '只解释字面意思，没有挖出语境中的深层含义。',
                            '脱离上下文孤立分析句子，导致理解跑偏。',
                          ]
                        : wenVariant === 'wen_theme_emotion'
                          ? [
                              '只写一个情感词，没有概括文章围绕什么内容表达这种情感。',
                              '把局部情绪当成全文主旨，归纳范围过窄。',
                            ]
                        : wenVariant === 'wen_scenery_appreciation'
                          ? [
                              '只说“景色优美”，没有分析景物具体特点和氛围。',
                              '只写景不写作用，没有联系人物情感或主题表达。',
                            ]
                          : wenVariant === 'wen_title_meaning'
                            ? [
                                '只解释标题字面意思，没有挖出深层含义或象征意味。',
                                '只答标题有作用，却没说具体作用体现在哪里。',
                              ]
                            : wenVariant === 'wen_title_function'
                              ? [
                                  '只答“吸引读者”这类空话，没有结合标题具体内容说明。',
                                  '只说标题有作用，没有联系全文内容、线索或主旨。',
                                ]
                            : wenVariant === 'wen_clue_function'
                              ? [
                                  '只写“贯穿全文”，没有说明它怎样串联内容和结构。',
                                  '只答结构作用，没有联系人物情感或主题表达。',
                                ]
                              : wenVariant === 'wen_contrast_technique_effect'
                                ? [
                                    '只答“形成鲜明对比”，没有说明对比双方分别写了什么。',
                                    '只指出反差，没有说明这种反差服务了什么人物情感或主题。',
                                  ]
                              : wenVariant === 'wen_writing_technique_appreciation'
                                ? [
                                    '只报出手法名称，没有分析这种手法具体写出了什么。',
                                    '把修辞手法和写作手法混在一起，导致答题口径跑偏。',
                                  ]
                                : wenVariant === 'wen_paragraph_structure_function'
                                  ? [
                                      '不先判断段落位置，直接套“承上启下”等空泛术语。',
                                      '只答结构作用，没有结合段落具体内容说明作用落点。',
                                    ]
                                  : wenVariant === 'wen_ending_meaning_and_function'
                                    ? [
                                        '只解释字面内容，没有挖出结尾的深层含义和情感收束。',
                                        '只写“点明中心”，没有说明怎样照应前文或升华主旨。',
                                      ]
                  : [
                      '只写“生动形象”这类空泛结论，没有贴回原文依据。',
                      '只答作用，不交代写法和情感指向。',
                    ]),
            ],
      answerTemplate:
        subject === 'shu'
          ? isLinearIntro
            ? '先说明图像如何变化，再对应到斜率和截距，最后写出解析式或性质结论。'
            : mathTopic === 'geometry'
              ? '先根据……确定……关系，再由……推出……，最后得到……。'
              : mathTopic === 'equation'
                ? '先判断这是……类型方程，再用……方法求得……，最后代回验证……。'
                : mathTopic === 'linear'
                  ? '由图像可知斜率为……、截距为……，所以解析式/性质为……。'
                  : '由图像可知顶点/对称轴为……，所以参数……，进一步得到……。'
          : wenVariant === 'wen_rhetoric_appreciation'
            ? '运用了……修辞，把……比作/写成……，生动形象地写出了……的特点，表达了……的情感（或营造了……的氛围）。'
            : wenVariant === 'wen_rhetoric_effect'
              ? '运用了……修辞，突出写出了……，增强了……的表达效果，表达了……。'
            : wenVariant === 'wen_effect_analysis'
              ? '这句话（段）通过“……”这一内容，在内容上写出了……，在结构上起到了……作用，从而表达了……。'
              : wenVariant === 'wen_environment_effect'
                ? '环境描写通过写……的景象，营造了……的氛围，烘托了……的心情，并为……作了铺垫（或推动了……）。'
              : wenVariant === 'wen_keyword_meaning'
                ? '“……”本义是……，在文中指……，生动写出了……，表达了……。'
              : wenVariant === 'wen_flashback_function'
                ? '这里插叙了……内容，既补充交代了……，又为下文……作了铺垫（或推动了……），也更好地表现了……。'
              : wenVariant === 'wen_opening_function'
                ? '开头通过写……，既……，又……，为下文……作了铺垫（或设置了悬念），奠定了……的基调。'
              : wenVariant === 'wen_mid_paragraph_function'
                ? '中间这段既承接了上文……，又引出了下文……，还通过写……起到了……的作用。'
              : wenVariant === 'wen_summary_question'
                ? '文章（语段）主要写了……，概括表现出……（或概括为：……、……、……）。'
                : wenVariant === 'wen_character_analysis'
                  ? '从“……”这一言行/细节可以看出，人物具有……的特点（或塑造了……的人物形象）。'
                  : wenVariant === 'wen_character_emotion_change'
                    ? '人物情感先是……，后来变得……，最后……，这种变化是因为……。'
                  : wenVariant === 'wen_character_image_change'
                    ? '人物原来……，后来变得……，这一变化是因为……，体现了人物……。'
                  : wenVariant === 'wen_minor_character_function'
                    ? '次要人物……，既从侧面突出了主要人物……，又推动了……情节的发展，还表达了……。'
                  : wenVariant === 'wen_sentence_appreciation'
                    ? '这句话运用了……写法（或抓住“……”这一词句），写出了……，起到了……的表达效果。'
                  : wenVariant === 'wen_sentence_meaning'
                    ? '这句话表面写……，实际写出了……，表达了……（或暗示了……）。'
                    : wenVariant === 'wen_theme_emotion'
                      ? '文章通过写……，表达了……的情感（或揭示了……的主旨）。'
                    : wenVariant === 'wen_scenery_appreciation'
                      ? '这句景物描写写出了……的景象，营造了……的氛围，烘托了……的情感（或推动了……）。'
                      : wenVariant === 'wen_title_meaning'
                        ? '标题表面指……，深层含义是……，既概括了……，又暗示了……。'
                        : wenVariant === 'wen_title_function'
                          ? '标题点出……，既概括了……，又吸引读者关注……，还起到了……的作用。'
                        : wenVariant === 'wen_clue_function'
                          ? '……作为线索，贯串了全文内容，推动了……的发展，也更好地表现了……。'
                        : wenVariant === 'wen_contrast_technique_effect'
                          ? '作者把……与……进行对比，突出了……，更鲜明地表现了……。'
                      : wenVariant === 'wen_writing_technique_appreciation'
                        ? '运用了……写作手法，通过……内容，突出了……，更好地表现了……。'
                        : wenVariant === 'wen_paragraph_structure_function'
                          ? '该段位于……位置，结构上起到……作用，内容上写出了……，为下文……作了铺垫（或与上文……照应）。'
                          : wenVariant === 'wen_ending_meaning_and_function'
                            ? '结尾表面写……，实际表达了……，既照应了前文……，又起到了……的作用。'
                : '运用了……写法/修辞，通过“……”这一依据，写出了……的特点，表达了……的情感或主旨。',
      scenarios:
        subject === 'shu'
          ? isLinearIntro
            ? ['一次函数图像识别', '图像与解析式互推']
            : mathTopic === 'geometry'
              ? ['几何证明', '图形关系判断']
              : mathTopic === 'equation'
                ? ['一元二次方程求解', '根与结构判断']
                : mathTopic === 'linear'
                  ? ['一次函数图像分析', '斜率截距判断']
                  : ['二次函数图像分析', '参数与顶点关系']
          : wenVariant === 'wen_rhetoric_appreciation'
            ? ['比喻赏析题', '拟人赏析题', '修辞表达效果题']
            : wenVariant === 'wen_rhetoric_effect'
              ? ['修辞作用题', '修辞效果题', '修辞表达作用题']
            : wenVariant === 'wen_effect_analysis'
              ? ['句段作用题', '表达效果作用题', '结构作用题']
              : wenVariant === 'wen_environment_effect'
                ? ['环境描写作用题', '景物描写作用题', '环境描写效果题']
              : wenVariant === 'wen_keyword_meaning'
                ? ['词语含义题', '关键词含义题', '加点词理解题']
              : wenVariant === 'wen_flashback_function'
                ? ['插叙作用题', '插叙题', '插叙分析题']
              : wenVariant === 'wen_opening_function'
                ? ['开头作用题', '开头段作用题', '首段作用题']
              : wenVariant === 'wen_mid_paragraph_function'
                ? ['中间段作用题', '中段作用题', '文中段落作用题']
              : wenVariant === 'wen_summary_question'
                ? ['内容概括题', '层意概括题', '主旨概括题']
                : wenVariant === 'wen_character_analysis'
                  ? ['人物形象分析题', '人物性格概括题', '人物品质分析题']
                  : wenVariant === 'wen_character_emotion_change'
                    ? ['人物情感变化题', '情感变化题', '人物心理变化题']
                  : wenVariant === 'wen_character_image_change'
                    ? ['人物形象变化题', '人物变化题', '人物成长变化题']
                  : wenVariant === 'wen_minor_character_function'
                    ? ['次要人物作用题', '配角作用题', '次要人物分析题']
                  : wenVariant === 'wen_sentence_appreciation'
                    ? ['句子赏析题', '赏析句子题', '句子表达效果题']
                  : wenVariant === 'wen_sentence_meaning'
                    ? ['句子含义题', '句段含义题', '重要句理解题']
                    : wenVariant === 'wen_theme_emotion'
                      ? ['主旨题', '情感题', '中心思想题']
                  : wenVariant === 'wen_scenery_appreciation'
                    ? ['写景句赏析题', '景物描写赏析题', '景物句赏析题']
                    : wenVariant === 'wen_title_meaning'
                      ? ['标题含义题', '题目含义题', '标题妙处题']
                      : wenVariant === 'wen_title_function'
                        ? ['标题作用题', '题目作用题', '标题作用分析题']
                      : wenVariant === 'wen_clue_function'
                        ? ['线索作用题', '文章线索题', '情感线索分析题']
                        : wenVariant === 'wen_contrast_technique_effect'
                          ? ['对比手法作用题', '对比写法题', '对比作用题']
                        : wenVariant === 'wen_writing_technique_appreciation'
                          ? ['写作手法赏析题', '表现手法赏析题', '艺术手法分析题']
                          : wenVariant === 'wen_paragraph_structure_function'
                            ? ['段落结构作用题', '段落作用题', '中间段作用题']
                            : wenVariant === 'wen_ending_meaning_and_function'
                              ? ['结尾含义题', '结尾作用题', '结尾妙处题']
                : ['阅读理解作用题', '修辞赏析题', '表达效果分析题'],
      type:
        subject === 'shu'
          ? isLinearIntro || mathTopic === 'geometry'
            ? 'definition'
            : mathTopic === 'equation'
              ? 'theorem'
              : 'formula'
          : 'note',
      severity: 'medium',
      example:
        subject === 'shu'
          ? isLinearIntro
            ? '例如 y = 2x + 1，x 每增加 1，y 就增加 2；它和 y 轴交于 (0, 1)。'
            : mathTopic === 'geometry'
              ? '例如等腰三角形里，常常要先盯住底边中点、角平分线或对称关系。'
              : mathTopic === 'equation'
                ? '例如 x^2 - 5x + 6 = 0，先判断能否因式分解，再写成 (x-2)(x-3)=0。'
                : mathTopic === 'linear'
                  ? '例如 y = 2x + 1，斜率是 2，说明 x 每增加 1，y 增加 2。'
                  : '看到 f(x)=a(x-h)^2+k，要同时想到顶点(h,k)和对称轴 x=h。'
          : wenVariant === 'wen_rhetoric_appreciation'
            ? '如“月光如流水一般”，可答：运用了比喻，把月光比作流水，生动写出了月光的柔和流动感，营造了荷塘宁静的氛围。'
            : wenVariant === 'wen_rhetoric_effect'
              ? '如“风儿在耳边低语”，可答：运用了拟人修辞，写出了风的轻柔亲切，增强了画面的感染力。'
            : wenVariant === 'wen_effect_analysis'
              ? '如开头写“天色阴沉，风越刮越紧”，可答：内容上渲染压抑氛围，结构上为后文冲突作铺垫，也烘托人物紧张心情。'
              : wenVariant === 'wen_environment_effect'
                ? '如“北风卷着枯叶扑打窗棂”，可答：写出了环境的萧瑟冷清，营造压抑氛围，也烘托了人物不安的心情。'
              : wenVariant === 'wen_keyword_meaning'
                ? '如“他的心一下子沉了下去”，可答：“沉”本义是向下落，在文中写出人物心情骤然低落和沉重。'
              : wenVariant === 'wen_flashback_function'
                ? '如文中插叙童年旧事，可答：补充了人物成长经历，也为后文态度转变作铺垫，使人物形象更完整。'
              : wenVariant === 'wen_opening_function'
                ? '如开头先写暴雨将至，可答：既营造紧张压抑氛围，又为后文冲突爆发作铺垫，还能迅速引出故事。'
              : wenVariant === 'wen_mid_paragraph_function'
                ? '如中间段补写往事回忆，可答：既承接上文现实处境，又为下文情感转折作铺垫，还丰富了人物形象。'
              : wenVariant === 'wen_summary_question'
                ? '如概括人物形象，可先合并原文信息，再答“人物具有……、……的特点”。'
                : wenVariant === 'wen_character_analysis'
                  ? '如人物在困境中仍先顾及他人，可答：从这一细节可以看出人物善良、负责，塑造了一个有担当的形象。'
                  : wenVariant === 'wen_character_emotion_change'
                    ? '如人物先冷漠后愧疚再释然，可答：情感先疏离，再因真相揭开而愧疚，最后在和解中释然。'
                  : wenVariant === 'wen_character_image_change'
                    ? '如人物从懦弱退缩到敢于担当，可答：人物原来畏缩犹豫，后来勇敢担当，这一变化源于经历磨炼和责任唤醒。'
                  : wenVariant === 'wen_minor_character_function'
                    ? '如邻居阿婆多次出手相助，可答：这一人物既从侧面表现主人公处境艰难，也推动了后文情节发展，传递了人情温暖。'
                  : wenVariant === 'wen_sentence_appreciation'
                    ? '如“树叶沙沙作响，像在低声诉说”，可答：运用了拟人手法，写出了夜色中的静谧，也传达了细腻柔和的感受。'
                  : wenVariant === 'wen_sentence_meaning'
                    ? '如“他站在风里，像一棵沉默的树”，可答：表面写人物站立不动，深层写其内心沉重、隐忍和坚守。'
                    : wenVariant === 'wen_theme_emotion'
                      ? '如全文围绕故乡旧事展开，可答：文章通过回忆故乡人事，表达了对故乡的怀念与对淳朴人情的赞美。'
                    : wenVariant === 'wen_scenery_appreciation'
                      ? '如“暮色四合，远山苍茫”，可答：写出了傍晚景色的沉静苍茫，营造了寂寥氛围，也烘托了人物惆怅心情。'
                      : wenVariant === 'wen_title_meaning'
                        ? '如标题“灯火”，可答：表面指夜晚灯光，深层象征温暖与希望，也暗示了文章主旨。'
                        : wenVariant === 'wen_title_function'
                          ? '如标题“风筝”，可答：它既点出叙事对象，又串联起全文回忆，还能激发读者阅读兴趣。'
                        : wenVariant === 'wen_clue_function'
                          ? '如“风筝”作为线索，可答：它串联起童年回忆和情感变化，使文章结构更完整，也寄托了作者情思。'
                        : wenVariant === 'wen_contrast_technique_effect'
                          ? '如把旧日故乡与今日故乡作对比，可答：通过鲜明对比，突出了故乡变迁之大，也强化了作者的复杂感受。'
                        : wenVariant === 'wen_writing_technique_appreciation'
                          ? '如用对比写今昔故乡，可答：运用了对比手法，突出故乡变化之大，也强化了作者复杂的情感。'
                          : wenVariant === 'wen_paragraph_structure_function'
                            ? '如中间段插入旧事回忆，可答：结构上承上启下，既照应上文现实处境，也为下文情感爆发作铺垫。'
                            : wenVariant === 'wen_ending_meaning_and_function'
                              ? '如结尾写“灯还亮着”，可答：表面写灯光未灭，深层写希望仍在，既照应前文，又升华了主题。'
                : '写答案时不要只写感受，要写“依据 + 作用 + 情感/主旨”。',
      showIcon: true,
    },
    stepsPanel: {
      steps:
        subject === 'shu'
          ? [
              isLinearIntro
                ? { id: 'math-step-1', content: '先观察直线怎样随 x 的变化而变化。', status: 'completed' as const }
                : mathTopic === 'geometry'
                  ? { id: 'math-step-1', content: '先观察图形中最关键的边角关系。', status: 'completed' as const }
                  : mathTopic === 'equation'
                    ? { id: 'math-step-1', content: '先判断方程结构，再选求解方法。', status: 'completed' as const }
                    : mathTopic === 'linear'
                      ? { id: 'math-step-1', content: '先看斜率和截距分别控制什么。', status: 'completed' as const }
                      : { id: 'math-step-1', content: '先识别函数形式，锁定顶点和对称轴。', status: 'completed' as const },
              isLinearIntro
                ? { id: 'math-step-2', content: '再把斜率和截距与图像位置对应起来。', status: 'current' as const }
                : mathTopic === 'geometry'
                  ? { id: 'math-step-2', content: '再决定是否需要作辅助线或构造全等/相似。', status: 'current' as const }
                  : mathTopic === 'equation'
                    ? { id: 'math-step-2', content: '再按步骤变形求解，并随时检查有没有跳步。', status: 'current' as const }
                    : mathTopic === 'linear'
                      ? { id: 'math-step-2', content: '再把图像变化和解析式参数对应起来。', status: 'current' as const }
                      : { id: 'math-step-2', content: '再把图像观察和代数变形对应起来。', status: 'current' as const },
              isLinearIntro
                ? { id: 'math-step-3', content: '最后过渡到二次函数，比较直线和抛物线的区别。', status: 'pending' as const }
                : { id: 'math-step-3', content: '最后代入、回图或回结论验证，并沉淀通法。', status: 'pending' as const },
            ]
          : [
              { id: 'wen-step-1', content: '先判断题型和题干问法。', status: 'completed' },
              { id: 'wen-step-2', content: '再回到原文定位依据。', status: 'current' },
              { id: 'wen-step-3', content: '最后组织规范答案。', status: 'pending' },
            ],
      showNumbers: true,
      collapsible: false,
      highlightCurrentStep: true,
      allowReplay: false,
    },
  }
}

function extractNumericRange(
  value: unknown,
  fallback: readonly [number, number],
): readonly [number, number] {
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number'
  ) {
    return [value[0], value[1]]
  }

  return fallback
}

function extractPoint2D(
  value: unknown,
  fallback: { x: number; y: number },
): { x: number; y: number } {
  if (
    value &&
    typeof value === 'object' &&
    typeof (value as { x?: unknown }).x === 'number' &&
    typeof (value as { y?: unknown }).y === 'number'
  ) {
    return { x: (value as { x: number }).x, y: (value as { y: number }).y }
  }

  return fallback
}

function extractPointArray(
  value: unknown,
  fallback: Array<{ x: number; y: number }>,
): Array<{ x: number; y: number }> {
  const points = Array.isArray(value)
    ? value
        .filter(
          (point): point is { x: number; y: number } =>
            Boolean(point) &&
            typeof point === 'object' &&
            typeof (point as { x?: unknown }).x === 'number' &&
            typeof (point as { y?: unknown }).y === 'number',
        )
        .map((point) => ({ x: point.x, y: point.y }))
    : []

  return points.length > 0 ? points : fallback
}

function extractTriangleVertices(
  value: unknown,
): [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }] {
  const points = extractPointArray(value, [
    { x: -4, y: -1 },
    { x: 0, y: 4 },
    { x: 4, y: -1 },
  ])

  return [points[0]!, points[1]!, points[2]!]
}

function extractPreferredComponents(input: AskStreamRequest | FollowupRequest): NoteComponentType[] {
  const source = 'instruction' in input ? input.preferredComponents : input.options?.preferredComponents
  return Array.isArray(source)
    ? source.filter(
        (component, index): component is NoteComponentType =>
          typeof component === 'string' && source.indexOf(component) === index,
      )
    : []
}

function getEnabledNoteComponents(
  subject: Subject,
  preferredComponents: NoteComponentType[],
): NoteComponentType[] {
  const available = getAvailableTeachingComponents(subject)

  return preferredComponents.filter((component) => available.includes(component))
}

function getAvailableTeachingComponents(subject: Subject): NoteComponentType[] {
  return subject === 'shu'
    ? [
        'single_choice_question',
        'multiple_choice_question',
        'numeric_input_question',
        'formula_input_question',
        'drag_order_question',
        'equation_building_question',
        'fraction_building_question',
        'number_line_question',
        'graph_plotting_question',
        'geometry_construction_question',
        'free_response_question',
        'stepwise_solution_question',
        'function_plotter',
        'parameter_slider_group',
        'geometry_lab',
        'teaching_assist',
      ]
    : [
        'single_choice_question',
        'multiple_choice_question',
        'drag_order_question',
        'free_response_question',
        'stepwise_solution_question',
        'teaching_assist',
      ]
}

function resolveEnabledTeachingComponents(
  subject: Subject,
  preferredComponents: NoteComponentType[],
): NoteComponentType[] {
  const selected = getEnabledNoteComponents(subject, preferredComponents)
  return selected.length > 0 ? selected : getAvailableTeachingComponents(subject)
}

function buildClassroomComponentSkillPrompt(enabledComponents: NoteComponentType[]): string {
  const commonRules = [
    `当前启用组件：${enabledComponents.join('、')}`,
    '只能使用上面这些已启用组件；未启用组件即使适合也不要输出。',
    '统一编排要求：每个 stage 都要把组件当成可组合的教学技能，而不是单独孤立卡片。',
    '如果图像、公式、题目、知识卡之间存在强互补关系，要在同一个 stage 一起输出，让前端用主卡 + 网格辅助卡的方式排布。',
    'boardTitle 要像黑板标题，itemIds 顺序要体现主次关系，前面的 item 会优先占据主卡区域。',
  ]

  const skillMap: Record<NoteComponentType, string> = {
    single_choice_question:
      'Skill: single_choice_question。用于快速诊断、易错辨析、阶段检查。触发时机：需要低成本判断当前是否可以推进下一阶段。',
    multiple_choice_question:
      'Skill: multiple_choice_question。用于多条件辨析、易错组合判断。触发时机：需要同时检查多个条件是否成立。',
    numeric_input_question:
      'Skill: numeric_input_question。用于关键数值、结果或中间量检查。触发时机：重点在算对数值，而不是只会讲思路。',
    formula_input_question:
      'Skill: formula_input_question。用于方程整理、顶点式/一般式转换、表达式填写。触发时机：关键难点在代数表达是否真正写对。',
    drag_order_question:
      'Skill: drag_order_question。用于步骤排序、过程复盘。触发时机：学生容易把方法顺序搞乱。',
    equation_building_question:
      'Skill: equation_building_question。用于方程结构拼装。触发时机：重点在建立方程而不是数值代算。',
    fraction_building_question:
      'Skill: fraction_building_question。用于分数意义、约分和等值分数理解。触发时机：需要用构造方式理解分数结构。',
    number_line_question:
      'Skill: number_line_question。用于数轴、区间、不等式位置关系。触发时机：重点是范围和位置判断。',
    graph_plotting_question:
      'Skill: graph_plotting_question。用于把点、线、函数关系直接画出来。触发时机：需要通过作图验证理解。',
    geometry_construction_question:
      'Skill: geometry_construction_question。用于几何作图与构型验证。触发时机：需要学生亲手构造而不是只看图。',
    free_response_question:
      'Skill: free_response_question。用于一句到几句话解释理由、依据或方法。触发时机：需要学生说出为什么。',
    stepwise_solution_question:
      'Skill: stepwise_solution_question。用于分步作答与过程纠偏。触发时机：需要检查完整思路是否连贯。',
    function_plotter:
      'Skill: function_plotter。用于函数关系、变化趋势、图像比较、关键点观察。触发时机：题目核心依赖式图对应、顶点/零点/单调性/导数关系。',
    parameter_slider_group:
      'Skill: parameter_slider_group。用于参数连续变化、平移伸缩、原函数与导函数对比。触发时机：学生需要通过拖动参数理解规律；必须与 function_plotter 同 stage 联动出现。',
    geometry_lab:
      'Skill: geometry_lab。用于几何构型观察、拖点验证、中心与辅助线关系。触发时机：题目核心依赖图形关系，而不是纯代数推导。三角形用 triangle_lab，圆用 circle_lab，菱形/矩形/平行四边形/梯形/多边形用 polygon_lab。',
    teaching_assist:
      'Skill: teaching_assist。用于知识卡、步骤条、提示收束。触发时机：当前 stage 有 2 个以上知识点，或需要把观察路径压缩成可回放提示。',
  }

  const skills = enabledComponents.map((component) => skillMap[component]).filter(Boolean)

  return ['组件 Skills：', ...skills.map((item) => `- ${item}`), ...commonRules.map((item) => `- ${item}`)].join('\n')
}

function buildNoteModeComponentSchemas(
  subject: Subject,
  selectedComponents: NoteComponentType[],
): string {
  const schemas = selectedComponents.flatMap((component) => {
    switch (component) {
      case 'single_choice_question':
        return [
          `{"id":"string","kind":"single_choice_question","title":"string","prompt":"string","definition":{"id":"string","type":"single_choice_question","stem":"string","question":"string","options":[{"id":"string","label":"A","text":"string","hint":"string"},{"id":"string","label":"B","text":"string","hint":"string"},{"id":"string","label":"C","text":"string","hint":"string"},{"id":"string","label":"D","text":"string","hint":"string"}],"correctOptionId":"string","shuffleOptions":false,"displayMode":"list","feedback":"string","maxAttempts":2}}`,
        ]
      case 'multiple_choice_question':
        return [
          `{"id":"string","kind":"multiple_choice_question","title":"string","prompt":"string","definition":{"id":"string","type":"multiple_choice_question","stem":"string","question":"string","options":[{"id":"string","label":"A","text":"string"},{"id":"string","label":"B","text":"string"},{"id":"string","label":"C","text":"string"},{"id":"string","label":"D","text":"string"}],"correctOptionIds":["string","string"],"maxSelections":2,"shuffleOptions":false,"feedback":"string","maxAttempts":2}}`,
        ]
      case 'numeric_input_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"numeric_input_question","title":"string","prompt":"string","definition":{"id":"string","type":"numeric_input_question","stem":"string","blanks":["第1空","第2空"],"correctAnswers":["string","string"],"tolerance":0.01,"acceptEquivalent":true,"feedbackMode":"immediate","showUnits":false,"maxAttempts":2}}`,
            ]
          : []
      case 'formula_input_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"formula_input_question","title":"string","prompt":"string","definition":{"id":"string","type":"formula_input_question","stem":"string","expectedExpression":"string","equivalenceRules":["string"],"showStructureHint":true,"allowSymbolPalette":true,"maxAttempts":2}}`,
            ]
          : []
      case 'drag_order_question':
        return [
          `{"id":"string","kind":"drag_order_question","title":"string","prompt":"string","definition":{"id":"string","type":"drag_order_question","stem":"string","items":["string","string","string"],"correctOrder":["string","string","string"],"verticalList":true,"showNumbers":true,"lockedItems":[],"maxAttempts":2}}`,
        ]
      case 'equation_building_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"equation_building_question","title":"string","prompt":"string","definition":{"id":"string","type":"equation_building_question","stem":"string","template":"__ + __ = __","availableTokens":["x","+","2","=","5"],"targetSlots":["left-1","left-2","right-1"],"correctConstruction":"x+2=5","randomizeOrder":false,"showHints":true,"maxAttempts":2}}`,
            ]
          : []
      case 'fraction_building_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"fraction_building_question","title":"string","prompt":"string","definition":{"id":"string","type":"fraction_building_question","stem":"string","targetValue":"3/4","numerators":["1","2","3","4"],"denominators":["2","4","6","8"],"acceptEquivalent":true,"simplifyRequired":false,"showVisual":true,"maxAttempts":2}}`,
            ]
          : []
      case 'number_line_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"number_line_question","title":"string","prompt":"string","definition":{"id":"string","type":"number_line_question","stem":"string","numberLineConfig":{"range":[-5,5],"tickStep":1,"showTickLabels":true,"showArrows":true,"showZero":true,"snapToInteger":true,"showIntervals":true,"showDirectionHint":true},"expectedAnswer":[{"id":"p1","type":"point","value":2,"label":"A","endpointStyle":"closed"}],"referencePoints":[{"id":"p0","type":"point","value":0,"label":"0","endpointStyle":"closed"}],"tolerance":0.25,"showAnswerAfter":2,"maxAttempts":2}}`,
            ]
          : []
      case 'graph_plotting_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"graph_plotting_question","title":"string","prompt":"string","definition":{"id":"string","type":"graph_plotting_question","stem":"string","taskDescription":"string","graphConfig":{"showGrid":true,"showCoordinates":true,"showMeasurements":false,"snapToGrid":true,"snapToAngle":false,"allowConstruction":false,"allowDrag":true,"theme":"soft","width":520,"height":320},"expectedShapes":[{"id":"pt-1","type":"point","label":"A","position":{"x":2,"y":3},"color":"#2563eb"}],"allowFreehand":false,"snapRules":{"snapToGrid":true,"gridStep":1},"tolerance":0.25,"referencePoints":[],"maxAttempts":2}}`,
            ]
          : []
      case 'geometry_construction_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"geometry_construction_question","title":"string","prompt":"string","definition":{"id":"string","type":"geometry_construction_question","stem":"string","taskDescription":"string","initialElements":[{"id":"seg-ab","type":"segment"}],"allowedTools":["point","segment","circle"],"expectedConstruction":{"type":"perpendicular_bisector"},"showConstructionSteps":true,"maxAttempts":2}}`,
            ]
          : []
      case 'free_response_question':
        return [
          `{"id":"string","kind":"free_response_question","title":"string","prompt":"string","definition":{"id":"string","type":"free_response_question","stem":"string","prompt":"string","placeholder":"string","maxLength":180,"useMathTokens":false,"expectedKeywords":["string","string"],"rubric":["说清依据","说明方法"],"autosave":true,"maxAttempts":2}}`,
        ]
      case 'stepwise_solution_question':
        return [
          `{"id":"string","kind":"stepwise_solution_question","title":"string","prompt":"string","definition":{"id":"string","type":"stepwise_solution_question","stem":"string","steps":[{"id":"step-1","prompt":"string","expectedAnswer":"string","hint":"string"},{"id":"step-2","prompt":"string","expectedAnswer":"string","hint":"string"}],"validationPerStep":true,"allowBacktrack":true,"showStepHints":true,"showStepScore":false,"maxAttempts":2}}`,
        ]
      case 'function_plotter':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"function_plotter","title":"string","prompt":"string","config":{"functions":[{"id":"string","expr":"string","color":"#2563eb","lineWidth":3,"lineStyle":"solid","visible":true,"label":"string"}],"xRange":[-6,6],"yRange":[-6,8],"showGrid":true,"showLegend":true,"showIntercepts":true,"showVertex":true,"showVertexCoordinates":true,"showAxisOfSymmetry":true,"showRoots":true,"showSamplePoints":false,"sampleDensity":12,"showDomainMask":false,"showRangeHint":true,"interactivePoints":[],"linkedSliders":[],"referenceLines":[],"shadedRegions":[],"comparison":null}}`,
            ]
          : []
      case 'parameter_slider_group':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"parameter_slider_group","title":"string","prompt":"string","config":{"sliders":[{"id":"a","label":"参数 a","value":1,"hint":"调节开口方向或伸缩","locked":false},{"id":"h","label":"参数 h","value":0,"hint":"调节横向位置","locked":false}],"min":-5,"max":5,"step":0.5,"defaultValue":0,"showValue":true,"formatValue":"0.0","layout":"horizontal","bindTargets":["f"]}}`,
            ]
          : []
      case 'geometry_lab':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"geometry_lab","title":"string","prompt":"string","variant":"polygon_lab","config":{"polygonType":"quadrilateral","vertices":[{"x":-4,"y":0},{"x":0,"y":3},{"x":4,"y":0},{"x":0,"y":-3}],"showInteriorAngles":true,"showExteriorAngles":false,"showDiagonals":true,"showArea":true,"allowVertexDrag":true,"title":"string"}}`,
            ]
          : []
      case 'teaching_assist':
        return [
          `{"id":"string","kind":"teaching_assist","title":"string","prompt":"string","knowledgeCard":{"title":"string","content":"string","summary":"string","bullets":["string"],"pitfalls":["string"],"answerTemplate":"string","scenarios":["string"],"type":"definition","severity":"medium","example":"string","showIcon":true},"stepsPanel":{"steps":[{"id":"string","content":"string","status":"current"}],"showNumbers":true,"collapsible":false,"highlightCurrentStep":true,"allowReplay":false}}`,
        ]
      default:
        return []
    }
  })

  return schemas.length > 0 ? `\n    ${schemas.join(',\n    ')},` : ''
}

function buildNoteModeComponentRules(
  subject: Subject,
  selectedComponents: NoteComponentType[],
): string {
  const rules = selectedComponents.flatMap((component) => {
    switch (component) {
      case 'single_choice_question':
        return [
          subject === 'shu'
            ? '当前是笔记模式，且已选择 single_choice_question。只有当本次内容里存在一个明显易混淆点时，才返回 1 个单选自测；如果正文已经足够紧凑，不要硬加。'
            : '当前是笔记模式，且已选择 single_choice_question。只有当本次内容里确实需要快速检查依据或方法时，才返回 1 个单选自测。',
        ]
      case 'multiple_choice_question':
        return ['已选择 multiple_choice_question。仅当学生需要同时辨析多个条件、易错项或多个成立结论时，再返回 1 个多选题。']
      case 'numeric_input_question':
        return subject === 'shu'
          ? ['已选择 numeric_input_question。只有关键难点落在计算结果、关键数值或中间量判断上时，才返回 1 个数字填空题。']
          : []
      case 'formula_input_question':
        return subject === 'shu'
          ? ['已选择 formula_input_question。仅当本题的关键难点就是公式变形、方程整理或代数表达时，再返回 1 个公式作答组件。']
          : []
      case 'drag_order_question':
        return ['已选择 drag_order_question。只有步骤顺序本身会影响理解或答案组织时，才返回 1 个排序题。']
      case 'equation_building_question':
        return subject === 'shu'
          ? ['已选择 equation_building_question。只有学生需要通过拼装结构来真正理解方程组成时，再返回 1 个方程拼装组件。']
          : []
      case 'fraction_building_question':
        return subject === 'shu'
          ? ['已选择 fraction_building_question。只有目标分数、等值分数或约分本身是核心难点时，再返回 1 个分数拼装组件。']
          : []
      case 'number_line_question':
        return subject === 'shu'
          ? ['已选择 number_line_question。仅当题目涉及数轴、区间、不等式或范围理解时，再返回 1 个数轴作答组件。']
          : []
      case 'graph_plotting_question':
        return subject === 'shu'
          ? ['已选择 graph_plotting_question。只有让学生自己画点、线、图像确实能提升理解时，再返回 1 个图像作答组件。']
          : []
      case 'geometry_construction_question':
        return subject === 'shu'
          ? ['已选择 geometry_construction_question。只有题目确实需要尺规作图、构造轨迹或几何构型搭建时，再返回 1 个几何作图组件。']
          : []
      case 'free_response_question':
        return ['已选择 free_response_question。只有学生确实需要用一句到几句话解释依据、方法或反思时，再返回 1 个简答题。']
      case 'stepwise_solution_question':
        return ['已选择 stepwise_solution_question。仅当完整过程需要拆步检查、而正文又不适合全部平铺时，再返回 1 个分步作答组件。']
      case 'function_plotter':
        return subject === 'shu'
          ? ['已选择 function_plotter。只有函数图像能明显帮助理解时，再返回 1 个函数图板组件。']
          : []
      case 'parameter_slider_group':
        return subject === 'shu'
          ? ['已选择 parameter_slider_group。只有参数连续变化本身就是核心理解点时，再返回 1 个滑块组件；不要孤立生成没有观察目标的滑块。']
          : []
      case 'geometry_lab':
        return subject === 'shu'
          ? [
              '已选择 geometry_lab。仅当题目本身涉及明显几何构型或性质观察时，再返回 1 个几何实验组件；不要勉强生成。若题目是菱形、矩形、平行四边形、梯形或一般四边形，必须用 polygon_lab，不要退回 triangle_lab。',
            ]
          : []
      case 'teaching_assist':
        return ['已选择 teaching_assist。若正文较长或方法点较多，可返回 1 个教学提示组件帮助收束；若正文已经足够清楚，则可以省略。']
      default:
        return []
    }
  })

  return rules.length > 0
    ? `\n补充组件要求：\n- 所有组件都只是可选增强，不是必选清单。先把正文讲清楚，再决定是否真的需要插入组件。\n${rules
        .map((rule) => `- ${rule}`)
        .join('\n')}`
    : ''
}

function extractTeachingMode(input: AskStreamRequest | FollowupRequest): TeachingMode | undefined {
  if ('instruction' in input) {
    return input.teachingMode
  }

  return input.options?.teachingMode
}

function shouldIncludeMindMap(input: AskStreamRequest | FollowupRequest) {
  if ('instruction' in input) {
    return input.instruction.includes('导图') || input.instruction.includes('结构')
  }

  return Boolean(input.options?.preferMindMap) || input.question.includes('导图') || input.question.includes('结构')
}

function getDefinitionSource(source: Record<string, unknown>): Record<string, unknown> {
  return source.definition && typeof source.definition === 'object'
    ? (source.definition as Record<string, unknown>)
    : source
}

function pickFirstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }

  return undefined
}

function pickStringList(...values: unknown[]): string[] | undefined {
  for (const value of values) {
    if (!Array.isArray(value)) {
      continue
    }

    const normalized = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean)

    if (normalized.length > 0) {
      return normalized
    }
  }

  return undefined
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : []
}

function toObjectArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> => typeof item === 'object' && item !== null,
      )
    : []
}

function extractStringOrNumberArray(value: unknown): Array<string | number> {
  return Array.isArray(value)
    ? value.filter((item): item is string | number => typeof item === 'string' || typeof item === 'number')
    : []
}

function extractUnknownObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function extractUnknownObjectArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
      )
    : []
}

function extractRubricItems(
  value: unknown,
): FreeResponseQuestionContentItem['definition']['rubric'] {
  if (!Array.isArray(value)) {
    return []
  }

  const items: Array<
    string | { id: string; description: string; keywords?: readonly string[]; score?: number }
  > = []

  value.forEach((item, index) => {
    if (typeof item === 'string' && item.trim()) {
      items.push(item)
      return
    }

    if (item && typeof item === 'object') {
      const criterion = item as Record<string, unknown>
      const description = pickFirstString(criterion.description, criterion.text, criterion.label)
      if (!description) {
        return
      }

      items.push({
        id: pickFirstString(criterion.id) || `rubric-${index + 1}`,
        description,
        keywords: toStringArray(criterion.keywords),
        score: typeof criterion.score === 'number' ? criterion.score : undefined,
      })
    }
  })

  return items
}

function extractStepwiseSolutionSteps(
  value: unknown,
): StepwiseSolutionQuestionContentItem['definition']['steps'] {
  if (!Array.isArray(value)) {
    return []
  }

  const items: Array<
    string | { id: string; prompt: string; expectedAnswer?: string; keywords?: readonly string[]; hint?: string; score?: number }
  > = []

  value.forEach((step, index) => {
    if (typeof step === 'string' && step.trim()) {
      items.push(step)
      return
    }

    if (step && typeof step === 'object') {
      const stepRecord = step as Record<string, unknown>
      const prompt = pickFirstString(stepRecord.prompt, stepRecord.title, stepRecord.content)
      if (!prompt) {
        return
      }

      items.push({
        id: pickFirstString(stepRecord.id) || `step-${index + 1}`,
        prompt,
        expectedAnswer: pickFirstString(stepRecord.expectedAnswer),
        keywords: toStringArray(stepRecord.keywords),
        hint: pickFirstString(stepRecord.hint),
        score: typeof stepRecord.score === 'number' ? stepRecord.score : undefined,
      })
    }
  })

  return items
}

function isGeoGebraValidation(
  value: unknown,
): value is NonNullable<GeoGebraContentItem['validation']> {
  if (!value || typeof value !== 'object') {
    return false
  }

  const validation = value as Record<string, unknown>
  return typeof validation.status === 'string' && typeof validation.attempts === 'number'
}
