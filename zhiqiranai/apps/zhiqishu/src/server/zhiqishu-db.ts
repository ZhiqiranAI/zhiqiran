import { getSql, withTransaction } from '@zhiqiran/db/client'
import type { SqlExecutor } from '@zhiqiran/db/client'
import {
  attachResourceFile,
  detachResourceFile,
  listResourceAttachments,
} from '@zhiqiran/db/repositories/resource-attachments-repository'
import { listFileAssetsByIds } from '@zhiqiran/db/repositories/file-assets-repository'

import type { AskMode } from '#/lib/auth'
import type {
  ResponseBlockRecord,
  SessionMessage,
  SessionQuestionImage,
  SessionRecord,
  SessionResponseRecord,
  SessionValidationReport,
} from '#/lib/sessions'
import type { UploadedImageAsset } from '#/lib/zhiqishu-protocol'
import {
  buildAssistantMessageFromBlocks,
  buildSessionTitle,
} from '#/lib/sessions'
import { buildQuestionImagePreviewUrl } from '#/server/zhiqishu-upload'

interface SessionRow {
  id: string
  user_id: string
  title: string
  subject: string
  mode: AskMode
  status: SessionRecord['status']
  latest_question: string | null
  latest_response_summary: string | null
  created_at: string
  updated_at: string
}

interface MessageRow {
  id: string
  session_id: string
  role: SessionMessage['role']
  content: string
  mode: AskMode | null
  created_at: string
}

interface ResponseRow {
  id: string
  session_id: string
  question_message_id: string | null
  answer_message_id: string | null
  strategy_summary: string | null
  has_verification: boolean
  has_summary: boolean
  status: SessionResponseRecord['status']
  created_at: string
  updated_at: string
}

interface ResponseBlockRow {
  id: string
  response_id: string
  block_type: ResponseBlockRecord['blockType']
  block_order: number
  title: string
  content: Record<string, unknown>
  render_hints: Record<string, unknown>
  status: ResponseBlockRecord['status']
}

interface ValidationReportRow {
  response_id: string
  score: SessionValidationReport['score']
  summary: string
  checks: string[]
  mistakes: string[]
  quality_rules: string[]
  degraded_reason: string | null
}

interface SessionListRow {
  id: string
  title: string
  mode: AskMode
  status: SessionRecord['status']
  latest_question: string | null
  created_at: string
  updated_at: string
  message_count: number
  response_count: number
}

export interface SessionListItem {
  id: string
  title: string
  mode: AskMode
  status: SessionRecord['status']
  latestQuestion: string | null
  createdAt: string
  updatedAt: string
  messageCount: number
  responseCount: number
}

export interface AskPersistenceState {
  sessionId: string
  questionMessageId: string
  responseId: string
}

type QueryExecutor = SqlExecutor

function mapMessage(row: MessageRow): SessionMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
    mode: row.mode ?? undefined,
  }
}

function mapBlock(row: ResponseBlockRow): ResponseBlockRecord {
  return {
    id: row.id,
    responseId: row.response_id,
    blockType: row.block_type,
    blockOrder: row.block_order,
    title: row.title,
    content: row.content,
    renderHints: row.render_hints,
    status: row.status,
  }
}

function mapValidationReport(
  row: ValidationReportRow | null | undefined,
): SessionValidationReport | null {
  if (!row) {
    return null
  }

  return {
    score: row.score,
    summary: row.summary,
    checks: row.checks,
    mistakes: row.mistakes,
    qualityRules: row.quality_rules,
    degradedReason: row.degraded_reason,
  }
}

