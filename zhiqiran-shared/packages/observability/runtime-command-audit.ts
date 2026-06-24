import "server-only";

import type {
  AuditLevel,
  GatewayAuditEvent,
  GatewayAuditSink,
} from "@zhiqiran/ai-command-gateway";
import { writeAuditLog } from "@zhiqiran/db/repositories/audit-logs-repository";

import { notifyPlatformAlert } from "./audit";

export interface RuntimeCommandAuditSinkOptions {
  readonly defaultBizModule?: string;
  readonly defaultTargetType?: string;
  readonly alertLevels?: readonly AuditLevel[];
  readonly onError?: (error: unknown) => void;
}

async function persistRuntimeCommandAudit(
  event: GatewayAuditEvent,
  options: RuntimeCommandAuditSinkOptions,
) {
  const bizModule = event.context?.bizModule ?? options.defaultBizModule ?? "ai-command-gateway";
  const targetType =
    event.descriptor?.auditTargetType ?? options.defaultTargetType ?? "ai-command";

  await writeAuditLog({
    bizModule,
    actorUserId: event.context?.userId ?? null,
    action: event.action,
    targetType,
    targetId: null,
    severity: event.level,
    payload: {
      requestId: event.context?.requestId ?? null,
      sessionId: event.context?.sessionId ?? event.descriptor?.sessionId ?? null,
      commandId: event.descriptor?.commandId ?? null,
      componentType: event.descriptor?.componentType ?? null,
      commandType: event.descriptor?.commandType ?? null,
      targetComponentId: event.descriptor?.targetComponentId ?? null,
      idempotencyKey: event.descriptor?.idempotencyKey ?? null,
      reason: event.error?.message ?? event.decision?.reason ?? null,
      issues: event.decision?.issues ?? [],
      context: event.context?.context ?? {},
    },
  });

  if ((options.alertLevels ?? ["warn", "error"]).includes(event.level)) {
    await notifyPlatformAlert({
      level: event.level,
      source: bizModule,
      title: event.message,
      message: event.error?.message ?? event.decision?.reason ?? event.message,
      requestId: event.context?.requestId,
      details: {
        action: event.action,
        commandId: event.descriptor?.commandId ?? null,
        componentType: event.descriptor?.componentType ?? null,
        commandType: event.descriptor?.commandType ?? null,
        targetComponentId: event.descriptor?.targetComponentId ?? null,
        issues: event.decision?.issues ?? [],
      },
    });
  }
}

export function createRuntimeCommandAuditSink(
  options: RuntimeCommandAuditSinkOptions = {},
): GatewayAuditSink {
  return (event) => {
    void persistRuntimeCommandAudit(event, options).catch((error) => {
      options.onError?.(error);
    });
  };
}
