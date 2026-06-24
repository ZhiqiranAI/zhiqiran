const EXTENSION_TO_MIME: Record<string, string> = {
  csv: "text/csv",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  json: "application/json",
  md: "text/markdown",
  pdf: "application/pdf",
  png: "image/png",
  txt: "text/plain",
  webp: "image/webp",
};

export function getFileExtension(filename: string) {
  const normalized = filename.trim().toLowerCase();
  const index = normalized.lastIndexOf(".");

  if (index < 0 || index === normalized.length - 1) {
    return null;
  }

  return normalized.slice(index + 1);
}

export function inferMimeTypeFromFilename(
  filename: string,
  fallback = "application/octet-stream",
) {
  const extension = getFileExtension(filename);
  return (extension && EXTENSION_TO_MIME[extension]) || fallback;
}
