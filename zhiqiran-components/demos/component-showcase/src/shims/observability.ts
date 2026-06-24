import type {
  AuditLevel,
  AuditLogger,
  AuditRecord,
  ExecutionContext,
} from "@zhiqiran/ai-command-gateway";

export interface MemoryAuditLoggerOptions {
  readonly now?: () => string;
}

function createRecord<TActor>(
  level: AuditLevel,
  message: string,
  context: ExecutionContext<TActor> | undefined,
  now: () => string,
  index: number,
): AuditRecord<TActor> {
  return {
    auditId: `audit-${index + 1}`,
    level,
    message,
    occurredAt: now(),
    requestId: context?.requestId,
    sessionId: context?.sessionId,
    userId: context?.userId,
    bizModule: context?.bizModule,
    action: context?.action,
    actor: context?.actor,
    context: context?.context,
  };
}

export function createMemoryAuditLogger<TActor = unknown>(
  options: MemoryAuditLoggerOptions = {},
): AuditLogger<TActor> {
  const records: AuditRecord<TActor>[] = [];
  const now = options.now ?? (() => new Date().toISOString());

  function push(
    level: AuditLevel,
    message: string,
    context?: ExecutionContext<TActor>,
  ): AuditRecord<TActor> {
    const record = createRecord(level, message, context, now, records.length);
    records.push(record);
    return record;
  }

  return {
    info(message, context) {
      return push("info", message, context);
    },
    warn(message, context) {
      return push("warn", message, context);
    },
    error(message, context) {
      return push("error", message, context);
    },
    list() {
      return records.map((record) => ({
        ...record,
        context: record.context ? { ...record.context } : undefined,
      }));
    },
  };
}
