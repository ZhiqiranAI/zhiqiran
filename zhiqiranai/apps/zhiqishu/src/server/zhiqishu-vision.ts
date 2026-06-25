import { readFile } from 'node:fs/promises'

import { runAiTask } from '@zhiqiran/ai/factory'
import {
  PlatformCoreAiConfigError,
  requireOpenAIVisionApiKey,
} from '@zhiqiran/ai/config'

import type { ResolvedQuestionImageInput } from '#/server/zhiqishu-upload'

export interface QuestionImageAnalysis {
  source: 'vision-model' | 'fallback'
  summary: string
  observations: string[]
  suggestedFeatures: string[]
  degradedReason: string | null
}

export async function analyzeQuestionImages(input: {
  question: string
  images: ResolvedQuestionImageInput[]
  requestId?: string
}): Promise<QuestionImageAnalysis | null> {
  if (input.images.length === 0) {
    return null
  }

  try {
    const result = await runAiTask<string>({
      taskType: 'zhiqishu.image-understanding',
      category: 'vision',
      requestId: input.requestId,
      inputText: [
        input.question,
        ...input.images.map((item) => item.originalFilename),
      ],
      getOutputText: (value) => value,
      operation: async ({ route }) => {
        const apiKey = requireOpenAIVisionApiKey()
        const response = await fetch(
          new URL('chat/completions', ensureTrailingSlash(route.baseUrl)),
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: route.model,
              temperature: 0.2,
              response_format: {
                type: 'json_object',
              },
              messages: [
                {
                  role: 'user',
                  content: [
                    {
                      type: 'text',
                      text: [
                        '你是数学图片题理解助手。',
                        '请输出 JSON，字段仅包含 summary:string, observations:string[], suggestedFeatures:string[]。',
                        buildVisionPrompt(input.question),
                      ].join('\n'),
                    },
                    ...(await Promise.all(
                      input.images.slice(0, 3).map(async (image) => ({
                        type: 'image_url',
                        image_url: {
                          url: await buildImageDataUrl(image),
                        },
                      })),
                    )),
                  ],
                },
              ],
            }),
          },
        )

        if (!response.ok) {
          const message = await response.text().catch(() => '')
          throw new Error(message || '视觉模型调用失败。')
        }

        const payload = (await response.json()) as {
          choices?: Array<{
            message?: {
              content?: string | Array<{ type?: string; text?: string }>
            }
          }>
        }

        const content = payload.choices?.[0]?.message?.content
        if (typeof content === 'string') {
          return content
        }

        if (Array.isArray(content)) {
          return content
            .map((item) => (typeof item.text === 'string' ? item.text : ''))
            .join('\n')
            .trim()
        }

        throw new Error('视觉模型未返回可解析内容。')
      },
    })

    return normalizeVisionResult(result.result)
  } catch (error) {
    if (error instanceof PlatformCoreAiConfigError || error instanceof Error) {
      return buildFallbackImageAnalysis({
        question: input.question,
        images: input.images,
        degradedReason: error.message,
      })
    }

    return buildFallbackImageAnalysis({
      question: input.question,
      images: input.images,
      degradedReason: '视觉理解模型暂不可用，已切换到图片题降级模式。',
    })
  }
}

function ensureTrailingSlash(url: string) {
  return url.endsWith('/') ? url : `${url}/`
}

function buildVisionPrompt(question: string) {
  return [
    `题目文本：${question}`,
    '请先识别图片中的题干、公式、图像或几何关系。',
    '再总结它属于哪类数学题，并给出最适合的辅助讲解能力。',
    'suggestedFeatures 只允许从 geogebra, chart, illustration 中选择。',
  ].join('\n')
}

async function buildImageDataUrl(image: ResolvedQuestionImageInput) {
  const buffer = await readFile(image.absolutePath)
  const mimeType = image.mimeType || 'image/png'
  return `data:${mimeType};base64,${buffer.toString('base64')}`
}

function normalizeVisionResult(content: string): QuestionImageAnalysis {
  try {
    const parsed = JSON.parse(content) as {
      summary?: unknown
      observations?: unknown
      suggestedFeatures?: unknown
    }

    return {
      source: 'vision-model',
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : '已识别题图中的关键信息，并注入正式问答主链路。',
      observations: normalizeStringArray(parsed.observations),
      suggestedFeatures: normalizeSuggestedFeatures(parsed.suggestedFeatures),
      degradedReason: null,
    }
  } catch {
    return {
      source: 'vision-model',
      summary: content.trim() || '视觉模型已返回结果。',
      observations: [],
      suggestedFeatures: [],
      degradedReason: null,
    }
  }
}

function buildFallbackImageAnalysis(input: {
  question: string
  images: ResolvedQuestionImageInput[]
  degradedReason: string
}): QuestionImageAnalysis {
  const suggestedFeatures = new Set<string>()
  if (
    input.question.includes('坐标') ||
    input.question.includes('函数') ||
    input.question.includes('抛物线')
  ) {
    suggestedFeatures.add('geogebra')
    suggestedFeatures.add('chart')
  }

  if (
    input.question.includes('几何') ||
    input.question.includes('作图') ||
    input.question.includes('示意')
  ) {
    suggestedFeatures.add('illustration')
  }

  return {
    source: 'fallback',
    summary: `已接收 ${input.images.length} 张题图，当前先根据图片元信息与题干进入图片题主链路。`,
    observations: input.images.map(
      (item) =>
        `${item.originalFilename} (${item.mimeType ?? 'image/*'}, ${formatFileSize(item.fileSize)})`,
    ),
    suggestedFeatures: [...suggestedFeatures],
    degradedReason: input.degradedReason,
  }
}

function normalizeSuggestedFeatures(value: unknown) {
  return normalizeStringArray(value).filter((item) =>
    ['geogebra', 'chart', 'illustration'].includes(item),
  )
}

function normalizeStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter(
    (item): item is string =>
      typeof item === 'string' && item.trim().length > 0,
  )
}

function formatFileSize(value: number) {
  if (value >= 1024 * 1024) {
    return `${(value / 1024 / 1024).toFixed(1)} MB`
  }

  return `${Math.max(1, Math.round(value / 1024))} KB`
}
