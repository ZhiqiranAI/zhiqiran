import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { getSql } from '@zhiqiran/db/client'
import { createBackgroundJob } from '@zhiqiran/db/repositories/background-jobs-repository'
import { createExportProduct } from '@zhiqiran/db/repositories/export-products-repository'
import {
  createDocxExportDescriptor,
  createExportManifest,
  createPdfExportDescriptor,
  renderMarkdownDocument,
} from '@zhiqiran/export'
import {
  incrementPlatformCounter,
  recordPlatformDuration,
} from '@zhiqiran/observability/metrics'
import type { ExportProductRecord } from '@zhiqiran/types/export-products'

import type { AppRequestIdentity } from '#/server/auth'
import type {
  AdminMetricSummary,
  AdminTemplateSummary,
  AnimationJobRecord,
  AnimationJobRequest,
  AnimationKeyframeRecord,
  AnimationTemplateRecord,
  ExportTaskRequest,
  ExportTaskResponse,
  ResourceArchiveRecord,
  ResourceCategory,
  ShareResponsePayload,
  ShareVisibility,
} from '#/lib/zhiqishu-stage3'
import { buildResponseBlockText } from '#/lib/sessions'

const EXPORTS_ROOT = path.resolve(process.cwd(), '.generated/zhiqishu/exports')
const ANIMATIONS_ROOT = path.resolve(
  process.cwd(),
  '.generated/zhiqishu/animations',
)

interface FallbackExportEntry {
  product: ExportProductRecord
  ownerUserId: string
  shareCode: string | null
  visibility: ShareVisibility
  filePath: string
  content: string
  summary: string
  sessionId: string
  responseId: string
}

interface ExportProductRow {
  id: string
  owner_user_id: string | null
  title: string
  content: string | null
  metadata: Record<string, unknown>
  format: string | null
  file_url: string | null
  created_at: string
}

interface BackgroundJobRow {
  id: string
  owner_user_id: string | null
  owner_id: string | null
  status: string
  payload: Record<string, unknown>
  result: Record<string, unknown>
  error_message: string | null
  created_at: string
  updated_at: string
}

interface FileAssetRow {
  id: string
  original_filename: string
  mime_type: string | null
  file_size: number
  created_at: string
  metadata: Record<string, unknown>
}

const fallbackExports = new Map<string, FallbackExportEntry>()
const fallbackAnimationJobs = new Map<string, AnimationJobRecord>()

export const ANIMATION_TEMPLATES: AnimationTemplateRecord[] = [
  {
    id: 'board-clean',
    name: '板书讲解',
    description: '适合课堂推导，逐步突出关键结论与中间依据。',
    style: 'board',
    accentColor: '#67e8f9',
  },
  {
    id: 'timeline-focus',
    name: '时间线聚焦',
    description: '按步骤播放，适合复盘整条解题链路。',
    style: 'timeline',
    accentColor: '#a78bfa',
  },
  {
    id: 'spotlight-visual',
    name: '图形聚焦',
    description: '优先强调图像与关键帧联动，适合动画讲解。',
    style: 'spotlight',
    accentColor: '#fbbf24',
  },
]

function hasDatabaseConfig() {
  return Boolean(process.env.DATABASE_URL)
}

function safeShareCode() {
  return randomUUID().replace(/-/g, '').slice(0, 10)
}

function nowIso() {
  return new Date().toISOString()
}

function sanitizeFilename(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, '-')
    .replace(/^-+|-+$/g, '')

  return normalized || 'export'
}

function createDownloadFileName(title: string, format: string) {
  if (format === 'markdown') {
    return `${sanitizeFilename(title)}.md`
  }

  if (format === 'pdf') {
    return `${sanitizeFilename(title)}.json`
  }

  return `${sanitizeFilename(title)}.json`
}

function buildExportSummary(request: ExportTaskRequest) {
  const validationSummary = request.payload.validationReport?.summary
  return [
    request.payload.summary,
    validationSummary,
    request.payload.questionImages.length > 0
      ? `已包含 ${request.payload.questionImages.length} 张题图引用。`
      : null,
  ]
    .filter(
      (item): item is string => typeof item === 'string' && item.length > 0,
    )
    .join(' ')
}

