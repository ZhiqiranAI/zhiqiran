import type { ExportProductRecord } from '@zhiqiran/types/export-products'

import type {
  ResponseBlockRecord,
  SessionQuestionImage,
  SessionValidationReport,
} from '#/lib/sessions'

export type ShareVisibility = 'public' | 'restricted' | 'private'
export type ZhiqishuExportFormat = 'markdown' | 'pdf' | 'docx'
export type AnimationJobStatus = 'queued' | 'running' | 'completed' | 'failed'
export type ResourceCategory =
  | 'question_image'
  | 'export'
  | 'animation'
  | 'share'

export interface ExportPayloadInput {
  sessionId: string
  responseId: string
  sessionTitle: string
  question: string
  summary: string
  blocks: ResponseBlockRecord[]
  questionImages: SessionQuestionImage[]
  validationReport: SessionValidationReport | null
}

export interface ExportTaskRequest {
  format: ZhiqishuExportFormat
  visibility: ShareVisibility
  payload: ExportPayloadInput
}

export interface ExportTaskResponse {
  product: ExportProductRecord
  shareCode: string | null
  shareUrl: string | null
  fileUrl: string | null
  manifest: {
    title: string
    format: ZhiqishuExportFormat
  }
  job: {
    id: string
    status: AnimationJobStatus | 'completed'
  }
}

export interface ShareResponsePayload {
  code: string
  visibility: ShareVisibility
  title: string
  summary: string
  content: string
  sessionId: string | null
  responseId: string | null
  format: string | null
  fileUrl: string | null
  createdAt: string
}

export interface AnimationTemplateRecord {
  id: string
  name: string
  description: string
  style: 'board' | 'timeline' | 'spotlight'
  accentColor: string
}

export interface AnimationKeyframeRecord {
  id: string
  atMs: number
  title: string
  caption: string
  focusBlockId: string | null
  focusAnchor: string | null
}

export interface AnimationValidationResult {
  score: 'pass' | 'warn'
  checks: string[]
  issues: string[]
}

export interface AnimationJobRecord {
  id: string
  sessionId: string
  responseId: string
  ownerUserId: string
  title: string
  templateId: string
  status: AnimationJobStatus
  keyframes: AnimationKeyframeRecord[]
  validation: AnimationValidationResult
  replayUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface AnimationJobRequest {
  sessionId: string
  responseId: string
  title: string
  templateId: string
  blocks: ResponseBlockRecord[]
}

export interface ResourceArchiveRecord {
  id: string
  category: ResourceCategory
  title: string
  summary: string
  createdAt: string
  sessionId: string | null
  responseId: string | null
  fileUrl: string | null
  shareUrl: string | null
  replayUrl: string | null
  keywords: string[]
  metadata: Record<string, unknown>
}

export interface AdminTemplateSummary {
  templates: AnimationTemplateRecord[]
  exportFormats: ZhiqishuExportFormat[]
}

export interface AdminMetricSummary {
  activeJobs: number
  completedJobs: number
  failedJobs: number
  exportCount: number
  animationCount: number
  resourceCount: number
  shareCount: number
}
