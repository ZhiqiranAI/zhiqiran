import { createPlatformLogger } from "./logger";

export type PlatformAlertLevel = "info" | "warn" | "error";

export interface PlatformAlert {
  level: PlatformAlertLevel;
  source: string;
  title: string;
  message: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

type PlatformAlertSink = (alert: PlatformAlert) => Promise<void> | void;

const alertLogger = createPlatformLogger({
  scope: "platform-alert",
});

let alertSink: PlatformAlertSink | null = null;

export function setPlatformAlertSink(sink: PlatformAlertSink | null) {
  alertSink = sink;
}

export async function notifyPlatformAlert(alert: PlatformAlert) {
  alertLogger.error(alert.title, {
    source: alert.source,
    requestId: alert.requestId,
    message: alert.message,
    details: alert.details,
    level: alert.level,
  });

  if (alertSink) {
    await alertSink(alert);
  }

  const webhookUrl = process.env.PLATFORM_ALERT_WEBHOOK_URL;
  if (!webhookUrl) {
    return;
  }

  await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(alert),
  }).catch(() => {
    alertLogger.warn("异常告警 webhook 发送失败", {
      source: alert.source,
      requestId: alert.requestId,
    });
  });
}

export async function notifyPlatformException(input: {
  source: string;
  title: string;
  error: unknown;
  requestId?: string;
  details?: Record<string, unknown>;
}) {
  await notifyPlatformAlert({
    level: "error",
    source: input.source,
    title: input.title,
    message: input.error instanceof Error ? input.error.message : String(input.error),
    requestId: input.requestId,
    details: input.details,
  });
}