function mapResponse(
  row: ResponseRow,
  blocks: ResponseBlockRecord[],
  validationReport: SessionValidationReport | null,
): SessionResponseRecord {
  return {
    id: row.id,
    questionMessageId: row.question_message_id,
    answerMessageId: row.answer_message_id,
    instruction: null,
    status: row.status,
    blocks,
    validationReport,
    summary: {
      hasVerification: row.has_verification,
      hasSummary: row.has_summary,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapSession(
  row: SessionRow,
  messages: SessionMessage[],
  questionImages: SessionQuestionImage[],
  responses: SessionResponseRecord[],
): SessionRecord {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    mode: row.mode,
    subject: 'math',
    status: row.status,
    messages,
    questionImages,
    responses,
    latestResponseId:
      responses.length > 0 ? responses[responses.length - 1].id : null,
    stageLabel: null,
    lastError: null,
  }
}

export function hasZhiqishuDatabase() {
  return Boolean(process.env.DATABASE_URL)
}

export async function recordZhiqishuAudit(input: {
  bizModule: string
  actorUserId: string | null
  action: string
  targetType: string
  targetId?: string | null
  payload?: Record<string, unknown>
}) {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  const { writeAuditLog } =
    await import('@zhiqiran/db/repositories/audit-logs-repository')

  return writeAuditLog({
    bizModule: input.bizModule,
    actorUserId: input.actorUserId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    payload: input.payload,
  })
}

async function getOwnedSessionRow(
  executor: QueryExecutor,
  sessionId: string,
  userId: string,
): Promise<SessionRow | null> {
  const rows = await executor<SessionRow[]>`
    select
      id,
      user_id,
      title,
      subject,
      mode,
      status,
      latest_question,
      latest_response_summary,
      created_at,
      updated_at
    from public.zhiqishu_sessions
    where id = ${sessionId}
      and user_id = ${userId}
    limit 1
  `

  return rows.length > 0 ? rows[0] : null
}

export async function listUserSessions(userId: string) {
  if (!hasZhiqishuDatabase()) {
    return [] satisfies SessionListItem[]
  }

  const sql = getSql()
  const rows = await sql<SessionListRow[]>`
    select
      s.id,
      s.title,
      s.mode,
      s.status,
      s.latest_question,
      s.created_at,
      s.updated_at,
      (
        select count(*)::int
        from public.zhiqishu_messages m
        where m.session_id = s.id
      ) as message_count,
      (
        select count(*)::int
        from public.zhiqishu_responses r
        where r.session_id = s.id
      ) as response_count
    from public.zhiqishu_sessions s
    where s.user_id = ${userId}
    order by s.updated_at desc
  `

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    mode: row.mode,
    status: row.status,
    latestQuestion: row.latest_question,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount: row.message_count,
    responseCount: row.response_count,
  }))
}

export async function getUserSessionDetail(sessionId: string, userId: string) {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  const sql = getSql()
  const sessionRow = await getOwnedSessionRow(sql, sessionId, userId)
  if (!sessionRow) {
    return null
  }

  const messages = await sql<MessageRow[]>`
    select
      id,
      session_id,
      role,
      content,
      mode,
      created_at
    from public.zhiqishu_messages
    where session_id = ${sessionId}
    order by created_at asc
  `

  const responses = await sql<ResponseRow[]>`
    select
      id,
      session_id,
      question_message_id,
      answer_message_id,
      strategy_summary,
      has_verification,
      has_summary,
      status,
      created_at,
      updated_at
    from public.zhiqishu_responses
    where session_id = ${sessionId}
    order by created_at asc
  `

  const responseIds = responses.map((item) => item.id)
  const blocks =
    responseIds.length === 0
      ? []
      : await sql<ResponseBlockRow[]>`
          select
            id,
            response_id,
            block_type,
            block_order,
            title,
            content,
            render_hints,
            status
          from public.zhiqishu_response_blocks
          where response_id in ${sql(responseIds)}
          order by block_order asc
        `

  const validationReports =
    responseIds.length === 0
      ? []
      : await sql<ValidationReportRow[]>`
          select
            response_id,
            score,
            summary,
            checks,
            mistakes,
            quality_rules,
            degraded_reason
          from public.zhiqishu_validation_reports
          where response_id in ${sql(responseIds)}
          order by response_id asc
        `
  const questionImages = await listSessionQuestionImages(sessionId, userId)

  const blockMap = new Map<string, ResponseBlockRecord[]>()
  for (const row of blocks) {
    const list = blockMap.get(row.response_id) ?? []
    list.push(mapBlock(row))
    blockMap.set(row.response_id, list)
  }
  const validationMap = new Map(
    validationReports.map((row) => [row.response_id, mapValidationReport(row)]),
  )

  return mapSession(
    sessionRow,
    messages.map(mapMessage),
    questionImages,
    responses.map((row) =>
      mapResponse(
        row,
        blockMap.get(row.id) ?? [],
        validationMap.get(row.id) ?? null,
      ),
    ),
  )
}

