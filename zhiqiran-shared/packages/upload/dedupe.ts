export interface UploadDedupeInput {
  sha256: string;
  fileSize?: number | null;
  mimeType?: string | null;
  fileExt?: string | null;
}

export function createUploadDedupeKey(input: UploadDedupeInput) {
  return [
    input.sha256.trim().toLowerCase(),
    input.fileSize ?? "unknown",
    input.mimeType?.trim().toLowerCase() ?? "unknown",
    input.fileExt?.trim().toLowerCase() ?? "unknown",
  ].join(":");
}

export function isDuplicateUploadCandidate(
  left: UploadDedupeInput,
  right: UploadDedupeInput,
) {
  return createUploadDedupeKey(left) === createUploadDedupeKey(right);
}
