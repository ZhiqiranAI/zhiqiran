import { getFileExtension, inferMimeTypeFromFilename } from "./mime";

export interface FileMetaInput {
  filename: string;
  fileSize?: number | null;
  mimeType?: string | null;
}

export interface FileMeta {
  originalFilename: string;
  fileExt: string | null;
  mimeType: string;
  fileSize: number | null;
}

export function extractFileMeta(input: FileMetaInput): FileMeta {
  return {
    originalFilename: input.filename.trim(),
    fileExt: getFileExtension(input.filename),
    mimeType:
      input.mimeType?.trim() ||
      inferMimeTypeFromFilename(input.filename),
    fileSize: input.fileSize ?? null,
  };
}