export async function createSessionRecord(input: {
  sessionId: string
  userId: string
  title?: string
  mode: AskMode
  question?: string | null
}): Promise<SessionRow | null> {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  const sql = getSql()
  const existing = await getOwnedSessionRow(sql, input.sessionId, input.userId)

  if (existing) {
    const [row] = await sql<SessionRow[]>`
      update public.zhiqishu_sessions
      set
        mode = ${input.mode},
        title = ${input.title?.trim() || existing.title},
        latest_question = ${input.question ?? existing.latest_question},
        updated_at = now()
      where id = ${input.sessionId}
        and user_id = ${input.userId}
      returning
        id,
        user_id,
        title,
        subject,
        mode,
        status,
        latest_question,
        latest_response_summary,
        created_at,
        updated_at
    `

    return row
  }

  const [row] = await sql<SessionRow[]>`
    insert into public.zhiqishu_sessions (
      id,
      user_id,
      title,
      subject,
      mode,
      status,
      latest_question
    )
    values (
      ${input.sessionId},
      ${input.userId},
      ${input.title?.trim() || buildSessionTitle(input.question ?? '')},
      ${'math'},
      ${input.mode},
      ${'running'},
      ${input.question ?? null}
    )
    returning
      id,
      user_id,
      title,
      subject,
      mode,
      status,
      latest_question,
      latest_response_summary,
      created_at,
      updated_at
  `

  return row
}

export async function deleteSessionRecord(sessionId: string, userId: string) {
  if (!hasZhiqishuDatabase()) {
    return false
  }

  const sql = getSql()
  const rows = await sql<{ id: string }[]>`
    delete from public.zhiqishu_sessions
    where id = ${sessionId}
      and user_id = ${userId}
    returning id
  `

  return rows.length > 0
}

export async function createAskPersistence(input: {
  sessionId: string
  responseId: string
  userId: string
  question: string
  mode: AskMode
}) {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  return withTransaction(async (tx) => {
    const sql = tx

    await createSessionRecord({
      sessionId: input.sessionId,
      userId: input.userId,
      mode: input.mode,
      question: input.question,
    })

    const [questionMessage] = await sql<MessageRow[]>`
      insert into public.zhiqishu_messages (
        session_id,
        user_id,
        role,
        content,
        mode
      )
      values (
        ${input.sessionId},
        ${input.userId},
        ${'user'},
        ${input.question},
        ${input.mode}
      )
      returning
        id,
        session_id,
        role,
        content,
        mode,
        created_at
    `

    await sql<ResponseRow[]>`
      insert into public.zhiqishu_responses (
        id,
        session_id,
        question_message_id,
        subject,
        status
      )
      values (
        ${input.responseId},
        ${input.sessionId},
        ${questionMessage.id},
        ${'math'},
        ${'streaming'}
      )
      returning
        id,
        session_id,
        question_message_id,
        answer_message_id,
        strategy_summary,
        has_verification,
        has_summary,
        status,
        created_at,
        updated_at
    `

    return {
      sessionId: input.sessionId,
      questionMessageId: questionMessage.id,
      responseId: input.responseId,
    } satisfies AskPersistenceState
  })
}

export async function persistResponseBlock(input: {
  responseId: string
  block: ResponseBlockRecord
}) {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  const sql = getSql()
  const [row] = await sql<ResponseBlockRow[]>`
    insert into public.zhiqishu_response_blocks (
      id,
      response_id,
      block_type,
      block_order,
      title,
      content,
      render_hints,
      status
    )
    values (
      ${input.block.id},
      ${input.responseId},
      ${input.block.blockType},
      ${input.block.blockOrder},
      ${input.block.title},
      ${JSON.stringify(input.block.content)}::jsonb,
      ${JSON.stringify(input.block.renderHints)}::jsonb,
      ${input.block.status}
    )
    on conflict (id) do update
    set
      title = excluded.title,
      content = excluded.content,
      render_hints = excluded.render_hints,
      status = excluded.status
    returning
      id,
      response_id,
      block_type,
      block_order,
      title,
      content,
      render_hints,
      status
  `

  return mapBlock(row)
}

