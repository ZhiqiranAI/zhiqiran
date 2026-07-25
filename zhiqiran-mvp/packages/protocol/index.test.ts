import { describe, expect, it } from 'vitest'
import {
  isClassroomSessionItem,
  isGeoGebraItem,
  isGeometryLabItem,
  isFunctionPlotterItem,
  isFormulaInputQuestionItem,
  isInteractiveItem,
  isMindMapItem,
  isOutlineItem,
  isSingleChoiceQuestionItem,
  isSourceReferenceItem,
  isTeachingAssistItem,
  itemTextPreview,
  type ContentItem,
} from './index'

describe('protocol helpers', () => {
  it('distinguishes mixed content items correctly', () => {
    const geogebraItem: ContentItem = {
      id: 'geo-1',
      kind: 'geogebra',
      title: '图形说明',
      script: 'f(x)=x^2',
      caption: '抛物线示意',
    }
    const interactiveItem: ContentItem = {
      id: 'interactive-1',
      kind: 'interactive',
      title: '交互式讲解',
      script: {
        title: '逐步讲解',
        summary: '教学摘要',
        steps: [{ id: 's1', title: '看条件', explanation: '先读题' }],
      },
    }
    const mindMapItem: ContentItem = {
      id: 'mind-1',
      kind: 'mind_map',
      title: '结构导图',
      mermaid: 'flowchart TD\nA["中心"] --> B["分支"]',
    }
    const outlineItem: ContentItem = {
      id: 'outline-1',
      kind: 'outline',
      title: '讲解大纲',
      status: 'draft',
      sections: [{ id: 'o1', title: '题目理解', summary: '先拆任务' }],
    }
    const singleChoiceItem: ContentItem = {
      id: 'choice-1',
      kind: 'single_choice_question',
      title: '随堂自测',
      prompt: '先用一道小题检查是否抓住了核心关系。',
      definition: {
        id: 'choice-definition-1',
        type: 'single_choice_question',
        stem: '判断顶点横坐标与对称轴的关系。',
        question: '二次函数顶点的横坐标与哪条直线对应？',
        correctOptionId: 'b',
        shuffleOptions: false,
        displayMode: 'list',
        options: [
          { id: 'a', label: 'A', text: 'x = 0' },
          { id: 'b', label: 'B', text: '抛物线的对称轴' },
        ],
      },
    }
    const formulaInputItem: ContentItem = {
      id: 'formula-1',
      kind: 'formula_input_question',
      title: '公式作答',
      definition: {
        id: 'formula-definition-1',
        type: 'formula_input_question',
        stem: '请展开公式',
        expectedExpression: 'x^2 - 4*x + 4',
        equivalenceRules: ['commutative'],
        showStructureHint: true,
        allowSymbolPalette: true,
      },
    }
    const functionPlotterItem: ContentItem = {
      id: 'function-1',
      kind: 'function_plotter',
      title: '函数图板',
      config: {
        functions: [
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
        xRange: [-6, 6],
        yRange: [-4, 8],
        showGrid: true,
        showLegend: true,
        showIntercepts: true,
        showVertex: true,
        showVertexCoordinates: true,
        showAxisOfSymmetry: true,
        showRoots: true,
        showSamplePoints: false,
        sampleDensity: 12,
        showDomainMask: false,
        showRangeHint: true,
      },
    }
    const geometryLabItem: ContentItem = {
      id: 'geometry-1',
      kind: 'geometry_lab',
      title: '几何实验',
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
      },
    }
    const teachingAssistItem: ContentItem = {
      id: 'assist-1',
      kind: 'teaching_assist',
      title: '教学提示',
      knowledgeCard: {
        title: '关键方法',
        content: '先定位依据，再组织表达。',
        type: 'note',
        severity: 'medium',
        showIcon: true,
      },
      stepsPanel: {
        steps: [{ id: 'step-1', content: '先找依据', status: 'current' }],
        showNumbers: true,
        collapsible: false,
        highlightCurrentStep: true,
        allowReplay: false,
      },
    }
    const classroomSessionItem: ContentItem = {
      id: 'classroom-1',
      kind: 'classroom_session',
      title: '课堂推进面板',
      phase: 'practice',
      phaseLabel: '练习阶段',
      objective: '先完成课堂练习，再根据结果评估掌握情况。',
      learnerState: '当前已经理解基本思路，但还需要独立完成一步练习。',
      teacherDirective: '先独立作答，不会再回看提示。',
      mastery: 'developing',
      focusPoints: ['先抓关键关系', '再完成独立作答'],
      suggestedActions: [{ id: 'next-1', label: '开始评估', instruction: '请开始评估我的掌握情况。' }],
      progressMode: 'sequential',
      currentStageId: 'stage-2',
      currentStageIndex: 2,
      stages: [
        {
          id: 'stage-1',
          title: '前置引入',
          kind: 'bridge',
          order: 1,
          objective: '先回忆一次函数的基本图像特征。',
          teacherScript: '先用一次函数回忆斜率和截距，再过渡到二次函数。',
          itemIds: ['function-1'],
        },
        {
          id: 'stage-2',
          title: '课堂快测',
          kind: 'practice',
          order: 2,
          objective: '先确认你是否掌握了前置知识。',
          teacherScript: '先做这道小题，我用它判断能不能进入二次函数。',
          itemIds: ['choice-1'],
          decisionPrompt: '如果这一步不会，我可以先带你复习一次函数。',
          actions: [
            { id: 'review-yes', label: '先复习一次函数', instruction: '请先复习一次函数，再回到当前课堂。' },
            { id: 'review-no', label: '继续当前课堂', instruction: '请继续当前课堂，但把这一步重新讲清楚。' },
          ],
        },
      ],
    }

    expect(isGeoGebraItem(geogebraItem)).toBe(true)
    expect(isInteractiveItem(interactiveItem)).toBe(true)
    expect(isSingleChoiceQuestionItem(singleChoiceItem)).toBe(true)
    expect(isFormulaInputQuestionItem(formulaInputItem)).toBe(true)
    expect(isFunctionPlotterItem(functionPlotterItem)).toBe(true)
    expect(isGeometryLabItem(geometryLabItem)).toBe(true)
    expect(isTeachingAssistItem(teachingAssistItem)).toBe(true)
    expect(isClassroomSessionItem(classroomSessionItem)).toBe(true)
    expect(isMindMapItem(mindMapItem)).toBe(true)
    expect(isOutlineItem(outlineItem)).toBe(true)
    expect(isSourceReferenceItem(mindMapItem)).toBe(false)
  })

  it('builds text previews for complex content items', () => {
    const stepItem: ContentItem = {
      id: 'step-1',
      kind: 'steps',
      title: '分步展开',
      steps: [
        { id: 's1', title: '第一步', content: '先列条件' },
        { id: 's2', title: '第二步', content: '再建关系' },
      ],
    }
    const sourceItem: ContentItem = {
      id: 'source-1',
      kind: 'source_reference',
      title: '原文依据',
      segments: [{ id: 'seg-1', text: '第一段原文' }],
      citations: [
        {
          id: 'c1',
          label: '依据一',
          segmentId: 'seg-1',
          quote: '关键语句',
          analysis: '指向作者情感',
        },
      ],
    }
    const interactiveItem: ContentItem = {
      id: 'interactive-1',
      kind: 'interactive',
      title: '交互式讲解',
      script: {
        title: '逐步讲解',
        summary: '教学摘要',
        steps: [{ id: 'p1', title: '看条件', explanation: '先识别已知条件' }],
      },
    }
    const outlineItem: ContentItem = {
      id: 'outline-1',
      kind: 'outline',
      title: '讲解大纲',
      status: 'draft',
      sections: [{ id: 'o1', title: '图形计划', summary: '先主图后参数图' }],
    }
    const singleChoiceItem: ContentItem = {
      id: 'choice-1',
      kind: 'single_choice_question',
      title: '随堂自测',
      prompt: '检查是否理解关键关系。',
      definition: {
        id: 'choice-definition-1',
        type: 'single_choice_question',
        stem: '检查顶点与对称轴关系。',
        question: '顶点横坐标和哪条线重合？',
        correctOptionId: 'b',
        shuffleOptions: false,
        displayMode: 'list',
        options: [
          { id: 'a', label: 'A', text: 'y 轴' },
          { id: 'b', label: 'B', text: '对称轴' },
        ],
      },
    }
    const functionPlotterItem: ContentItem = {
      id: 'function-1',
      kind: 'function_plotter',
      title: '函数图板',
      prompt: '把表达式和图像放在一起看。',
      config: {
        functions: [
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
        xRange: [-6, 6],
        yRange: [-4, 8],
        showGrid: true,
        showLegend: true,
        showIntercepts: true,
        showVertex: true,
        showVertexCoordinates: true,
        showAxisOfSymmetry: true,
        showRoots: true,
        showSamplePoints: false,
        sampleDensity: 12,
        showDomainMask: false,
        showRangeHint: true,
      },
    }
    const teachingAssistItem: ContentItem = {
      id: 'assist-1',
      kind: 'teaching_assist',
      title: '教学提示',
      prompt: '把当前题最关键的答题方法抽出来。',
      knowledgeCard: {
        title: '比喻赏析四步法',
        summary: '先定位依据，再说明写法和表达效果。',
        content: '这张方法卡用来帮助你把答案组织完整。',
        bullets: ['先指出修辞手法', '再说明本体和喻体'],
        pitfalls: ['不要只写“生动形象”而不回到原文。'],
        answerTemplate: '运用了……，把……比作……，写出了……，表达了……。',
        scenarios: ['修辞赏析题'],
        type: 'note',
        severity: 'medium',
        showIcon: true,
      },
      stepsPanel: {
        steps: [{ id: 'step-1', content: '先找依据', status: 'current' }],
        showNumbers: true,
        collapsible: false,
        highlightCurrentStep: true,
        allowReplay: false,
      },
    }
    const classroomSessionItem: ContentItem = {
      id: 'classroom-1',
      kind: 'classroom_session',
      title: '课堂推进面板',
      phase: 'teach',
      phaseLabel: '讲解阶段',
      objective: '先把顶点和对称轴的关系讲透。',
      learnerState: '当前对图像和式子的对应关系还不够稳。',
      teacherDirective: '先看图，再回到式子。',
      mastery: 'emerging',
      focusPoints: ['顶点横坐标', '对称轴位置'],
      suggestedActions: [{ id: 'next-1', label: '先来一道练习', instruction: '请给我一道练习。' }],
      progressMode: 'sequential',
      currentStageId: 'stage-1',
      currentStageIndex: 1,
      stages: [
        {
          id: 'stage-1',
          title: '引入观察',
          kind: 'teach',
          order: 1,
          objective: '先通过图像观察理解顶点和对称轴。',
          teacherScript: '先看图，再回到式子。',
          itemIds: ['function-1'],
        },
      ],
    }

    expect(itemTextPreview(stepItem)).toContain('第一步：先列条件')
    expect(itemTextPreview(stepItem)).toContain('第二步：再建关系')
    expect(itemTextPreview(sourceItem)).toContain('第一段原文')
    expect(itemTextPreview(sourceItem)).toContain('依据一：指向作者情感')
    expect(itemTextPreview(interactiveItem)).toContain('看条件：先识别已知条件')
    expect(itemTextPreview(outlineItem)).toContain('图形计划：先主图后参数图')
    expect(itemTextPreview(singleChoiceItem)).toContain('顶点横坐标和哪条线重合？')
    expect(itemTextPreview(singleChoiceItem)).toContain('B. 对称轴')
    expect(itemTextPreview(functionPlotterItem)).toContain('f(x): x^2 - 4*x + 3')
    expect(itemTextPreview(teachingAssistItem)).toContain('比喻赏析四步法')
    expect(itemTextPreview(teachingAssistItem)).toContain('运用了……，把……比作……')
    expect(itemTextPreview(classroomSessionItem)).toContain('讲解阶段')
    expect(itemTextPreview(classroomSessionItem)).toContain('引入观察')
    expect(itemTextPreview(classroomSessionItem)).toContain('先来一道练习')
  })
})
