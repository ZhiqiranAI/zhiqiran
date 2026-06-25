import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  createFileAsset,
  listFileAssetsByIds,
} from '@zhiqiran/db/repositories/file-assets-repository'
import { computeFileSha256, extractFileMeta } from '@zhiqiran/upload'

import type { UploadedImageAsset } from '#/lib/zhiqishu-protocol'

const MAX_QUESTION_IMAGE_SIZE = 8 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
])
const UPLOADS_ROOT = path.resolve(process.cwd(), '.uploads')

export interface ResolvedQuestionImageInput extends UploadedImageAsset {
  absolutePath: string
  storageKey: string
}

function hasDatabaseConfig() {
  return Boolean(process.env.DATABASE_URL)
}

function getEnvironmentPrefix() {
  return process.env.NODE_ENV === 'production' ? 'prod' : 'dev'
}

function sanitizeStorageKey(storageKey: string) {
  const normalized = storageKey.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalized || normalized.includes('..')) {
    throw new Error('图片资产路径不合法。')
  }

  return normalized
}

function normalizeImageMimeType(mimeType: string | null) {
  if (mimeType && ALLOWED_IMAGE_TYPES.has(mimeType)) {
    return mimeType
  }

  return 'image/png'
}

function buildQuestionImageStorageKey(sha256: string, fileExt: string | null) {
  const dateSegment = new Date().toISOString().slice(0, 10)
  const ext = fileExt?.replace(/^\./, '') || 'png'
  return `${getEnvironmentPrefix()}/zhiqishu/question-images/${dateSegment}/${sha256}.${ext}`
}

export function resolveQuestionImageAbsolutePath(storageKey: string) {
  return path.join(UPLOADS_ROOT, sanitizeStorageKey(storageKey))
}

export function buildQuestionImagePreviewUrl(
  storageKey: string,
  mimeType?: string | null,
) {
  const params = new URLSearchParams({
    asset: sanitizeStorageKey(storageKey),
  })
  if (mimeType) {
    params.set('mimeType', mimeType)
  }

  return `/api/uploads/image?${params.toString()}`
}

export function parseLocalQuestionImageAssetId(fileAssetId: string) {
  if (!fileAssetId.startsWith('local:')) {
    return null
  }

  const storageKey = fileAssetId.slice('local:'.length).trim()
  return storageKey ? sanitizeStorageKey(storageKey) : null
}

export async function readQuestionImageBuffer(storageKey: string) {
  return readFile(resolveQuestionImageAbsolutePath(storageKey))
}

export async function persistUploadedQuestionImage(input: {
  file: File
  userId: string
  requestId?: string | null
}) {
  const file = input.file
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('仅支持 PNG、JPG、WEBP 或 GIF 图片。')
  }

  if (file.size <= 0) {
    throw new Error('图片内容为空，请重新选择文件。')
  }

  if (file.size > MAX_QUESTION_IMAGE_SIZE) {
    throw new Error('单张图片不能超过 8MB。')
  }

  const bytes = Buffer.from(await file.arrayBuffer())
  const meta = extractFileMeta({
    filename: file.name,
    fileSize: file.size,
    mimeType: file.type,
  })
  const sha256 = computeFileSha256(bytes)
  const storageKey = buildQuestionImageStorageKey(sha256, meta.fileExt)
  const absolutePath = resolveQuestionImageAbsolutePath(storageKey)

  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, bytes)

  const previewUrl = buildQuestionImagePreviewUrl(storageKey, meta.mimeType)
  if (!hasDatabaseConfig()) {
    return {
      asset: {
        fileAssetId: `local:${storageKey}`,
        url: previewUrl,
        originalFilename: meta.originalFilename,
        mimeType: meta.mimeType,
        fileSize: meta.fileSize ?? file.size,
      } satisfies UploadedImageAsset,
      storageKey,
      absolutePath,
    }
  }

  const asset = await createFileAsset({
    sha256,
    storagePath: storageKey,
    originalFilename: meta.originalFilename,
    mimeType: meta.mimeType,
    fileExt: meta.fileExt,
    fileSize: meta.fileSize ?? file.size,
    storageProvider: 'local-dev',
    parseStatus: 'uploaded',
    metadata: {
      bizModule: 'zhiqishu.upload',
      ownerId: input.userId,
      localStorageKey: storageKey,
      previewUrl,
    },
    createdByUserId: input.userId,
    access: {
      actingUserId: input.userId,
      actorUserId: input.userId,
      requestId: input.requestId ?? null,
    },
  })

  return {
    asset: {
      fileAssetId: asset.id,
      url: previewUrl,
      originalFilename: asset.originalFilename,
      mimeType: asset.mimeType,
      fileSize: asset.fileSize,
    } satisfies UploadedImageAsset,
    storageKey,
    absolutePath,
  }
}

export async function resolveUploadedQuestionImages(input: {
  userId: string
  images: UploadedImageAsset[]
}) {
  if (input.images.length === 0) {
    return [] satisfies ResolvedQuestionImageInput[]
  }

  const localImages = input.images
    .map((item) => {
      const storageKey = parseLocalQuestionImageAssetId(item.fileAssetId)
      if (!storageKey) {
        return null
      }

      return {
        ...item,
        storageKey,
        absolutePath: resolveQuestionImageAbsolutePath(storageKey),
      } satisfies ResolvedQuestionImageInput
    })
    .filter((item): item is ResolvedQuestionImageInput => item !== null)

  const remoteIds = input.images
    .filter((item) => parseLocalQuestionImageAssetId(item.fileAssetId) === null)
    .map((item) => item.fileAssetId)

  if (remoteIds.length === 0 || !hasDatabaseConfig()) {
    return localImages
  }

  const assets = await listFileAssetsByIds({
    assetIds: remoteIds,
    access: {
      actingUserId: input.userId,
      actorUserId: input.userId,
    },
  })

  const byId = new Map(assets.map((asset) => [asset.id, asset]))
  const resolvedRemote = input.images
    .filter((item) => parseLocalQuestionImageAssetId(item.fileAssetId) === null)
    .map((item) => {
      const asset = byId.get(item.fileAssetId)
      const localStorageKey =
        typeof asset?.metadata.localStorageKey === 'string'
          ? asset.metadata.localStorageKey
          : asset?.storagePath

      if (!asset || !localStorageKey) {
        throw new Error('题图资产不存在或无权访问。')
      }

      return {
        fileAssetId: asset.id,
        url:
          item.url ||
          buildQuestionImagePreviewUrl(localStorageKey, asset.mimeType),
        originalFilename: asset.originalFilename,
        mimeType: normalizeImageMimeType(asset.mimeType),
        fileSize: asset.fileSize,
        storageKey: localStorageKey,
        absolutePath: resolveQuestionImageAbsolutePath(localStorageKey),
      } satisfies ResolvedQuestionImageInput
    })

  return [...localImages, ...resolvedRemote]
}
