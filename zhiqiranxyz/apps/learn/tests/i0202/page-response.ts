const publicErrorCodes = new Set([
  "AUTH_REQUIRED",
  "AUTH_UNAVAILABLE",
  "ACCESS_DENIED",
  "DATABASE_UNAVAILABLE",
  "DATA_CONFLICT",
  "REVIEW_SOURCE_UNAVAILABLE",
  "INVALID_FILE_REVIEW",
  "INVALID_REQUEST",
  "NOT_FOUND",
  "SECURITY_ARCHIVE_REQUIRED",
]);
const signature = "89504e470d0a1a0a";

type ReviewHttpOutcome = {
  status: number;
  contentType: "image/png" | "application/json" | "other" | "missing";
  code: string | null;
  png: boolean;
};
export type ReviewHttpDiagnostic = ReviewHttpOutcome & {
  document: "pdf" | "docx";
  page: number;
  viewer: "manager" | "learner" | "anonymous";
};

export async function inspectReviewPage(
  response: Response,
): Promise<ReviewHttpOutcome> {
  const status = response.status;
  const type = response.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (type === "image/png") {
    const prefix = Buffer.from(await response.arrayBuffer()).subarray(0, 8);
    return {
      status,
      contentType: type,
      code: null,
      png: prefix.toString("hex") === signature,
    };
  }
  if (type === "application/json") {
    const body = (await response.json().catch(() => null)) as {
      error?: { code?: unknown };
    } | null;
    const value = body?.error?.code;
    const code =
      typeof value === "string" && publicErrorCodes.has(value)
        ? value
        : "UNCLASSIFIED";
    return { status, contentType: type, code, png: false };
  }
  return {
    status,
    contentType: type ? "other" : "missing",
    code: null,
    png: false,
  };
}
