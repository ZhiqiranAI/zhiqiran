interface AuditRecordInput {
  requestId: string;
  userId: string | null;
  bizModule: string;
  action: string;
  payload?: Record<string, unknown>;
}

export async function recordAuditEvent(input: AuditRecordInput) {
  if (process.env.NODE_ENV !== "production") {
    console.info("[api-audit]", input);
  }

  return input;
}
