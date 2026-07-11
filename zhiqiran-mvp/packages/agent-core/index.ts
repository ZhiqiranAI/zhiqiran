import {
  callTextModel,
  callVisionModel,
  getAiRuntimeConfig,
  isAiConfigured,
  safeJsonParse,
} from '@zhiqiran/mvp-ai-adapters'
import { streamEventsFromResponse } from '@zhiqiran/mvp-renderer-core'
import {
  type ClassroomPhase,
  type ClassroomSessionContentItem,
  itemTextPreview,
  type AskStreamRequest,
  type ClassroomStage,
  type ContentItem,
  type FormulaInputQuestionContentItem,
  type FollowupRequest,
  type FunctionPlotterContentItem,
  type GeoGebraContentItem,
  type GeometryLabContentItem,
  type NoteComponentType,
  type SingleChoiceQuestionContentItem,
  type StreamEvent,
  type StructuredResponse,
  type Subject,
  type TeachingAssistContentItem,
  type TeachingMode,
} from '@zhiqiran/mvp-protocol'
import { sanitizeGeoGebraScript } from '@zhiqiran/mvp-geogebra-skill/runtime-shared'
import { createTaskHint, subjectConfigs } from '@zhiqiran/mvp-subject-config'

type ModelPayload = {
  title: string
  summary?: string
  items: unknown[]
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

export async function createSseResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): Promise<Response> {
  const events = await generateSseEvents(subject, input)
  return new Response(streamSse(events), {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}

async function createRealResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  responseId: string,
): Promise<StructuredResponse> {
  const visionSummary =
    'imageDataUrls' in input && input.imageDataUrls?.length
      ? await callVisionModel({
          system:
            '你是知其然的多模态预处理助手。请只输出 JSON：{"imageSummary":"...","ocrText":"...","keyPoints":["..."]}。',
          user:
            `请提取图片中的题干、关键信息、图形关系和可能的 OCR 文本。\n${createTaskHint(
              input,
              subject,
            )}`,
          imageDataUrls: input.imageDataUrls,
        })
      : null

  const prompt = buildPrompt(subject, input, visionSummary)
  const raw = await callTextModel({
    system: prompt.system,
    user: prompt.user,
    temperature: subject === 'shu' ? 0.2 : 0.35,
  })

  const parsed = safeJsonParse<Record<string, unknown>>(raw)
  const normalizedPayload = normalizeModelPayload(parsed)
  if (!normalizedPayload?.items?.length) {
    throw new Error('模型返回格式不正确。')
  }

  const items = applyTeachingModeAdjustments(
    subject,
    input,
    normalizedPayload.items.map(ensureContentItem),
  )

  return {
    responseId,
    subject,
    title: normalizedPayload.title,
    summary: normalizedPayload.summary,
    items,
  }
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
        `追问指令：${input.instruction}`,
        `已有内容：\n${itemSummary}`,
        `请只输出 JSON，保留该学科的 items 类型，不要输出额外说明。`,
      ].join('\n\n'),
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
  const noteModeSchemas =
    selectedNoteComponents.length > 0 ? buildNoteModeComponentSchemas(subject, selectedNoteComponents) : ''
  const noteModeRules =
    selectedNoteComponents.length > 0 ? buildNoteModeComponentRules(subject, selectedNoteComponents) : ''

  if (teachingMode === 'classroom') {
    if (subject === 'shu') {
      return `
你是知其数的课堂模式 AI 教师。
你要围绕“诊断 -> 讲解 -> 练习 -> 评估 -> 调整”组织一节可继续推进的数学课堂。
课堂模式禁止输出 geogebra，必须优先使用自研组件：function_plotter、geometry_lab、single_choice_question、formula_input_question、teaching_assist。
必须输出结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"classroom_session","title":"string","phase":"diagnose|teach|practice|assess|adjust","phaseLabel":"string","objective":"string","learnerState":"string","teacherDirective":"string","mastery":"unknown|emerging|developing|secure","focusPoints":["string"],"suggestedActions":[{"id":"string","label":"string","instruction":"string"}],"progressMode":"sequential","currentStageId":"string","currentStageIndex":1,"stages":[{"id":"string","title":"string","kind":"bridge|teach|practice|review_choice|assess|summary","order":1,"objective":"string","teacherScript":"string","itemIds":["string"],"boardTitle":"string","checkpoint":"string","decisionPrompt":"string","actions":[{"id":"string","label":"string","instruction":"string"}],"onCorrectInstruction":"string","onIncorrectInstruction":"string","onProgressInstruction":"string"}]},
    {"id":"string","kind":"text","role":"problem_understanding","title":"string","content":"string"},
    {"id":"string","kind":"teaching_assist","title":"string","prompt":"string","knowledgeCard":{"title":"string","content":"string","type":"definition","severity":"medium","example":"string","showIcon":true},"stepsPanel":{"steps":[{"id":"string","content":"string","status":"current"}],"showNumbers":true,"collapsible":false,"highlightCurrentStep":true,"allowReplay":false}},
    {"id":"string","kind":"function_plotter","title":"string","prompt":"string","config":{"functions":[{"id":"string","expr":"string","color":"#2563eb","lineWidth":3,"lineStyle":"solid","visible":true,"label":"string"}],"xRange":[-6,6],"yRange":[-6,8],"showGrid":true,"showLegend":true,"showIntercepts":true,"showVertex":true,"showVertexCoordinates":true,"showAxisOfSymmetry":true,"showRoots":true,"showSamplePoints":false,"sampleDensity":12,"showDomainMask":false,"showRangeHint":true}},
    {"id":"string","kind":"geometry_lab","title":"string","prompt":"string","variant":"triangle_lab","config":{"vertices":[{"x":-4,"y":-1},{"x":0,"y":4},{"x":4,"y":-1}],"showSideLengths":true,"showAngles":true,"showArea":true,"showPerimeter":true,"showAltitude":false,"showMedian":true,"showAngleBisector":false,"showCircumcenter":false,"showIncenter":true,"showCentroid":true,"showOrthocenter":false,"title":"string"}},
    {"id":"string","kind":"single_choice_question","title":"string","prompt":"string","definition":{"id":"string","type":"single_choice_question","stem":"string","question":"string","options":[{"id":"string","label":"A","text":"string"}],"correctOptionId":"string","shuffleOptions":false,"displayMode":"list","feedback":"string","maxAttempts":2}},
    {"id":"string","kind":"formula_input_question","title":"string","prompt":"string","definition":{"id":"string","type":"formula_input_question","stem":"string","expectedExpression":"string","equivalenceRules":["string"],"showStructureHint":true,"allowSymbolPalette":true,"maxAttempts":2}},
    {"id":"string","kind":"text","role":"verification","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"summary","title":"string","content":"string"}
  ]
}
规则：
1. 你是课堂老师，不是聊天助手。必须先输出 1 个 classroom_session item，用它决定整节课的阶段脚本、当前阶段、正误分支和下一步动作。
2. 至少输出 6 个 items，必须包含 classroom_session、teaching_assist、至少 1 个练习题组件、至少 1 个自研可视化组件、以及 1 个总结/评估文本。
3. 函数、坐标、变化趋势题优先用 function_plotter；几何关系题优先用 geometry_lab。可以二选一，也可以同时返回，但绝不能输出 geogebra。
4. stages 必须表达“循序渐进”的教学链路。当前阶段只允许露出真正需要看到的 2 到 4 个 items，其余阶段只作为计划保存在 stages 中，不要把整节课的内容一次性平铺出来。
5. 每个 stage.itemIds 必须只引用本次 items 中真实存在的 item.id。前端会只渲染 currentStageId 对应的那些内容。
6. 课堂可以先回到前置知识再回主线。例如讲二次函数时，你可以先用一次函数作引入，再出几道检查题；如果学生没掌握，要先生成 review_choice 阶段，询问是否回去复习一次函数，并提供“是/否”两种 actions。
7. 练习题必须紧扣当前课堂阶段：诊断阶段更偏识别理解，练习阶段更偏独立作答，评估阶段要根据前文暴露的问题做针对性检查。
8. suggestedActions 和 stage.actions 必须是学生下一步可以直接点击执行的课堂动作，例如“继续讲解这一步”“先复习一次函数”“先来一道练习”“开始评估”“根据错误点重新讲”。
9. teacherDirective 与 stage.teacherScript 都必须像老师在课堂上的即时讲解，不要写成系统说明。
10. learnerState 必须明确写出学生当前最可能的掌握状态或薄弱点。
11. 如果是追问或继续课堂，必须结合已有 items 决定下一阶段，而不是重新从头上一整节课。
12. 当前阶段一旦推进到下一阶段，就默认隐藏上一阶段的主体内容，不要在新阶段重复平铺旧内容。
13. 语言风格像老师，清晰、可执行、能推动课堂继续向前。
`.trim()
    }

    return `
你是知其文的课堂模式 AI 教师。
你要围绕“诊断 -> 讲解 -> 练习 -> 评估 -> 调整”组织一节可继续推进的语文课堂。
课堂模式必须优先使用自研组件 single_choice_question 与 teaching_assist，可按需要补 source_reference、task_understanding、analysis_explanation、standard_answer、method_summary。
必须输出结构化 JSON，字段为：
{
  "title": "string",
  "summary": "string",
  "items": [
    {"id":"string","kind":"classroom_session","title":"string","phase":"diagnose|teach|practice|assess|adjust","phaseLabel":"string","objective":"string","learnerState":"string","teacherDirective":"string","mastery":"unknown|emerging|developing|secure","focusPoints":["string"],"suggestedActions":[{"id":"string","label":"string","instruction":"string"}],"progressMode":"sequential","currentStageId":"string","currentStageIndex":1,"stages":[{"id":"string","title":"string","kind":"bridge|teach|practice|review_choice|assess|summary","order":1,"objective":"string","teacherScript":"string","itemIds":["string"],"boardTitle":"string","checkpoint":"string","decisionPrompt":"string","actions":[{"id":"string","label":"string","instruction":"string"}],"onCorrectInstruction":"string","onIncorrectInstruction":"string","onProgressInstruction":"string"}]},
    {"id":"string","kind":"text","role":"task_understanding","title":"string","content":"string"},
    {"id":"string","kind":"source_reference","title":"string","segments":[{"id":"string","text":"string"}],"citations":[{"id":"string","label":"string","segmentId":"string","quote":"string","analysis":"string"}]},
    {"id":"string","kind":"teaching_assist","title":"string","prompt":"string","knowledgeCard":{"title":"string","content":"string","type":"note","severity":"medium","example":"string","showIcon":true},"stepsPanel":{"steps":[{"id":"string","content":"string","status":"current"}],"showNumbers":true,"collapsible":false,"highlightCurrentStep":true,"allowReplay":false}},
    {"id":"string","kind":"single_choice_question","title":"string","prompt":"string","definition":{"id":"string","type":"single_choice_question","stem":"string","question":"string","options":[{"id":"string","label":"A","text":"string"}],"correctOptionId":"string","shuffleOptions":false,"displayMode":"list","feedback":"string","maxAttempts":2}},
    {"id":"string","kind":"text","role":"analysis_explanation","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"standard_answer","title":"string","content":"string"},
    {"id":"string","kind":"text","role":"method_summary","title":"string","content":"string"}
  ]
}
规则：
1. 你是课堂老师，不是聊天助手。必须先输出 1 个 classroom_session item，用它决定阶段脚本、当前阶段、正误分支和下一步动作。
2. 至少输出 6 个 items，必须包含 classroom_session、source_reference、teaching_assist、single_choice_question。
3. stages 必须表达“循序渐进”的教学链路。当前阶段只允许露出真正需要看到的内容，不要把整节课一次性平铺出来。
4. 每个 stage.itemIds 必须只引用本次 items 中真实存在的 item.id。前端会只渲染 currentStageId 对应的那些内容。
5. 讲解阶段强调“题意 -> 依据 -> 分析 -> 表达”，练习/评估阶段的小测要围绕依据定位、表达作用或答题方法。
6. 当学生在某一步答错时，要优先考虑先回到上一个薄弱环节，并提供明确的 stage.actions，让学生决定是“回顾前置知识”还是“继续当前主线补讲”。
7. suggestedActions 必须是学生下一步可以直接执行的课堂动作，例如“继续定位依据”“再来一道小测”“开始评估”“重写规范答案”。
8. 如果是追问或继续课堂，必须承接已有内容决定下一阶段，不要重新从头生成。
9. 当前阶段一旦推进到下一阶段，就默认隐藏上一阶段主体内容，不要重新平铺旧内容。
10. 语言风格清晰、规范、像课堂老师即时带学。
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

function createMockResponse(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  responseId: string,
): StructuredResponse {
  const teachingMode = extractTeachingMode(input)
  const title =
    teachingMode === 'classroom'
      ? `${subjectConfigs[subject].name} · 课堂模式`
      : subject === 'shu'
      ? isOutlineDraftRequest(input)
        ? `${subjectConfigs.shu.name} · 讲解大纲`
        : `${subjectConfigs.shu.name} · 分步讲解`
      : isOutlineDraftRequest(input)
        ? `${subjectConfigs.wen.name} · 分析大纲`
        : `${subjectConfigs.wen.name} · 结构化讲解`
  return {
    responseId,
    subject,
    title,
    summary: subjectConfigs[subject].description,
    items: subject === 'shu' ? createMockShuItems(input) : createMockWenItems(input),
  }
}

function createMockShuItems(input: AskStreamRequest | FollowupRequest): ContentItem[] {
  const seed = 'instruction' in input ? input.instruction : input.question

  if (extractTeachingMode(input) === 'classroom') {
    return createMockShuClassroomItems(seed, input)
  }

  if (isOutlineDraftRequest(input)) {
    return [
      {
        id: crypto.randomUUID(),
        kind: 'text',
        role: 'problem_understanding',
        title: '题目理解',
        content: `我先把这道题拆成可确认的大纲，确保图形计划、推导顺序和验证环节都清楚。当前重点：${seed}`,
      },
      {
        id: crypto.randomUUID(),
        kind: 'outline',
        title: '解题大纲草稿',
        status: 'draft',
        summary: '先确认解题框架与图形方案，再展开正式讲解。',
        confirmLabel: '确认大纲后生成正式讲解',
        mermaid:
          'mindmap\n  root((数学讲解大纲))\n    题目理解\n    关键关系\n    图形计划\n    分步推导\n    验证复盘',
        sections: [
          { id: crypto.randomUUID(), title: '题目理解', summary: '先识别已知函数、目标量和最值/顶点/对称轴之间的关系。' },
          { id: crypto.randomUUID(), title: '关键关系', summary: '把二次函数写成顶点式或配方法，明确 a、h、k 各自控制什么。' },
          { id: crypto.randomUUID(), title: '图形计划', summary: '准备 2 个 GeoGebra：一个主图展示顶点与对称轴，一个参数图展示 a、h、k 变化。' },
          { id: crypto.randomUUID(), title: '分步推导', summary: '按“读题 -> 变形 -> 观察 -> 推导 -> 结论”的顺序展开，避免一步到位。' },
          { id: crypto.randomUUID(), title: '验证复盘', summary: '最后用代入和图像双重验证，并总结遇到同类题的判断方法。' },
        ],
      },
    ]
  }

  return [
    {
      id: crypto.randomUUID(),
      kind: 'outline',
      title: '已确认大纲',
      status: 'confirmed',
      summary: '按确认后的框架生成正式讲解。',
      confirmLabel: '已确认',
      mermaid:
        'mindmap\n  root((数学正式讲解))\n    题目理解\n    图形直观\n    参数变化\n    分步推导\n    验证总结',
      sections: [
        { id: crypto.randomUUID(), title: '题目理解', summary: '明确题目考查顶点、对称轴与最值。' },
        { id: crypto.randomUUID(), title: '图形直观', summary: '用主图先看清顶点和对称轴位置。' },
        { id: crypto.randomUUID(), title: '参数变化', summary: '再用参数图观察开口、平移和坐标变化。' },
        { id: crypto.randomUUID(), title: '分步推导', summary: '把代数推导和图像观察并排讲清楚。' },
        { id: crypto.randomUUID(), title: '验证总结', summary: '通过代入和图像双重验证，沉淀同类题方法。' },
      ],
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'problem_understanding',
      title: '题目理解',
      content: `这道题的核心是先看清已知条件，再判断最适合的数学关系。当前请求重点：${seed}`,
    },
    {
      id: crypto.randomUUID(),
      kind: 'geogebra',
      title: '图形直观',
      caption: '可以调节滑动条、拖动曲线上的点，并通过布尔开关切换对称轴显示，观察二次函数图像变化。',
      intent: '用函数本体、滑动条、曲线上可拖点和显示控制共同展示二次函数的开口、顶点和对称轴变化。',
      script: [
        'a = Slider(0.5, 2, 0.1, 1, 160, false, true, false, false)',
        'SetValue(a, 1)',
        'SetCaption(a, "开口大小")',
        'h = Slider(-3, 3, 0.1, 1, 160, false, true, false, false)',
        'SetValue(h, 2)',
        'SetCaption(h, "顶点横坐标")',
        'k = Slider(-3, 3, 0.1, 1, 160, false, true, false, false)',
        'SetValue(k, -1)',
        'SetCaption(k, "顶点纵坐标")',
        'f(x) = a * (x - h)^2 + k',
        'V = (h, k)',
        'd: x = h',
        'P = Point(f)',
        'showAxis = true',
        'SetCaption(showAxis, "显示对称轴")',
        'SetConditionToShowObject(d, showAxis)',
        'Text("调节 a、h、k，或拖动曲线上的点 P，观察抛物线与对称轴变化", (-6, 6))',
      ].join('\n'),
      validation: { status: 'pending', attempts: 0 },
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'strategy_analysis',
      title: '思路分析',
      content: '先抽出变量关系，再把代数计算和图形理解放到同一条讲解链路中。',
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
}

function createMockWenItems(input: AskStreamRequest | FollowupRequest): ContentItem[] {
  const seed = 'instruction' in input ? input.instruction : input.question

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
        content: `我先生成一版可确认的大纲，让你先看分析框架、证据顺序和导图是否合适。当前重点：${seed}`,
      },
      {
        id: crypto.randomUUID(),
        kind: 'outline',
        title: '语文讲解大纲草稿',
        status: 'draft',
        summary: '先确认答题路线，再生成完整的依据、分析和规范答案。',
        confirmLabel: '确认大纲后生成正式讲解',
        mermaid:
          'mindmap\n  root((语文讲解大纲))\n    任务拆解\n    原文依据\n    表达分析\n    答案组织\n    方法迁移',
        sections: [
          { id: crypto.randomUUID(), title: '任务拆解', summary: '先判断题型、题干要求和答题口径，避免一开始就空泛分析。' },
          { id: crypto.randomUUID(), title: '原文依据', summary: '圈出关键句、关键词和意象，确认后续分析必须依托的文本位置。' },
          { id: crypto.randomUUID(), title: '表达分析', summary: '拆开写法、作用、情感和结构功能，形成完整解释链。' },
          { id: crypto.randomUUID(), title: '答案组织', summary: '按“手法 + 内容 + 效果 + 情感/主旨”组织规范答案。' },
          { id: crypto.randomUUID(), title: '方法迁移', summary: '最后提炼出同类题可复用的阅读/写作方法。' },
        ],
      },
    ]
  }

  return [
    {
      id: crypto.randomUUID(),
      kind: 'outline',
      title: '已确认大纲',
      status: 'confirmed',
      summary: '按确认后的阅读/表达框架生成正式内容。',
      confirmLabel: '已确认',
      mermaid:
        'mindmap\n  root((语文正式讲解))\n    任务理解\n    原文依据\n    表达分析\n    规范答案\n    方法总结',
      sections: [
        { id: crypto.randomUUID(), title: '任务理解', summary: '明确题型和答题口径。' },
        { id: crypto.randomUUID(), title: '原文依据', summary: '锁定关键句和关键词。' },
        { id: crypto.randomUUID(), title: '表达分析', summary: '说明写法、效果和情感。' },
        { id: crypto.randomUUID(), title: '规范答案', summary: '组织成考场可用表述。' },
        { id: crypto.randomUUID(), title: '方法总结', summary: '提炼通用作答路径。' },
      ],
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'task_understanding',
      title: '任务理解',
      content: `当前任务需要先定位文本依据，再把分析整理成规范表达。当前重点：${seed}`,
    },
    {
      id: crypto.randomUUID(),
      kind: 'source_reference',
      title: '原文依据',
      segments: [
        { id: 'seg-1', text: '原文第一层先交代场景与对象。' },
        { id: 'seg-2', text: '原文第二层通过关键词或意象推动情感表达。' },
        { id: 'seg-3', text: '原文第三层回到题目要求，形成答题落点。' },
      ],
      citations: [
        { id: crypto.randomUUID(), label: '依据一', segmentId: 'seg-2', quote: '关键词或意象', analysis: '这里是情感与表达效果的主要抓手。' },
        { id: crypto.randomUUID(), label: '依据二', segmentId: 'seg-3', quote: '形成答题落点', analysis: '说明答案不能只停留在理解，还要落到规范表达。' },
      ],
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'analysis_explanation',
      title: '分析过程',
      content: '先说明原文写了什么，再解释这样写的作用，最后对应题干要求组织语言。',
    },
    ...createMockSelectedNoteComponents('wen', input),
    ...(shouldIncludeMindMap(input)
      ? [
          {
            id: crypto.randomUUID(),
            kind: 'mind_map' as const,
            title: '结构导图',
            mermaid:
              'flowchart TD\n  A["题意理解"] --> B["定位依据"]\n  B --> C["分析表达效果"]\n  C --> D["组织规范答案"]\n  D --> E["方法迁移"]',
          },
        ]
      : []),
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'standard_answer',
      title: '规范答案',
      content: '这句话通过具体意象营造出细腻、安静的氛围，同时把人物情感写得更可感。作答时应同时写出手法、效果和情感。',
    },
    {
      id: crypto.randomUUID(),
      kind: 'text',
      role: 'method_summary',
      title: '方法总结',
      content: '阅读题要形成“题意 -> 依据 -> 分析 -> 规范表达”的固定节奏。',
    },
  ]
}

function deriveClassroomPhase(input: AskStreamRequest | FollowupRequest): ClassroomPhase {
  const seed = ('instruction' in input ? input.instruction : input.question).toLowerCase()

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

function createClassroomSuggestedActions(phase: ClassroomPhase, subject: Subject) {
  if (subject === 'shu') {
    switch (phase) {
      case 'teach':
        return [
          { id: 'practice-now', label: '先来一道练习', instruction: '请基于这一步马上给我一道课堂练习，并提示我先独立作答。' },
          { id: 'explain-slower', label: '讲慢一点', instruction: '请把刚才这一步拆得更细，再讲一遍。' },
          { id: 'assess-now', label: '进入评估', instruction: '请根据刚才的讲解，开始评估我对这个知识点的掌握情况。' },
        ]
      case 'practice':
        return [
          { id: 'assess-practice', label: '开始评估', instruction: '请根据这道练习开始评估我的掌握情况，并指出薄弱点。' },
          { id: 'one-more-practice', label: '再来一题', instruction: '请围绕同一知识点再出一道课堂练习，难度略高一点。' },
          { id: 'teach-back', label: '回到讲解', instruction: '请根据这道练习暴露的问题，回到讲解阶段重新解释。' },
        ]
      case 'assess':
        return [
          { id: 'adjust-teach', label: '针对性补讲', instruction: '请根据评估结果针对我的薄弱点进行补讲。' },
          { id: 'targeted-practice', label: '定向练习', instruction: '请根据评估结果给我一道定向练习，只练最薄弱的点。' },
          { id: 'note-export', label: '整理课堂笔记', instruction: '请把这节课的重点、错因和建议整理成课堂总结。' },
        ]
      case 'adjust':
        return [
          { id: 'practice-after-adjust', label: '补讲后练习', instruction: '请基于刚才的补讲给我一道新的课堂练习。' },
          { id: 'assess-again', label: '重新评估', instruction: '请基于补讲后的状态重新评估我的掌握情况。' },
          { id: 'continue-teach', label: '继续讲解', instruction: '请沿着当前思路继续推进下一步讲解。' },
        ]
      default:
        return [
          { id: 'start-teach', label: '进入讲解', instruction: '请根据这次诊断结果开始正式讲解。' },
          { id: 'quick-practice', label: '先做小测', instruction: '请先出一道小测，帮我判断当前理解状态。' },
          { id: 'key-point', label: '抓关键点', instruction: '请先告诉我这节课最关键的一点是什么。' },
        ]
    }
  }

  switch (phase) {
    case 'teach':
      return [
        { id: 'practice-reading', label: '做一道小测', instruction: '请基于刚才的讲解给我一道课堂小测，检查我是否真的抓住依据和表达作用。' },
        { id: 'explain-evidence', label: '继续讲依据', instruction: '请继续围绕原文依据展开讲解，把定位思路讲清楚。' },
        { id: 'assess-reading', label: '进入评估', instruction: '请根据刚才的讲解，开始评估我对这道题的掌握情况。' },
      ]
    case 'practice':
      return [
        { id: 'assess-answer', label: '开始评估', instruction: '请根据这道课堂小测开始评估我的掌握情况，并指出薄弱点。' },
        { id: 'one-more-reading', label: '再来一题', instruction: '请围绕同一题型再给我一道课堂小测。' },
        { id: 'teach-again', label: '回到讲解', instruction: '请根据这道小测暴露的问题回到讲解阶段重新解释。' },
      ]
    case 'assess':
      return [
        { id: 'adjust-reading', label: '针对性补讲', instruction: '请根据评估结果针对我的薄弱点重新讲解。' },
        { id: 'rewrite-answer', label: '重写答案', instruction: '请根据评估结果带我重写一版更规范的答案。' },
        { id: 'summary-reading', label: '整理总结', instruction: '请把这节语文课的依据、方法和错点整理成课堂总结。' },
      ]
    case 'adjust':
      return [
        { id: 'practice-after-adjust', label: '补讲后再测', instruction: '请基于刚才的补讲给我一道新的课堂小测。' },
        { id: 'assess-again', label: '重新评估', instruction: '请基于补讲后的状态重新评估我的掌握情况。' },
        { id: 'continue-teach', label: '继续讲解', instruction: '请沿着当前思路继续推进下一步讲解。' },
      ]
    default:
      return [
        { id: 'start-teach', label: '进入讲解', instruction: '请根据这次诊断结果开始正式讲解。' },
        { id: 'quick-practice', label: '先做小测', instruction: '请先出一道小测，帮我判断当前理解状态。' },
        { id: 'key-point', label: '抓关键点', instruction: '请先告诉我这节课最关键的一点是什么。' },
      ]
  }
}

function createMockClassroomSessionItem(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
  stages: ClassroomStage[],
): ClassroomSessionContentItem {
  const phase = deriveClassroomPhase(input)
  const currentStage =
    stages.find((stage) => stage.kind === mapClassroomPhaseToStageKind(phase)) ??
    stages[Math.min(Math.max(stages.length - 1, 0), 1)] ??
    stages[0]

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
      phase === 'diagnose'
        ? '目前先用一小步诊断来判断你是概念不稳，还是步骤容易断。'
        : phase === 'teach'
          ? '你已经进入讲解阶段，当前需要把关键关系或答题路径真正讲透。'
          : phase === 'practice'
            ? '你已经进入练习阶段，重点看能不能独立完成当前课堂任务。'
            : phase === 'assess'
              ? '当前进入评估阶段，要定位真正掌握与仍然含混的地方。'
              : '当前进入调整阶段，需要根据刚暴露的问题补讲和定向训练。',
    teacherDirective:
      subject === 'shu'
        ? '先盯住当前最关键的关系，不要急着跳步骤；看懂后马上做一题检查。'
        : '先把依据找准，再组织表达；不要先背答案，要先理解答题路线。',
    mastery: phase === 'assess' ? 'developing' : phase === 'adjust' ? 'emerging' : 'unknown',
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

function createMockShuClassroomItems(
  seed: string,
  input: AskStreamRequest | FollowupRequest,
): ContentItem[] {
  const introTextId = crypto.randomUUID()
  const teachingAssist = createMockTeachingAssistItem('shu', 'linear_intro')
  const functionPlotter = createMockFunctionPlotterItem('linear_intro')
  const quadraticPlotter = createMockFunctionPlotterItem('quadratic')
  const formulaQuestion = createMockFormulaInputQuestionItem()
  const choiceQuestion = createMockSingleChoiceItem(
    'math-classroom-check',
    '课堂快测',
    '先用一道小测判断你是否掌握了一次函数最关键的前置知识。',
    '一次函数 y = kx + b 中，k 最直接决定的是：',
    [
      { id: 'a', label: 'A', text: '直线的倾斜方向和变化快慢' },
      { id: 'b', label: 'B', text: '抛物线的顶点位置' },
      { id: 'c', label: 'C', text: '函数的开口方向' },
      { id: 'd', label: 'D', text: '二次项系数的符号' },
    ],
    'a',
    '进入二次函数之前，要先稳住一次函数里“斜率决定增减和倾斜方向”的基本感觉。',
  )
  const verificationId = crypto.randomUUID()
  const summaryId = crypto.randomUUID()
  const stages: ClassroomStage[] = [
    {
      id: 'shu-stage-1',
      title: '函数引入',
      kind: 'bridge',
      order: 1,
      objective: '先用一次函数和坐标系里的直线关系，给二次函数做一个自然引入。',
      teacherScript: '先不要急着看完整的二次函数，我们先借一次函数回忆坐标系里图像和解析式是怎么对应的。',
      itemIds: [functionPlotter.id, teachingAssist.id, introTextId],
      checkpoint: '你需要先看懂图像和式子之间是如何对应的。',
    },
    {
      id: 'shu-stage-2',
      title: '前置检查',
      kind: 'practice',
      order: 2,
      objective: '先确认你是否掌握了一次函数的前置知识，再进入二次函数。',
      teacherScript: '先做这道前置检查题，我用它判断你能不能直接进入二次函数。',
      itemIds: [choiceQuestion.id],
      decisionPrompt: '如果这一步不稳，我可以先带你复习一次函数，再回到二次函数。',
      actions: [
        { id: 'review-linear', label: '先复习一次函数', instruction: '请先复习一次函数，并按课堂模式带我走完一轮前置知识。' },
        { id: 'continue-quadratic', label: '继续当前课堂', instruction: '请继续当前课堂，但把前置知识重新讲清楚，再进入二次函数。' },
      ],
      onCorrectInstruction: '学生已经通过前置检查。请隐藏这一阶段，正式进入二次函数讲解阶段。',
      onIncorrectInstruction: '学生没有通过前置检查。请不要直接进入二次函数，而是先生成一个是否回顾一次函数的课堂选择阶段。',
    },
    {
      id: 'shu-stage-3',
      title: '二次函数讲解与收口',
      kind: 'assess',
      order: 3,
      objective: '进入二次函数主线讲解，并在最后用练习和总结做收口。',
      teacherScript: '现在开始进入二次函数本身，我会边讲边让你做一小步检查，最后再做掌握评估。',
      itemIds: [quadraticPlotter.id, formulaQuestion.id, verificationId, summaryId],
      checkpoint: '最后要确认你既能看图，也能把式子和图像关系说出来。',
    },
  ]

  return [
    createMockClassroomSessionItem('shu', input, stages),
    {
      id: introTextId,
      kind: 'text',
      role: 'problem_understanding',
      title: '课堂诊断',
      content: `这节课会围绕“${seed}”先用一次函数建立图像直觉，再判断你能不能顺利进入二次函数。`,
    },
    teachingAssist,
    functionPlotter,
    quadraticPlotter,
    formulaQuestion,
    choiceQuestion,
    {
      id: verificationId,
      kind: 'text',
      role: 'verification',
      title: '课堂评估提醒',
      content: '最后会根据你在阶段检查和主线练习里的表现，决定是继续推进还是回到前置知识补讲。',
    },
    {
      id: summaryId,
      kind: 'text',
      role: 'summary',
      title: '本轮课堂总结',
      content: '课堂不是一次性把所有内容摊开，而是先引入、再检查、再进入主线，最后再做掌握评估。',
    },
  ]
}

function createMockWenClassroomItems(
  seed: string,
  input: AskStreamRequest | FollowupRequest,
): ContentItem[] {
  const taskTextId = crypto.randomUUID()
  const sourceReferenceId = crypto.randomUUID()
  const citationId = crypto.randomUUID()
  const teachingAssist = createMockTeachingAssistItem('wen')
  const choiceQuestion = createMockSingleChoiceItem(
    'wen-classroom-check',
    '课堂快测',
    '先用一道小测判断你会不会按语文课堂的正确顺序思考。',
    '分析阅读题表达效果时，最稳妥的课堂步骤是：',
    [
      { id: 'a', label: 'A', text: '直接背答案模板' },
      { id: 'b', label: 'B', text: '先找依据，再分析作用，最后组织规范表达' },
      { id: 'c', label: 'C', text: '先写感受，再回头找依据' },
      { id: 'd', label: 'D', text: '只抄原文，不做分析' },
    ],
    'b',
    '课堂模式里最重要的是先抓依据，再分析作用，最后组织规范表达。',
  )
  const analysisId = crypto.randomUUID()
  const summaryId = crypto.randomUUID()
  const stages: ClassroomStage[] = [
    {
      id: 'wen-stage-1',
      title: '任务引入',
      kind: 'bridge',
      order: 1,
      objective: '先明确题意和文本依据，再决定如何进入主线分析。',
      teacherScript: '先别急着写答案，先看题干和原文依据是怎么对上的。',
      itemIds: [taskTextId, sourceReferenceId, teachingAssist.id],
    },
    {
      id: 'wen-stage-2',
      title: '阶段检查',
      kind: 'practice',
      order: 2,
      objective: '先检查你是否掌握了“依据 -> 分析 -> 表达”的基本顺序。',
      teacherScript: '先做这道小测，我看看你会不会按正确顺序思考。',
      itemIds: [choiceQuestion.id],
      decisionPrompt: '如果这一步不稳，我可以先回到依据定位重新讲。',
      actions: [
        { id: 'review-reference', label: '先回顾依据定位', instruction: '请先回到依据定位重新讲，再继续当前课堂。' },
        { id: 'continue-analysis', label: '继续当前课堂', instruction: '请继续当前课堂，但把分析路径重新讲清楚。' },
      ],
    },
    {
      id: 'wen-stage-3',
      title: '主线分析与总结',
      kind: 'summary',
      order: 3,
      objective: '完成主线分析，并把方法沉淀成可复用的课堂结论。',
      teacherScript: '现在把依据、作用和规范表达真正连成一条完整的答题路径。',
      itemIds: [analysisId, summaryId],
    },
  ]

  return [
    createMockClassroomSessionItem('wen', input, stages),
    {
      id: taskTextId,
      kind: 'text',
      role: 'task_understanding',
      title: '课堂诊断',
      content: `这节课先围绕“${seed}”判断你现在是题意不清、依据找不准，还是表达组织不到位。`,
    },
    {
      id: sourceReferenceId,
      kind: 'source_reference',
      title: '原文依据',
      segments: [
        { id: 'classroom-seg-1', text: '先定位题干对应的关键句。' },
        { id: 'classroom-seg-2', text: '再抓关键词语、意象或句式。' },
      ],
      citations: [
        {
          id: citationId,
          label: '课堂抓手',
          segmentId: 'classroom-seg-2',
          quote: '关键词语、意象或句式',
          analysis: '这部分是后续分析表达作用时最容易失分也最该盯住的点。',
        },
      ],
    },
    teachingAssist,
    choiceQuestion,
    {
      id: analysisId,
      kind: 'text',
      role: 'analysis_explanation',
      title: '讲解推进',
      content: '这一步先把原文依据讲透，再带你把“写法 - 作用 - 情感/主旨”连成完整链条。',
    },
    {
      id: summaryId,
      kind: 'text',
      role: 'method_summary',
      title: '本轮课堂总结',
      content: '语文课堂里先看题意，再找依据，再分析表达，最后组织答案，不能跳步骤。',
    },
  ]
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

  if (type === 'function_plotter') {
    return {
      ...item,
      kind: 'function_plotter',
      title: pickFirstString(item.title, item.name) || '函数图板',
      prompt: pickFirstString(item.prompt, item.description, item.summary),
      config: extractFunctionPlotterConfig(item),
    }
  }

  if (type === 'geometry_lab') {
    const variant =
      item.variant === 'circle_lab' || item.variant === 'polygon_lab' ? item.variant : 'triangle_lab'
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

function streamSse(events: StreamEvent[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream({
    async start(controller) {
      for (const event of events) {
        controller.enqueue(
          encoder.encode(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`),
        )
        await new Promise((resolve) => setTimeout(resolve, event.event === 'item.delta' ? 20 : 80))
      }
      controller.close()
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

  if (contentItem.kind === 'function_plotter') {
    return ensureFunctionPlotterItem(contentItem)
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
  const functions = toObjectArray(configSource.functions).map((definition, index) => ({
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

  return {
    functions:
      functions.length > 0
        ? functions
        : [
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

  return {
    ...item,
    id: item.id || crypto.randomUUID(),
    title: item.title || '课堂推进面板',
    phase:
      item.phase === 'teach' ||
      item.phase === 'practice' ||
      item.phase === 'assess' ||
      item.phase === 'adjust'
        ? item.phase
        : 'diagnose',
    phaseLabel: item.phaseLabel || getClassroomPhaseLabel(item.phase ?? 'diagnose'),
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
        : createClassroomSuggestedActions(item.phase ?? 'diagnose', 'shu'),
    progressMode: 'sequential',
    currentStageId: currentStage?.id ?? stages[0]?.id ?? `classroom-stage-${crypto.randomUUID()}`,
    currentStageIndex: currentStage?.order ?? 1,
    stages,
  }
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

  return selectedComponents.flatMap<ContentItem>((component) => {
    switch (component) {
      case 'single_choice_question':
        return subject === 'shu'
          ? [
              createMockSingleChoiceItem(
                'math-note-check',
                '随堂自测',
                '先用一道单选题快速检查自己是否真正抓住了本题的核心关系。',
                '关于二次函数顶点横坐标与对称轴的关系，下列说法正确的是：',
                [
                  { id: 'a', label: 'A', text: '顶点横坐标总是 0' },
                  { id: 'b', label: 'B', text: '顶点横坐标就是对称轴方程 x = h 中的 h' },
                  { id: 'c', label: 'C', text: '顶点横坐标和开口方向无关，所以无法判断' },
                  { id: 'd', label: 'D', text: '顶点横坐标一定等于最小值' },
                ],
                'b',
                '顶点横坐标和对称轴位置是一致的。看到顶点式或图像时，要把“顶点横坐标 = 对称轴位置”这组关系同时记住。',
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
        return subject === 'shu' ? [createMockFormulaInputQuestionItem()] : []
      case 'function_plotter':
        return subject === 'shu' ? [createMockFunctionPlotterItem()] : []
      case 'geometry_lab':
        return subject === 'shu' ? [createMockGeometryLabItem()] : []
      case 'teaching_assist':
        return [createMockTeachingAssistItem(subject)]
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
    'formula_input_question',
    'function_plotter',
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
  const fallbackItems = createClassroomFallbackItems(subject, input)
  const requiredKinds = new Set<ContentItem['kind']>(
    subject === 'shu'
      ? ['classroom_session', 'teaching_assist', 'single_choice_question', 'formula_input_question', 'function_plotter']
      : ['classroom_session', 'teaching_assist', 'single_choice_question', 'source_reference'],
  )

  const ensuredRequiredItems = fallbackItems.filter(
    (fallbackItem) =>
      requiredKinds.has(fallbackItem.kind) &&
      !filteredItems.some((item) => item.kind === fallbackItem.kind),
  )

  return finalizeClassroomSessionFlow(subject, [...filteredItems, ...ensuredRequiredItems])
}

function createClassroomFallbackItems(
  subject: Subject,
  input: AskStreamRequest | FollowupRequest,
): ContentItem[] {
  return subject === 'shu'
    ? createMockShuClassroomItems('课堂模式兜底', input)
    : createMockWenClassroomItems('课堂模式兜底', input)
}

function finalizeClassroomSessionFlow(subject: Subject, items: ContentItem[]): ContentItem[] {
  const sessionIndex = items.findIndex((item) => item.kind === 'classroom_session')

  if (sessionIndex < 0) {
    return items
  }

  const session = items[sessionIndex] as ClassroomSessionContentItem
  const availableItemIds = new Set(items.map((item) => item.id))
  const nextStages = session.stages
    .map((stage, index) => ({
      ...stage,
      order: typeof stage.order === 'number' && Number.isFinite(stage.order) ? stage.order : index + 1,
      itemIds: stage.itemIds.filter((itemId, itemIndex) => availableItemIds.has(itemId) && stage.itemIds.indexOf(itemId) === itemIndex),
      actions: stage.actions?.filter((action, index) => Boolean(action.instruction) && index < 4) ?? [],
    }))
    .filter((stage) => stage.itemIds.length > 0 || stage.actions.length > 0)

  const stages = nextStages.length ? nextStages : buildFallbackClassroomStages(subject, items, session)
  const currentStage =
    stages.find((stage) => stage.id === session.currentStageId) ??
    stages[Math.min(Math.max(session.currentStageIndex - 1, 0), Math.max(stages.length - 1, 0))] ??
    stages[0]

  const nextSession: ClassroomSessionContentItem = {
    ...session,
    progressMode: 'sequential',
    currentStageId: currentStage?.id ?? session.currentStageId,
    currentStageIndex: currentStage?.order ?? 1,
    stages,
    suggestedActions:
      currentStage?.actions?.length
        ? currentStage.actions
        : session.suggestedActions.length
          ? session.suggestedActions
          : createClassroomSuggestedActions(session.phase, subject),
    teacherDirective: currentStage?.teacherScript || session.teacherDirective,
  }

  return items.map((item, index) => (index === sessionIndex ? nextSession : item))
}

function buildFallbackClassroomStages(
  subject: Subject,
  items: ContentItem[],
  session: ClassroomSessionContentItem,
): ClassroomStage[] {
  const teachingAssist = items.find((item) => item.kind === 'teaching_assist')
  const visualItems = items.filter((item) => item.kind === 'function_plotter' || item.kind === 'geometry_lab')
  const practiceItems = items.filter(
    (item) => item.kind === 'single_choice_question' || item.kind === 'formula_input_question',
  )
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

  const introIds = [teachingAssist?.id, visualItems[0]?.id, summaryItems[0]?.id].filter(Boolean) as string[]
  const practiceIds = [practiceItems[0]?.id, practiceItems[1]?.id].filter(Boolean) as string[]
  const assessIds = [summaryItems[1]?.id, summaryItems[2]?.id, practiceItems[1]?.id].filter(Boolean) as string[]
  const stageSeed = subject === 'shu' ? '数学课堂' : '语文课堂'

  const stages: ClassroomStage[] = [
    {
      id: `${session.id}-stage-1`,
      title: subject === 'shu' ? '前置引入' : '任务引入',
      kind: (summaryItems[0]?.kind === 'source_reference' ? 'bridge' : 'teach') as ClassroomStage['kind'],
      order: 1,
      objective:
        subject === 'shu'
          ? '先用可视化图板或教师提示建立当前知识的切入点。'
          : '先把题意和依据定位清楚，再进入当前课堂主线。',
      teacherScript: session.teacherDirective || `先跟着我把这一步的观察点讲清楚。`,
      itemIds: introIds,
      boardTitle: `${stageSeed} · 当前主屏`,
      checkpoint: subject === 'shu' ? '先确认你看懂了图像里的关键关系。' : '先确认你抓住了题意和依据。',
    },
    {
      id: `${session.id}-stage-2`,
      title: '阶段检查',
      kind: 'practice',
      order: 2,
      objective: '先用一两道小题确认你是否真正掌握了这一阶段。',
      teacherScript: '先做这一步小测，我会根据你的作答决定是继续推进还是先补讲。',
      itemIds: practiceIds,
      decisionPrompt:
        subject === 'shu'
          ? '如果你在这里出错，我可以先带你回顾前置知识，再继续讲二次函数。'
          : '如果你在这里出错，我可以先回到依据定位或表达模板重新讲。',
      actions: [
        {
          id: `${session.id}-action-review`,
          label: subject === 'shu' ? '先复习前置知识' : '先回顾上一环节',
          instruction:
            subject === 'shu'
              ? '请先回到前置知识重新讲解，再回到当前课堂。'
              : '请先回到上一环节重新讲解，再回到当前课堂。',
        },
        {
          id: `${session.id}-action-continue`,
          label: '继续当前主线',
          instruction: '请继续当前课堂主线，但把刚才这一步重新讲清楚。',
        },
      ],
      onCorrectInstruction: '学生刚刚通过了当前阶段检查。请进入下一阶段，并隐藏当前阶段主体内容。',
      onIncorrectInstruction:
        '学生刚刚没有通过当前阶段检查。请不要平铺新内容，而是先进入一个需要学生选择的补讲阶段。',
    },
    {
      id: `${session.id}-stage-3`,
      title: '课堂收口',
      kind: (session.phase === 'assess' ? 'assess' : 'summary') as ClassroomStage['kind'],
      order: 3,
      objective: '最后根据当前表现做评估、总结与下一步建议。',
      teacherScript: '这一步我会根据你的表现做收口判断，并决定是否进入下一轮课堂。',
      itemIds: assessIds,
      checkpoint: '确认这一轮课堂到底已经掌握了什么，还差什么。',
    },
  ]

  return stages.filter((stage) => stage.itemIds.length > 0 || stage.actions?.length)
}

function mapItemKindToNoteComponent(kind: ContentItem['kind']): NoteComponentType {
  switch (kind) {
    case 'formula_input_question':
      return 'formula_input_question'
    case 'function_plotter':
      return 'function_plotter'
    case 'geometry_lab':
      return 'geometry_lab'
    case 'teaching_assist':
      return 'teaching_assist'
    default:
      return 'single_choice_question'
  }
}

function createMockFormulaInputQuestionItem(): FormulaInputQuestionContentItem {
  return {
    id: `formula-input-${crypto.randomUUID()}`,
    kind: 'formula_input_question',
    title: '公式作答',
    prompt: '把顶点式展开成一般式，检查自己是否能把代数步骤写对。',
    definition: {
      id: `formula-input-definition-${crypto.randomUUID()}`,
      type: 'formula_input_question',
      stem: '请把 (x - 2)^2 - 1 展开成一般式。',
      expectedExpression: 'x^2 - 4*x + 3',
      equivalenceRules: ['commutative', 'associative'],
      showStructureHint: true,
      allowSymbolPalette: true,
      maxAttempts: 2,
    },
  }
}

function createMockFunctionPlotterItem(
  variant: 'quadratic' | 'linear_intro' = 'quadratic',
): FunctionPlotterContentItem {
  const isLinearIntro = variant === 'linear_intro'

  return {
    id: `function-plotter-${crypto.randomUUID()}`,
    kind: 'function_plotter',
    title: isLinearIntro ? '一次函数引入图板' : '函数图板',
    prompt: isLinearIntro
      ? '先用一次函数回忆图像和解析式的对应关系，再为二次函数做铺垫。'
      : '把解析式和图像放在一起看，最适合用来理解顶点、零点和对称轴之间的关系。',
    config: {
      functions: [
        {
          id: 'f-1',
          expr: isLinearIntro ? '2*x + 1' : 'x^2 - 4*x + 3',
          color: '#2563eb',
          lineWidth: 3,
          lineStyle: 'solid',
          visible: true,
          label: isLinearIntro ? 'f(x) = 2x + 1' : 'f(x) = x^2 - 4x + 3',
        },
      ],
      xRange: isLinearIntro ? [-4, 4] : [-3, 7],
      yRange: isLinearIntro ? [-5, 9] : [-5, 9],
      showGrid: true,
      showLegend: true,
      showIntercepts: true,
      showVertex: !isLinearIntro,
      showVertexCoordinates: !isLinearIntro,
      showAxisOfSymmetry: !isLinearIntro,
      showRoots: !isLinearIntro,
      showSamplePoints: false,
      sampleDensity: 12,
      showDomainMask: false,
      showRangeHint: true,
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
  variant: 'default' | 'linear_intro' = 'default',
): TeachingAssistContentItem {
  const isLinearIntro = subject === 'shu' && variant === 'linear_intro'

  return {
    id: `teaching-assist-${crypto.randomUUID()}`,
    kind: 'teaching_assist',
    title: '教学提示',
    prompt:
      subject === 'shu'
        ? isLinearIntro
          ? '先用一次函数回忆图像和解析式的对应关系，再过渡到二次函数。'
          : '把这次讲解的关键提醒和步骤条抽出来，方便回看。'
        : '把阅读题最关键的依据、步骤和答题提醒抽出来，方便复盘。',
    knowledgeCard: {
      title: subject === 'shu' ? (isLinearIntro ? '一次函数引入重点' : '本题最重要的关系') : '本题最重要的答题路径',
      content:
        subject === 'shu'
          ? isLinearIntro
            ? '先记住一次函数里“斜率决定倾斜方向，截距决定和 y 轴的交点”，后面讲二次函数时要继续用这种“图像对应解析式”的思路。'
            : '顶点横坐标、对称轴和顶点式里的 h 是同一组关系。先看图，再回到式子。'
          : '先回到原文找依据，再分析写法和效果，最后组织规范表达。',
      type: subject === 'shu' ? (isLinearIntro ? 'definition' : 'formula') : 'note',
      severity: 'medium',
      example:
        subject === 'shu'
          ? isLinearIntro
            ? '例如 y = 2x + 1，x 每增加 1，y 就增加 2；它和 y 轴交于 (0, 1)。'
            : '看到 f(x)=a(x-h)^2+k，要同时想到顶点(h,k)和对称轴 x=h。'
          : '写答案时不要只写感受，要写“依据 + 作用 + 情感/主旨”。',
      showIcon: true,
    },
    stepsPanel: {
      steps:
        subject === 'shu'
          ? [
              isLinearIntro
                ? { id: 'math-step-1', content: '先观察直线怎样随 x 的变化而变化。', status: 'completed' as const }
                : { id: 'math-step-1', content: '先识别函数形式，锁定顶点和对称轴。', status: 'completed' as const },
              isLinearIntro
                ? { id: 'math-step-2', content: '再把斜率和截距与图像位置对应起来。', status: 'current' as const }
                : { id: 'math-step-2', content: '再把图像观察和代数变形对应起来。', status: 'current' as const },
              isLinearIntro
                ? { id: 'math-step-3', content: '最后过渡到二次函数，比较直线和抛物线的区别。', status: 'pending' as const }
                : { id: 'math-step-3', content: '最后代入验证并沉淀通法。', status: 'pending' as const },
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
  const available: NoteComponentType[] =
    subject === 'shu'
      ? [
          'single_choice_question',
          'formula_input_question',
          'function_plotter',
          'geometry_lab',
          'teaching_assist',
        ]
      : ['single_choice_question', 'teaching_assist']

  return preferredComponents.filter((component) => available.includes(component))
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
      case 'formula_input_question':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"formula_input_question","title":"string","prompt":"string","definition":{"id":"string","type":"formula_input_question","stem":"string","expectedExpression":"string","equivalenceRules":["string"],"showStructureHint":true,"allowSymbolPalette":true,"maxAttempts":2}}`,
            ]
          : []
      case 'function_plotter':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"function_plotter","title":"string","prompt":"string","config":{"functions":[{"id":"string","expr":"string","color":"#2563eb","lineWidth":3,"lineStyle":"solid","visible":true,"label":"string"}],"xRange":[-6,6],"yRange":[-6,8],"showGrid":true,"showLegend":true,"showIntercepts":true,"showVertex":true,"showVertexCoordinates":true,"showAxisOfSymmetry":true,"showRoots":true,"showSamplePoints":false,"sampleDensity":12,"showDomainMask":false,"showRangeHint":true}}`,
            ]
          : []
      case 'geometry_lab':
        return subject === 'shu'
          ? [
              `{"id":"string","kind":"geometry_lab","title":"string","prompt":"string","variant":"triangle_lab","config":{"vertices":[{"x":-4,"y":-1},{"x":0,"y":4},{"x":4,"y":-1}],"showSideLengths":true,"showAngles":true,"showArea":true,"showPerimeter":true,"showAltitude":false,"showMedian":true,"showAngleBisector":false,"showCircumcenter":false,"showIncenter":true,"showCentroid":true,"showOrthocenter":false,"title":"string"}}`,
            ]
          : []
      case 'teaching_assist':
        return [
          `{"id":"string","kind":"teaching_assist","title":"string","prompt":"string","knowledgeCard":{"title":"string","content":"string","type":"definition","severity":"medium","example":"string","showIcon":true},"stepsPanel":{"steps":[{"id":"string","content":"string","status":"current"}],"showNumbers":true,"collapsible":false,"highlightCurrentStep":true,"allowReplay":false}}`,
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
      case 'formula_input_question':
        return subject === 'shu'
          ? ['已选择 formula_input_question。仅当本题的关键难点就是公式变形、方程整理或代数表达时，再返回 1 个公式作答组件。']
          : []
      case 'function_plotter':
        return subject === 'shu'
          ? ['已选择 function_plotter。只有函数图像能明显帮助理解时，再返回 1 个函数图板组件。']
          : []
      case 'geometry_lab':
        return subject === 'shu'
          ? ['已选择 geometry_lab。仅当题目本身涉及明显几何构型或性质观察时，再返回 1 个几何实验组件；不要勉强生成。']
          : []
      case 'teaching_assist':
        return ['已选择 teaching_assist。若正文较长或方法点较多，可返回 1 个教学提示组件帮助收束；若正文已经足够清楚，则可以省略。']
      default:
        return []
    }
  })

  return rules.length > 0 ? `\n补充组件要求：\n${rules.map((rule) => `- ${rule}`).join('\n')}` : ''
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

function pickFirstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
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

function isGeoGebraValidation(
  value: unknown,
): value is NonNullable<GeoGebraContentItem['validation']> {
  if (!value || typeof value !== 'object') {
    return false
  }

  const validation = value as Record<string, unknown>
  return typeof validation.status === 'string' && typeof validation.attempts === 'number'
}
