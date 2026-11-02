export const documentQaTool = "document-qa";
export const documentQaExecution = "document-qa-execution-v1";
export const documentQaIntake = "document-qa-intake-v1";
export const maxDocumentBytes = 5 * 1024 * 1024;
export const maxDocumentTotalBytes = 12 * 1024 * 1024;
// Conservative byte-based bound including a fixed request assembly allowance.
export const documentQaContext = {
  window: 32768,
  reservedOutput: 4096,
  assemblyAllowance: 2048,
} as const;
export type CourseSource = {
  subjectId: string;
  blockId: string;
  enrollmentId: string;
  classId?: string;
  teachingSessionId?: string;
};

export function parseCourseSource(value: unknown): CourseSource | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const keys = [
    "subjectId",
    "blockId",
    "enrollmentId",
    "classId",
    "teachingSessionId",
  ];
  const id = (v: unknown) =>
    typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(v);
  if (
    Object.keys(source).some((k) => !keys.includes(k)) ||
    !["subjectId", "blockId", "enrollmentId"].every((k) => id(source[k])) ||
    (source.classId === undefined
      ? source.teachingSessionId !== undefined
      : !id(source.classId) || !id(source.teachingSessionId))
  )
    return null;
  return source as CourseSource;
}

export function encodeCourseSource(source: CourseSource) {
  return btoa(JSON.stringify(source))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function decodeCourseSource(encoded: unknown) {
  if (typeof encoded !== "string" || !/^[a-zA-Z0-9_-]{1,1100}$/.test(encoded))
    return null;
  try {
    const source = parseCourseSource(
      JSON.parse(atob(encoded.replaceAll("-", "+").replaceAll("_", "/"))),
    );
    return source && encodeCourseSource(source) === encoded ? source : null;
  } catch {
    return null;
  }
}

export type QaResult = {
  schema: "document-qa-result-v1";
  status: "answered" | "insufficient" | "conflict";
  citations: { source: number; start: number; end: number }[];
};
