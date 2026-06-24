import { safeJsonStringify } from "@zhiqiran/utils/safe-json";

export type PlatformLogLevel = "debug" | "info" | "warn" | "error";

export interface PlatformLogRecord {
  level: PlatformLogLevel;
  scope: string;
  message: string;
  timestamp: string;
  fields?: Record<string, unknown>;
}

export type PlatformLogSink = (record: PlatformLogRecord) => void;

let logSink: PlatformLogSink = (record) => {
  const serialized = safeJsonStringify(record);

  if (record.level === "error") {
    console.error(serialized);
    return;
  }

  if (record.level === "warn") {
    console.warn(serialized);
    return;
  }

  console.info(serialized);
};

export function setPlatformLogSink(sink: PlatformLogSink) {
  logSink = sink;
}

export function resetPlatformLogSink() {
  logSink = (record) => {
    const serialized = safeJsonStringify(record);

    if (record.level === "error") {
      console.error(serialized);
      return;
    }

    if (record.level === "warn") {
      console.warn(serialized);
      return;
    }

    console.info(serialized);
  };
}

export function writePlatformLog(record: Omit<PlatformLogRecord, "timestamp">) {
  logSink({
    ...record,
    timestamp: new Date().toISOString(),
  });
}

export function createPlatformLogger(input: {
  scope: string;
  defaultFields?: Record<string, unknown>;
}) {
  return {
    debug(message: string, fields?: Record<string, unknown>) {
      writePlatformLog({
        level: "debug",
        scope: input.scope,
        message,
        fields: {
          ...(input.defaultFields ?? {}),
          ...(fields ?? {}),
        },
      });
    },
    info(message: string, fields?: Record<string, unknown>) {
      writePlatformLog({
        level: "info",
        scope: input.scope,
        message,
        fields: {
          ...(input.defaultFields ?? {}),
          ...(fields ?? {}),
        },
      });
    },
    warn(message: string, fields?: Record<string, unknown>) {
      writePlatformLog({
        level: "warn",
        scope: input.scope,
        message,
        fields: {
          ...(input.defaultFields ?? {}),
          ...(fields ?? {}),
        },
      });
    },
    error(message: string, fields?: Record<string, unknown>) {
      writePlatformLog({
        level: "error",
        scope: input.scope,
        message,
        fields: {
          ...(input.defaultFields ?? {}),
          ...(fields ?? {}),
        },
      });
    },
  };
}