function buildMarkdownBody(request: ExportTaskRequest) {
  const questionImages = request.payload.questionImages
    .map(
      (item, index) =>
        `${index + 1}. ${item.originalFilename} (${item.mimeType ?? 'image/*'}, ${Math.max(1, Math.round(item.fileSize / 1024))} KB)`,
    )
    .join('\n')

  const blocks = request.payload.blocks
    .map((block) => {
      const body = buildResponseBlockText(block.content)
      const bullets = Array.isArray(block.content.bullets)
        ? block.content.bullets.map((item) => `- ${item}`).join('\n')
        : ''
      const steps = Array.isArray(block.content.steps)
        ? block.content.steps
            .map((item, index) => `${index + 1}. ${item}`)
            .join('\n')
        : ''

      return `## ${block.title}\n\n${[body, bullets, steps].filter(Boolean).join('\n\n')}`
    })
    .join('\n\n')

  const validation = request.payload.validationReport
    ? [
        '## 验证报告',
        '',
        `- 结论：${request.payload.validationReport.summary}`,
        ...request.payload.validationReport.checks.map((item) => `- ${item}`),
      ].join('\n')
    : ''

  return [
    `题目：${request.payload.question}`,
    '',
    questionImages ? `题图：\n${questionImages}` : '',
    '',
    blocks,
    '',
    validation,
  ]
    .filter(Boolean)
    .join('\n')
}

async function writeExportArtifact(input: {
  exportId: string
  title: string
  format: ExportTaskRequest['format']
  body: string
  metadata: Record<string, unknown>
}) {
  await mkdir(EXPORTS_ROOT, { recursive: true })

  const baseName = `${input.exportId}-${sanitizeFilename(input.title)}`
  const extension = input.format === 'markdown' ? 'md' : 'json'
  const filePath = path.join(EXPORTS_ROOT, `${baseName}.${extension}`)
  const content =
    input.format === 'markdown'
      ? input.body
      : JSON.stringify(
          {
            title: input.title,
            format: input.format,
            metadata: input.metadata,
            body: input.body,
          },
          null,
          2,
        )

  await writeFile(filePath, content, 'utf8')
  return {
    filePath,
    content,
  }
}

function toFileUrl(exportId: string) {
  return `/api/zhiqishu/exports/${exportId}/file`
}

function toReplayUrl(jobId: string) {
  return `/app/resources?animationJobId=${jobId}`
}

function toShareUrl(shareCode: string) {
  return `/share/${shareCode}`
}

function normalizeVisibility(value: unknown): ShareVisibility {
  return value === 'public' || value === 'restricted' ? value : 'private'
}

