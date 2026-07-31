async function loadRelationalServer() {
  return import("@zhiqiran/platform/relational-server");
}

interface AuditEventRow {
  id: string;
  request_id: string;
  user_id: string | null;
  biz_module: string;
  action: string;
  payload: Record<string, unknown> | null;
  created_at: string;
}

interface AuditSearchInput {
  readonly userId?: string | null;
  readonly action?: string | null;
  readonly bizModule?: string | null;
  readonly limit?: number;
}

interface AuditRecordInput {
  requestId: string;
  userId: string | null;
  bizModule: string;
  action: string;
  payload?: Record<string, unknown>;
}

export async function recordAuditEvent(input: AuditRecordInput) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const result = await client
    .from<AuditEventRow>("auth_audit_events")
    .insert({
      request_id: input.requestId,
      user_id: input.userId,
      biz_module: input.bizModule,
      action: input.action,
      payload: input.payload ?? {},
    })
    .select("*");

  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "auth_audit_events",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  if (!row && process.env.NODE_ENV !== "production") {
    console.info("[zhiqiranxyz-api-audit]", input);
  }

  return row;
}

export async function searchAuditEvents(input: AuditSearchInput = {}) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  let query = client
    .from<AuditEventRow>("auth_audit_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 50);

  if (input.userId) {
    query = query.eq("user_id", input.userId);
  }

  if (input.action) {
    query = query.eq("action", input.action);
  }

  if (input.bizModule) {
    query = query.eq("biz_module", input.bizModule);
  }

  const result = await query;
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_audit_events",
  });

  return Array.isArray(result.data) ? result.data : [];
}