export async function completeResponsePersistence(input: {
  sessionId: string
  responseId: string
  userId: string
  questionMessageId: string | null
  blocks: ResponseBlockRecord[]
  validationReport: SessionValidationReport | null
}) {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  return withTransaction(async (tx) => {
    const sql = tx
    const assistantMessage = buildAssistantMessageFromBlocks(
      input.blocks,
      '已完成本次讲解。',
    )
    const [answerMessage] = await sql<MessageRow[]>`
      insert into public.zhiqishu_messages (
        session_id,
        user_id,
        role,
        content
      )
      values (
        ${input.sessionId},
        ${input.userId},
        ${'assistant'},
        ${assistantMessage}
      )
      returning
        id,
        session_id,
        role,
        content,
        mode,
        created_at
    `

    const hasVerification = input.blocks.some(
      (item) => item.blockType === 'verification',
    )
    const hasSummary = input.blocks.some((item) => item.blockType === 'summary')

    await sql<ResponseRow[]>`
      update public.zhiqishu_responses
      set
        answer_message_id = ${answerMessage.id},
        strategy_summary = ${assistantMessage},
        has_verification = ${hasVerification},
        has_summary = ${hasSummary},
        status = ${'completed'},
        updated_at = now()
      where id = ${input.responseId}
    `

    await sql<SessionRow[]>`
      update public.zhiqishu_sessions
      set
        latest_response_summary = ${assistantMessage},
        status = ${'completed'},
        updated_at = now()
      where id = ${input.sessionId}
        and user_id = ${input.userId}
    `

    if (input.validationReport) {
      await sql<ValidationReportRow[]>`
        insert into public.zhiqishu_validation_reports (
          owner_type,
          owner_id,
          response_id,
          session_id,
          score,
          summary,
          checks,
          mistakes,
          quality_rules,
          degraded_reason
        )
        values (
          ${'response'},
          ${input.responseId},
          ${input.responseId},
          ${input.sessionId},
          ${input.validationReport.score},
          ${input.validationReport.summary},
          ${JSON.stringify(input.validationReport.checks)}::jsonb,
          ${JSON.stringify(input.validationReport.mistakes ?? [])}::jsonb,
          ${JSON.stringify(input.validationReport.qualityRules ?? [])}::jsonb,
          ${input.validationReport.degradedReason ?? null}
        )
        on conflict (response_id) do update
        set
          score = excluded.score,
          summary = excluded.summary,
          checks = excluded.checks,
          mistakes = excluded.mistakes,
          quality_rules = excluded.quality_rules,
          degraded_reason = excluded.degraded_reason
      `
    }

    return {
      answerMessageId: answerMessage.id,
      summary: {
        hasVerification,
        hasSummary,
      },
      validationReport: input.validationReport,
    }
  })
}

export async function attachQuestionImagesToSession(input: {
  sessionId: string
  userId: string
  fileAssetIds: string[]
  requestId?: string | null
}) {
  if (!hasZhiqishuDatabase() || input.fileAssetIds.length === 0) {
    return []
  }

  return Promise.all(
    input.fileAssetIds.map((fileAssetId, index) =>
      attachResourceFile({
        bizModule: 'zhiqishu.ask',
        ownerType: 'zhiqishu_session',
        ownerId: input.sessionId,
        fileAssetId,
        role: 'question_image',
        sortIndex: index,
        metadata: {
          sessionId: input.sessionId,
        },
        createdByUserId: input.userId,
        access: {
          actingUserId: input.userId,
          actorUserId: input.userId,
          requestId: input.requestId ?? null,
        },
      }),
    ),
  )
}

export async function detachQuestionImageFromSession(input: {
  sessionId: string
  userId: string
  fileAssetId: string
  requestId?: string | null
}) {
  if (!hasZhiqishuDatabase()) {
    return null
  }

  return detachResourceFile({
    bizModule: 'zhiqishu.ask',
    ownerType: 'zhiqishu_session',
    ownerId: input.sessionId,
    fileAssetId: input.fileAssetId,
    access: {
      actingUserId: input.userId,
      actorUserId: input.userId,
      requestId: input.requestId ?? null,
    },
  })
}

export async function listSessionQuestionImages(
  sessionId: string,
  userId: string,
): Promise<UploadedImageAsset[]> {
  if (!hasZhiqishuDatabase()) {
    return []
  }

  const attachments = await listResourceAttachments({
    bizModule: 'zhiqishu.ask',
    ownerType: 'zhiqishu_session',
    ownerId: sessionId,
    access: {
      actingUserId: userId,
      actorUserId: userId,
    },
  })

  const assetIds = attachments
    .filter((item) => item.role === 'question_image')
    .map((item) => item.fileAssetId)

  if (assetIds.length === 0) {
    return []
  }

  const assets = await listFileAssetsByIds({
    assetIds,
    access: {
      actingUserId: userId,
      actorUserId: userId,
    },
  })

  const byId = new Map(assets.map((item) => [item.id, item]))
  return assetIds.flatMap((fileAssetId) => {
    const asset = byId.get(fileAssetId)
    if (!asset) {
      return []
    }

    const localStorageKey =
      typeof asset.metadata.localStorageKey === 'string'
        ? asset.metadata.localStorageKey
        : asset.storagePath

    return [
      {
        fileAssetId: asset.id,
        url: buildQuestionImagePreviewUrl(localStorageKey, asset.mimeType),
        originalFilename: asset.originalFilename,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      } satisfies UploadedImageAsset,
    ]
  })
}