function readMetadataString(
  metadata: Record<string, unknown>,
  key: string,
): string | null {
  const value = metadata[key]
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function readMetadataObject(
  metadata: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const value = metadata[key]
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function readRecordString(record: Record<string, unknown>, key: string) {
  const value = record[key]
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function normalizeAnimationStatus(value: string): AnimationJobRecord['status'] {
  return value === 'queued' ||
    value === 'running' ||
    value === 'completed' ||
    value === 'failed'
    ? value
    : 'queued'
}

function buildSharePayloadFromExport(input: {
  shareCode: string
  visibility: ShareVisibility
  product: ExportProductRecord
  content: string
}) {
  const metadata = input.product.metadata
  const payload = readMetadataObject(metadata, 'payload')
  return {
    code: input.shareCode,
    visibility: input.visibility,
    title: input.product.title,
    summary: readMetadataString(metadata, 'summary') ?? input.product.title,
    content: input.content,
    sessionId: readMetadataString(payload, 'sessionId'),
    responseId: readMetadataString(payload, 'responseId'),
    format: input.product.format,
    fileUrl: input.product.fileUrl,
    createdAt: input.product.createdAt,
  } satisfies ShareResponsePayload
}

function buildAnimationKeyframes(input: AnimationJobRequest) {
  return input.blocks
    .filter((block) =>
      [
        'problem_understanding',
        'strategy_analysis',
        'step_explanation',
        'chart',
        'geogebra',
        'illustration',
        'summary',
      ].includes(block.blockType),
    )
    .slice(0, 6)
    .map((block, index) => {
      const anchor =
        typeof block.renderHints.anchorKey === 'string'
          ? block.renderHints.anchorKey
          : null
      return {
        id: randomUUID(),
        atMs: index * 1800,
        title: block.title,
        caption:
          buildResponseBlockText(block.content) ||
          `${block.title} 已加入动画回放时间线。`,
        focusBlockId: block.id,
        focusAnchor: anchor,
      } satisfies AnimationKeyframeRecord
    })
}

function validateAnimationKeyframes(
  keyframes: AnimationKeyframeRecord[],
  blocks: AnimationJobRequest['blocks'],
) {
  const issues: string[] = []
  if (keyframes.length < 3) {
    issues.push('关键帧数量少于 3 帧，建议补充更多过程分镜。')
  }

  if (!blocks.some((block) => block.blockType === 'summary')) {
    issues.push('动画结果缺少总结收束帧。')
  }

  return {
    score: issues.length === 0 ? 'pass' : 'warn',
    checks: [
      '至少包含题目理解或策略分析帧',
      '至少包含步骤说明帧',
      '应包含总结或收束帧',
    ],
    issues,
  } satisfies AnimationJobRecord['validation']
}

async function writeAnimationArtifact(job: AnimationJobRecord) {
  await mkdir(ANIMATIONS_ROOT, { recursive: true })
  const filePath = path.join(ANIMATIONS_ROOT, `${job.id}.json`)
  await writeFile(
    filePath,
    JSON.stringify(
      {
        title: job.title,
        templateId: job.templateId,
        keyframes: job.keyframes,
        validation: job.validation,
      },
      null,
      2,
    ),
    'utf8',
  )
  return filePath
}

export async function createExportTask(input: {
  identity: AppRequestIdentity
  request: ExportTaskRequest
}) {
  const startedAt = Date.now()
  const shareCode =
    input.request.visibility === 'private' ? null : safeShareCode()
  const title = `${input.request.payload.sessionTitle} 导出`
  const exportId = randomUUID()
  const jobId = randomUUID()
  const summary = buildExportSummary(input.request)
  const payloadBody = buildMarkdownBody(input.request)
  const manifest = createExportManifest({
    title,
    format: input.request.format,
    storagePath: null,
    shareCode,
    shareSite: shareCode ? 'zhiqishu' : undefined,
    metadata: {
      sessionId: input.request.payload.sessionId,
      responseId: input.request.payload.responseId,
      visibility: input.request.visibility,
    },
  })

  const descriptor =
    input.request.format === 'pdf'
      ? createPdfExportDescriptor(manifest)
      : input.request.format === 'docx'
        ? createDocxExportDescriptor(manifest)
        : null

  const renderedContent =
    input.request.format === 'markdown'
      ? renderMarkdownDocument({
          manifest,
          body: payloadBody,
        })
      : JSON.stringify(descriptor, null, 2)

  const artifact = await writeExportArtifact({
    exportId,
    title,
    format: input.request.format,
    body: renderedContent,
    metadata: {
      summary,
      payload: {
        sessionId: input.request.payload.sessionId,
        responseId: input.request.payload.responseId,
      },
    },
  })

  let product: ExportProductRecord

  if (hasDatabaseConfig()) {
    try {
      await createBackgroundJob({
        bizModule: 'zhiqishu.export',
        queueName: 'zhiqishu-export',
        jobType: 'generate_export',
        ownerType: 'zhiqishu_session',
        ownerId: input.request.payload.sessionId,
        ownerUserId: input.identity.userId,
        payload: {
          format: input.request.format,
          visibility: input.request.visibility,
          responseId: input.request.payload.responseId,
        },
      })
      product = await createExportProduct({
        bizModule: 'zhiqishu.export',
        ownerType: 'zhiqishu_session',
        ownerId: input.request.payload.sessionId,
        ownerUserId: input.identity.userId,
        type: 'solution_export',
        subtype: input.request.format,
        title,
        content: renderedContent,
        options: {
          format: input.request.format,
          visibility: input.request.visibility,
          downloadFileName: createDownloadFileName(title, input.request.format),
        },
        metadata: {
          shareCode,
          visibility: input.request.visibility,
          summary,
          payload: {
            sessionId: input.request.payload.sessionId,
            responseId: input.request.payload.responseId,
          },
        },
        format: input.request.format,
        fileUrl: toFileUrl(exportId),
        shareCode,
        shareSite: shareCode ? 'zhiqishu' : undefined,
      })
    } catch {
      product = buildFallbackExportProduct({
        exportId,
        ownerUserId: input.identity.userId ?? 'anonymous',
        title,
        content: renderedContent,
        format: input.request.format,
        fileUrl: toFileUrl(exportId),
        shareCode,
        visibility: input.request.visibility,
        sessionId: input.request.payload.sessionId,
        responseId: input.request.payload.responseId,
        summary,
      })
    }
  } else {
    product = buildFallbackExportProduct({
      exportId,
      ownerUserId: input.identity.userId ?? 'anonymous',
      title,
      content: renderedContent,
      format: input.request.format,
      fileUrl: toFileUrl(exportId),
      shareCode,
      visibility: input.request.visibility,
      sessionId: input.request.payload.sessionId,
      responseId: input.request.payload.responseId,
      summary,
    })
  }

  fallbackExports.set(product.id, {
    product,
    ownerUserId: input.identity.userId ?? 'anonymous',
    shareCode,
    visibility: input.request.visibility,
    filePath: artifact.filePath,
    content: renderedContent,
    summary,
    sessionId: input.request.payload.sessionId,
    responseId: input.request.payload.responseId,
  })

  incrementPlatformCounter('zhiqishu.exports.created', 1, {
    format: input.request.format,
    visibility: input.request.visibility,
  })
  recordPlatformDuration('zhiqishu.exports.duration', Date.now() - startedAt, {
    format: input.request.format,
  })

  return {
    product,
    shareCode,
    shareUrl: shareCode ? toShareUrl(shareCode) : null,
    fileUrl: product.fileUrl,
    manifest: {
      title: manifest.title,
      format: manifest.format,
    },
    job: {
      id: jobId,
      status: 'completed',
    },
  } satisfies ExportTaskResponse
}

function buildFallbackExportProduct(input: {
  exportId: string
  ownerUserId: string
  title: string
  content: string
  format: string
  fileUrl: string
  shareCode: string | null
  visibility: ShareVisibility
  sessionId: string
  responseId: string
  summary: string
}) {
  return {
    id: input.exportId,
    bizModule: 'zhiqishu.export',
    ownerType: 'zhiqishu_session',
    ownerId: input.sessionId,
    ownerUserId: input.ownerUserId,
    projectId: null,
    type: 'solution_export',
    subtype: input.format,
    title: input.title,
    content: input.content,
    options: {
      format: input.format,
      visibility: input.visibility,
      downloadFileName: createDownloadFileName(input.title, input.format),
    },
    metadata: {
      shareCode: input.shareCode,
      visibility: input.visibility,
      summary: input.summary,
      payload: {
        sessionId: input.sessionId,
        responseId: input.responseId,
      },
    },
    format: input.format,
    fileUrl: input.fileUrl,
    createdAt: nowIso(),
  } satisfies ExportProductRecord
}

export async function getExportArtifact(input: {
  exportId: string
  identity: AppRequestIdentity
}) {
  const fallback = fallbackExports.get(input.exportId)
  if (fallback) {
    enforceExportOwnership(fallback.ownerUserId, input.identity)
    return {
      content: fallback.content,
      format: fallback.product.format ?? 'markdown',
      title: fallback.product.title,
      downloadFileName:
        (fallback.product.options.downloadFileName as string | undefined) ??
        createDownloadFileName(
          fallback.product.title,
          fallback.product.format ?? 'markdown',
        ),
    }
  }

  if (!hasDatabaseConfig()) {
    return null
  }

  const row = await getExportRowById(input.exportId)
  if (!row) {
    return null
  }

  enforceExportOwnership(row.owner_user_id, input.identity)
  return {
    content: row.content ?? '',
    format: row.format ?? 'markdown',
    title: row.title,
    downloadFileName:
      readMetadataString(
        readMetadataObject(row.metadata, 'options'),
        'downloadFileName',
      ) ?? createDownloadFileName(row.title, row.format ?? 'markdown'),
  }
}

function enforceExportOwnership(
  ownerUserId: string | null,
  identity: AppRequestIdentity,
) {
  if (identity.isAdmin) {
    return
  }

  if (!identity.userId || ownerUserId !== identity.userId) {
    throw new Error('无权访问该导出内容。')
  }
}

async function getExportRowById(
  exportId: string,
): Promise<ExportProductRow | null> {
  const sql = getSql()
  const rows = await sql<ExportProductRow[]>`
    select
      id,
      owner_user_id,
      title,
      content,
      metadata,
      format,
      file_url,
      created_at
    from public.export_products
    where id = ${exportId}
      and biz_module = ${'zhiqishu.export'}
    limit 1
  `
  return rows.length > 0 ? rows[0] : null
}

export async function resolveSharePayload(input: {
  shareCode: string
  identity: AppRequestIdentity | null
}) {
  const fallback = [...fallbackExports.values()].find(
    (item) => item.shareCode === input.shareCode,
  )

  if (fallback) {
    enforceShareAccess(
      fallback.visibility,
      fallback.ownerUserId,
      input.identity,
    )
    return buildSharePayloadFromExport({
      shareCode: input.shareCode,
      visibility: fallback.visibility,
      product: fallback.product,
      content: fallback.content,
    })
  }

  if (!hasDatabaseConfig()) {
    return null
  }

  const sql = getSql()
  const rows = await sql<ExportProductRow[]>`
    select
      id,
      owner_user_id,
      title,
      content,
      metadata,
      format,
      file_url,
      created_at
    from public.export_products
    where biz_module = ${'zhiqishu.export'}
      and metadata->>'shareCode' = ${input.shareCode}
    order by created_at desc
    limit 1
  `
  const row = rows.length > 0 ? rows[0] : null
  if (!row) {
    return null
  }

  const visibility = normalizeVisibility(row.metadata.visibility)
  enforceShareAccess(visibility, row.owner_user_id, input.identity)

  const product: ExportProductRecord = {
    id: row.id,
    bizModule: 'zhiqishu.export',
    ownerType: 'zhiqishu_session',
    ownerId: readMetadataString(
      readMetadataObject(row.metadata, 'payload'),
      'sessionId',
    ),
    ownerUserId: row.owner_user_id,
    projectId: null,
    type: 'solution_export',
    subtype: row.format,
    title: row.title,
    content: row.content,
    options: {},
    metadata: row.metadata,
    format: row.format,
    fileUrl: row.file_url,
    createdAt: row.created_at,
  }

  return buildSharePayloadFromExport({
    shareCode: input.shareCode,
    visibility,
    product,
    content: row.content ?? '',
  })
}

function enforceShareAccess(
  visibility: ShareVisibility,
  ownerUserId: string | null,
  identity: AppRequestIdentity | null,
) {
  if (visibility === 'public') {
    return
  }

  if (visibility === 'restricted') {
    if (identity?.isAuthenticated) {
      return
    }
    throw new Error('当前分享仅对已登录用户开放。')
  }

  if (
    identity?.isAdmin ||
    (identity?.userId && identity.userId === ownerUserId)
  ) {
    return
  }

  throw new Error('当前分享为私有内容，无权访问。')
}

export function listAnimationTemplates() {
  return ANIMATION_TEMPLATES
}

export async function createAnimationJob(input: {
  identity: AppRequestIdentity
  request: AnimationJobRequest
}) {
  const startedAt = Date.now()
  const keyframes = buildAnimationKeyframes(input.request)
  const validation = validateAnimationKeyframes(keyframes, input.request.blocks)
  const jobId = randomUUID()
  const createdAt = nowIso()
  const job: AnimationJobRecord = {
    id: jobId,
    sessionId: input.request.sessionId,
    responseId: input.request.responseId,
    ownerUserId: input.identity.userId ?? 'anonymous',
    title: input.request.title,
    templateId: input.request.templateId,
    status: 'completed',
    keyframes,
    validation,
    replayUrl: toReplayUrl(jobId),
    createdAt,
    updatedAt: createdAt,
  }

  await writeAnimationArtifact(job)
  fallbackAnimationJobs.set(job.id, job)

  if (hasDatabaseConfig()) {
    try {
      const backgroundJob = await createBackgroundJob({
        bizModule: 'zhiqishu.animation',
        queueName: 'zhiqishu-animation',
        jobType: 'render_animation',
        ownerType: 'zhiqishu_response',
        ownerId: input.request.responseId,
        ownerUserId: input.identity.userId,
        payload: {
          title: input.request.title,
          templateId: input.request.templateId,
          sessionId: input.request.sessionId,
          responseId: input.request.responseId,
        },
      })

      const sql = getSql()
      await sql`
        update public.background_jobs
        set
          status = 'completed',
          result = ${JSON.stringify({
            replayUrl: job.replayUrl,
            keyframes: job.keyframes,
            validation: job.validation,
          })}::jsonb,
          error_message = null,
          started_at = now(),
          finished_at = now(),
          updated_at = now()
        where id = ${backgroundJob.id}
      `
    } catch {
      // 无法写库时保留内存态回退
    }
  }

  incrementPlatformCounter('zhiqishu.animations.created', 1, {
    templateId: input.request.templateId,
  })
  recordPlatformDuration(
    'zhiqishu.animations.duration',
    Date.now() - startedAt,
    { templateId: input.request.templateId },
  )

  return job
}

export async function getAnimationJob(input: {
  jobId: string
  identity: AppRequestIdentity
}) {
  const fallback = fallbackAnimationJobs.get(input.jobId)
  if (fallback) {
    enforceAnimationOwnership(fallback.ownerUserId, input.identity)
    return fallback
  }

  if (!hasDatabaseConfig()) {
    return null
  }

  const row = await getBackgroundJobRow(input.jobId)
  if (!row) {
    return null
  }

  enforceAnimationOwnership(row.owner_user_id, input.identity)
  const result = row.result
  return {
    id: row.id,
    sessionId: readRecordString(row.payload, 'sessionId') ?? '',
    responseId:
      readRecordString(row.payload, 'responseId') ?? row.owner_id ?? '',
    ownerUserId: row.owner_user_id ?? 'anonymous',
    title: readRecordString(row.payload, 'title') ?? '动画任务',
    templateId: readRecordString(row.payload, 'templateId') ?? 'board-clean',
    status: normalizeAnimationStatus(row.status),
    keyframes: Array.isArray(result.keyframes)
      ? (result.keyframes as AnimationKeyframeRecord[])
      : [],
    validation:
      result.validation && typeof result.validation === 'object'
        ? (result.validation as AnimationJobRecord['validation'])
        : {
            score: 'warn',
            checks: ['关键帧校验结果缺失'],
            issues: ['未找到动画校验结果。'],
          },
    replayUrl:
      typeof result.replayUrl === 'string'
        ? result.replayUrl
        : toReplayUrl(row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } satisfies AnimationJobRecord
}

function enforceAnimationOwnership(
  ownerUserId: string | null,
  identity: AppRequestIdentity,
) {
  if (identity.isAdmin) {
    return
  }

  if (!identity.userId || ownerUserId !== identity.userId) {
    throw new Error('无权访问该动画任务。')
  }
}

async function getBackgroundJobRow(
  jobId: string,
): Promise<BackgroundJobRow | null> {
  const sql = getSql()
  const rows = await sql<BackgroundJobRow[]>`
    select
      id,
      owner_user_id,
      owner_id,
      status,
      payload,
      result,
      error_message,
      created_at,
      updated_at
    from public.background_jobs
    where id = ${jobId}
      and biz_module = ${'zhiqishu.animation'}
    limit 1
  `
  return rows.length > 0 ? rows[0] : null
}

export async function listUserResources(input: {
  identity: AppRequestIdentity
  query?: string | null
  category?: ResourceCategory | null
}) {
  const fallbackResources = buildFallbackResources(input.identity.userId ?? '')
  const dbResources = hasDatabaseConfig()
    ? await buildDatabaseResources(input.identity)
    : []
  const resources = [...dbResources, ...fallbackResources]
    .filter(
      (item, index, list) =>
        list.findIndex((target) => target.id === item.id) === index,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return resources.filter((item) => {
    const query = input.query?.trim().toLowerCase()
    const matchesQuery = query
      ? [item.title, item.summary, ...item.keywords]
          .join(' ')
          .toLowerCase()
          .includes(query)
      : true
    const matchesCategory = input.category
      ? item.category === input.category
      : true
    return matchesQuery && matchesCategory
  })
}

function buildFallbackResources(userId: string) {
  const exportResources = [...fallbackExports.values()]
    .filter((item) => item.ownerUserId === userId)
    .map((item) => buildResourceFromExport(item.product, item.shareCode))
  const animationResources = [...fallbackAnimationJobs.values()]
    .filter((item) => item.ownerUserId === userId)
    .map((item) => buildResourceFromAnimation(item))

  return [...exportResources, ...animationResources]
}

async function buildDatabaseResources(identity: AppRequestIdentity) {
  const sql = getSql()
  const exportsPromise = sql<ExportProductRow[]>`
    select
      id,
      owner_user_id,
      title,
      content,
      metadata,
      format,
      file_url,
      created_at
    from public.export_products
    where biz_module = ${'zhiqishu.export'}
      and (${identity.isAdmin ? null : identity.userId}::uuid is null or owner_user_id = ${identity.userId})
    order by created_at desc
    limit 50
  `
  const jobsPromise = sql<BackgroundJobRow[]>`
    select
      id,
      owner_user_id,
      owner_id,
      status,
      payload,
      result,
      error_message,
      created_at,
      updated_at
    from public.background_jobs
    where biz_module = ${'zhiqishu.animation'}
      and (${identity.isAdmin ? null : identity.userId}::uuid is null or owner_user_id = ${identity.userId})
    order by created_at desc
    limit 50
  `
  const fileAssetsPromise = sql<FileAssetRow[]>`
    select
      id,
      original_filename,
      mime_type,
      file_size,
      created_at,
      metadata
    from public.file_assets
    where (${identity.isAdmin ? null : identity.userId}::uuid is null or created_by_user_id = ${identity.userId})
      and coalesce(metadata->>'bizModule', '') = ${'zhiqishu.upload'}
    order by created_at desc
    limit 50
  `

  const [exportsRows, jobRows, fileRows] = await Promise.all([
    exportsPromise,
    jobsPromise,
    fileAssetsPromise,
  ])

  return [
    ...exportsRows.map((row) =>
      buildResourceFromExport(
        {
          id: row.id,
          bizModule: 'zhiqishu.export',
          ownerType: 'zhiqishu_session',
          ownerId: readMetadataString(
            readMetadataObject(row.metadata, 'payload'),
            'sessionId',
          ),
          ownerUserId: row.owner_user_id,
          projectId: null,
          type: 'solution_export',
          subtype: row.format,
          title: row.title,
          content: row.content,
          options: {},
          metadata: row.metadata,
          format: row.format,
          fileUrl: row.file_url,
          createdAt: row.created_at,
        },
        readMetadataString(row.metadata, 'shareCode'),
      ),
    ),
    ...jobRows.map((row) =>
      buildResourceFromAnimation({
        id: row.id,
        sessionId: readRecordString(row.payload, 'sessionId') ?? '',
        responseId: readRecordString(row.payload, 'responseId') ?? '',
        ownerUserId: row.owner_user_id ?? 'anonymous',
        title: readRecordString(row.payload, 'title') ?? '动画任务',
        templateId:
          readRecordString(row.payload, 'templateId') ?? 'board-clean',
        status: normalizeAnimationStatus(row.status),
        keyframes: Array.isArray(row.result.keyframes)
          ? (row.result.keyframes as AnimationKeyframeRecord[])
          : [],
        validation:
          row.result.validation && typeof row.result.validation === 'object'
            ? (row.result.validation as AnimationJobRecord['validation'])
            : {
                score: 'warn',
                checks: ['关键帧校验结果缺失'],
                issues: ['未找到关键帧校验结果。'],
              },
        replayUrl:
          typeof row.result.replayUrl === 'string'
            ? row.result.replayUrl
            : toReplayUrl(row.id),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    ),
    ...fileRows.map(
      (row) =>
        ({
          id: `asset_${row.id}`,
          category: 'question_image',
          title: row.original_filename,
          summary: '图片题资产，可继续用于提问、导出或资源复用。',
          createdAt: row.created_at,
          sessionId: readMetadataString(row.metadata, 'sessionId'),
          responseId: null,
          fileUrl: null,
          shareUrl: null,
          replayUrl: null,
          keywords: ['题图', row.mime_type ?? 'image'],
          metadata: {
            fileAssetId: row.id,
            mimeType: row.mime_type,
            fileSize: row.file_size,
          },
        }) satisfies ResourceArchiveRecord,
    ),
  ]
}

function buildResourceFromExport(
  product: ExportProductRecord,
  shareCode: string | null,
) {
  const payload = readMetadataObject(product.metadata, 'payload')
  return {
    id: `export_${product.id}`,
    category: 'export',
    title: product.title,
    summary:
      readMetadataString(product.metadata, 'summary') ?? '结构化讲解导出产物',
    createdAt: product.createdAt,
    sessionId: readMetadataString(payload, 'sessionId'),
    responseId: readMetadataString(payload, 'responseId'),
    fileUrl: product.fileUrl,
    shareUrl: shareCode ? toShareUrl(shareCode) : null,
    replayUrl: null,
    keywords: ['导出', product.format ?? 'markdown', product.subtype ?? ''],
    metadata: {
      exportProductId: product.id,
      visibility: normalizeVisibility(product.metadata.visibility),
      format: product.format,
    },
  } satisfies ResourceArchiveRecord
}

function buildResourceFromAnimation(job: AnimationJobRecord) {
  return {
    id: `animation_${job.id}`,
    category: 'animation',
    title: job.title,
    summary:
      job.validation.score === 'pass'
        ? '动画任务已完成，可直接回放。'
        : '动画任务已完成，但关键帧校验仍有提醒。',
    createdAt: job.createdAt,
    sessionId: job.sessionId,
    responseId: job.responseId,
    fileUrl: null,
    shareUrl: null,
    replayUrl: job.replayUrl,
    keywords: ['动画', '关键帧', job.templateId],
    metadata: {
      templateId: job.templateId,
      validation: job.validation,
      keyframeCount: job.keyframes.length,
    },
  } satisfies ResourceArchiveRecord
}

export async function listAdminJobs(identity: AppRequestIdentity) {
  if (!identity.isAdmin) {
    throw new Error('Forbidden')
  }

  const fallbackJobs = [...fallbackAnimationJobs.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )

  if (!hasDatabaseConfig()) {
    return fallbackJobs
  }

  const sql = getSql()
  const rows = await sql<BackgroundJobRow[]>`
    select
      id,
      owner_user_id,
      owner_id,
      status,
      payload,
      result,
      error_message,
      created_at,
      updated_at
    from public.background_jobs
    where biz_module in (${sql(['zhiqishu.animation', 'zhiqishu.export'])})
    order by created_at desc
    limit 100
  `

  return rows.map((row) => ({
    id: row.id,
    sessionId: readRecordString(row.payload, 'sessionId') ?? '',
    responseId: readRecordString(row.payload, 'responseId') ?? '',
    ownerUserId: row.owner_user_id ?? 'anonymous',
    title:
      readRecordString(row.payload, 'title') ??
      readRecordString(row.payload, 'format') ??
      '任务',
    templateId: readRecordString(row.payload, 'templateId') ?? 'n/a',
    status: normalizeAnimationStatus(row.status),
    keyframes: Array.isArray(row.result.keyframes)
      ? (row.result.keyframes as AnimationKeyframeRecord[])
      : [],
    validation:
      row.result.validation && typeof row.result.validation === 'object'
        ? (row.result.validation as AnimationJobRecord['validation'])
        : {
            score: 'warn',
            checks: ['任务结果未包含校验项'],
            issues: row.error_message ? [row.error_message] : [],
          },
    replayUrl:
      typeof row.result.replayUrl === 'string' ? row.result.replayUrl : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
}

export function getAdminTemplateSummary(): AdminTemplateSummary {
  return {
    templates: ANIMATION_TEMPLATES,
    exportFormats: ['markdown', 'pdf', 'docx'],
  }
}

export async function getAdminMetricSummary(
  identity: AppRequestIdentity,
): Promise<AdminMetricSummary> {
  if (!identity.isAdmin) {
    throw new Error('Forbidden')
  }

  const resources = await listUserResources({
    identity: {
      ...identity,
      userId: identity.userId,
      isAdmin: true,
    },
  })
  const jobs = await listAdminJobs(identity)

  const exportCount = resources.filter(
    (item) => item.category === 'export',
  ).length
  const animationCount = resources.filter(
    (item) => item.category === 'animation',
  ).length
  const shareCount = resources.filter((item) => item.shareUrl).length

  return {
    activeJobs: jobs.filter((item) =>
      ['queued', 'running'].includes(item.status),
    ).length,
    completedJobs: jobs.filter((item) => item.status === 'completed').length,
    failedJobs: jobs.filter((item) => item.status === 'failed').length,
    exportCount,
    animationCount,
    resourceCount: resources.length,
    shareCount,
  }
}

export async function readAnimationArtifact(jobId: string) {
  const filePath = path.join(ANIMATIONS_ROOT, `${jobId}.json`)
  return readFile(filePath, 'utf8')
}
