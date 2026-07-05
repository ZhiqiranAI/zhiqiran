export type DeliveryStage = "prod" | "staging" | "gray";

function normalizeOptionalUrl(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  if (/^https?:\/\//.test(value)) {
    return value;
  }

  return `https://${value}`;
}

function getAuthPublicConfigured() {
  return Boolean(process.env.AUTH_API_BASE_URL || process.env.AUTH_BASE_URL);
}

function getAuthServerConfigured() {
  return getAuthPublicConfigured() && Boolean(process.env.AUTH_SESSION_SECRET);
}

function getAssetDeliveryRuntimeConfig() {
  const notebookPrimaryDomain = normalizeOptionalUrl(
    process.env.SITE_PRIMARY_DOMAIN_NOTEBOOK,
  );
  const zhiqishuPrimaryDomain = normalizeOptionalUrl(
    process.env.SITE_PRIMARY_DOMAIN_ZHIQISHU,
  );
  const assetDomain = normalizeOptionalUrl(process.env.ASSET_PUBLIC_BASE_URL);
  const stagingAssetDomain = normalizeOptionalUrl(
    process.env.ASSET_PUBLIC_BASE_URL_STAGING,
  );
  const grayAssetDomain = normalizeOptionalUrl(
    process.env.ASSET_PUBLIC_BASE_URL_GRAY,
  );

  if (
    !notebookPrimaryDomain &&
    !zhiqishuPrimaryDomain &&
    !assetDomain &&
    !stagingAssetDomain &&
    !grayAssetDomain
  ) {
    return null;
  }

  return {
    notebookPrimaryDomain,
    zhiqishuPrimaryDomain,
    assetDomain,
    stagingAssetDomain,
    grayAssetDomain,
  };
}

function requireAssetDeliveryRuntimeConfig() {
  const config = getAssetDeliveryRuntimeConfig();

  if (!config) {
    throw new Error(
      "缺少资源分发配置，请补充 ASSET_PUBLIC_BASE_URL 或业务主域名相关环境变量。",
    );
  }

  return config;
}

export function validatePlatformEnv() {
  return {
    authPublicConfigured: getAuthPublicConfigured(),
    authServerConfigured: getAuthServerConfigured(),
    assetDeliveryConfigured: Boolean(getAssetDeliveryRuntimeConfig()),
    alertingConfigured: Boolean(process.env.PLATFORM_ALERT_WEBHOOK_URL),
  };
}

export function validateDeliveryEnv(stage: DeliveryStage = "prod") {
  try {
    const config = requireAssetDeliveryRuntimeConfig();
    const assetDomain =
      stage === "staging"
        ? config.stagingAssetDomain
        : stage === "gray"
          ? config.grayAssetDomain
          : config.assetDomain;

    if (!assetDomain) {
      throw new Error(`缺少资源分发域名配置，无法生成 ${stage} 阶段的资源 URL。`);
    }

    return {
      ok: true as const,
      stage,
      assetDomain,
    };
  } catch (error) {
    return {
      ok: false as const,
      stage,
      error: error instanceof Error ? error.message : "资源分发环境变量校验失败。",
    };
  }
}

export function requireDeliveryEnv(stage: DeliveryStage = "prod") {
  const result = validateDeliveryEnv(stage);

  if (!result.ok) {
    throw new Error(result.error);
  }

  return result;
}
