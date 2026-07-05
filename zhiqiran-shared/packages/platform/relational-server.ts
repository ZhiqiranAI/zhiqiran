import cloudbase from "@cloudbase/js-sdk";

import {
  type PlatformRelationalOperationContext,
  type PlatformRelationalOperationResult,
  type PlatformRelationalClient,
  PlatformRelationalOperationError,
} from "./relational-types";
import { requirePlatformRelationalServerConfig } from "./server-config";

type CloudbaseInitializer = {
  init(options: Record<string, unknown>): {
    rdb(): PlatformRelationalClient;
  };
};

function isCloudbaseInitializer(value: unknown): value is CloudbaseInitializer {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { init?: unknown }).init === "function"
  );
}

declare global {
  var __zhiqiranPlatformRelationalClient: PlatformRelationalClient | undefined;
  var __zhiqiranPlatformRelationalClientKey: string | undefined;
}

function getCloudbaseInitializer() {
  if (isCloudbaseInitializer(cloudbase)) {
    return cloudbase;
  }

  const nestedDefault =
    typeof cloudbase === "object" && cloudbase !== null
      ? (cloudbase as { default?: unknown }).default
      : null;

  if (isCloudbaseInitializer(nestedDefault)) {
    return nestedDefault;
  }

  throw new PlatformRelationalOperationError({
    code: "DB_SDK_INIT_FAILED",
    table: "n/a",
    operation: "init",
    message: `CloudBase SDK 未暴露可用的 init() 方法，当前导出键为: ${Object.keys(
      (cloudbase as Record<string, unknown>) ?? {},
    ).join(", ")}`,
  });
}

function buildClientCacheKey() {
  const config = requirePlatformRelationalServerConfig();

  return [
    config.provider,
    config.envId,
    config.region ?? "",
    config.apiKey ?? "",
    config.secretId ?? "",
    config.timeoutMs,
    config.proxy ?? "",
  ].join("|");
}

export function createPlatformRelationalServerClient() {
  const config = requirePlatformRelationalServerConfig();
  const initializer = getCloudbaseInitializer();

  const initOptions: Record<string, unknown> = {
    env: config.envId,
    timeout: config.timeoutMs,
  };

  if (config.region) {
    initOptions.region = config.region;
  }

  if (config.proxy) {
    initOptions.proxy = config.proxy;
  }

  if (config.apiKey) {
    initOptions.accessKey = config.apiKey;
  } else {
    if (config.secretId) {
      initOptions.secretId = config.secretId;
    }

    if (config.secretKey) {
      initOptions.secretKey = config.secretKey;
    }

    if (config.sessionToken) {
      initOptions.sessionToken = config.sessionToken;
    }

    if (config.privateKeyId && config.privateKey) {
      initOptions.credentials = {
        private_key_id: config.privateKeyId,
        private_key: config.privateKey,
      };
    }
  }

  const app = initializer.init(initOptions);
  const client = app.rdb();

  if (!client || typeof client.from !== "function") {
    throw new PlatformRelationalOperationError({
      code: "DB_SDK_INIT_FAILED",
      table: "n/a",
      operation: "init",
      message: "CloudBase PostgreSQL SDK 初始化失败，未获得可用的 rdb 客户端。",
    });
  }

  return client;
}

export function getPlatformRelationalServerClient() {
  const cacheKey = buildClientCacheKey();

  if (
    !globalThis.__zhiqiranPlatformRelationalClient ||
    globalThis.__zhiqiranPlatformRelationalClientKey !== cacheKey
  ) {
    globalThis.__zhiqiranPlatformRelationalClient = createPlatformRelationalServerClient();
    globalThis.__zhiqiranPlatformRelationalClientKey = cacheKey;
  }

  return globalThis.__zhiqiranPlatformRelationalClient;
}

function inferErrorCode(message: string, status: number | undefined) {
  const normalizedMessage = message.toLowerCase();

  if (status === 404) {
    return "DB_RESOURCE_NOT_FOUND";
  }

  if (status === 401 || status === 403 || normalizedMessage.includes("permission")) {
    return "DB_PERMISSION_DENIED";
  }

  if (normalizedMessage.includes("timeout")) {
    return "DB_CONNECTION_TIMEOUT";
  }

  if (
    normalizedMessage.includes("invalid") ||
    normalizedMessage.includes("syntax") ||
    normalizedMessage.includes("column")
  ) {
    return "DB_INVALID_QUERY";
  }

  return "DB_OPERATION_FAILED";
}

export function assertRelationalOperationResult<T>(
  result: PlatformRelationalOperationResult<T>,
  context: PlatformRelationalOperationContext,
) {
  if (!result.error) {
    return result;
  }

  throw new PlatformRelationalOperationError({
    code:
      result.error.code ??
      inferErrorCode(
        result.error.message ?? result.statusText ?? "",
        result.error.status ?? result.status,
      ),
    table: context.table,
    operation: context.operation,
    message:
      result.error.message ??
      (result.status === 404
        ? `CloudBase PostgreSQL 资源不存在或未开放访问：${context.table}`
        : "CloudBase PostgreSQL 数据库操作失败。"),
    details: result.error.details,
    hint: result.error.hint,
    status: result.error.status ?? result.status,
  });
}

export async function verifyPlatformRelationalConnection(input?: {
  table?: string;
  client?: PlatformRelationalClient;
}) {
  const table = input?.table ?? "platform_cloudbase_pg_sdk_checks";
  const client = input?.client ?? getPlatformRelationalServerClient();

  const result = await client.from(table).select("id", {
    count: "exact",
    head: true,
  });

  assertRelationalOperationResult(result, {
    operation: "verify-connection",
    table,
  });

  return {
    ok: true as const,
    table,
    count: result.count ?? null,
  };
}
