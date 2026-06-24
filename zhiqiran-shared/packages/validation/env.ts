export type EdgeOneStage = "prod" | "staging" | "gray";

function normalizeOptionalUrl(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  if (/^https?:\/\//.test(value)) {
    return value;
  }

  return `https://${value}`;
}

function getCloudbasePublicConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_CLOUDBASE_URL &&
      process.env.NEXT_PUBLIC_CLOUDBASE_ANON_KEY,
  );
}

function getCloudbaseServerConfigured() {
  return (
    getCloudbasePublicConfigured() &&
    Boolean(process.env.CLOUDBASE_SERVICE_ROLE_KEY)
  );
}

function getEdgeOneRuntimeConfig() {
  const notebookPrimaryDomain = normalizeOptionalUrl(
    process.env.EDGEONE_PRIMARY_DOMAIN_NOTEBOOK,
  );
  const zhiqishuPrimaryDomain = normalizeOptionalUrl(
    process.env.EDGEONE_PRIMARY_DOMAIN_ZHIQISHU,
  );
  const assetDomain = normalizeOptionalUrl(process.env.EDGEONE_ASSET_DOMAIN);
  const stagingAssetDomain = normalizeOptionalUrl(
    process.env.EDGEONE_ASSET_DOMAIN_STAGING,
  );
  const grayAssetDomain = normalizeOptionalUrl(
    process.env.EDGEONE_ASSET_DOMAIN_GRAY,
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

function requireEdgeOneRuntimeConfig() {
  const config = getEdgeOneRuntimeConfig();

  if (!config) {
    throw new Error(
      "缺少 EdgeOne 资源分发配置，请补充 EDGEONE_ASSET_DOMAIN 或业务主域名相关环境变量。",
    );
  }

  return config;
}

export function validatePlatformEnv() {
  return {
    cloudbasePublicConfigured: getCloudbasePublicConfigured(),
    cloudbaseServerConfigured: getCloudbaseServerConfigured(),
    edgeoneConfigured: Boolean(getEdgeOneRuntimeConfig()),
    alertingConfigured: Boolean(process.env.PLATFORM_ALERT_WEBHOOK_URL),
  };
}

export function validateEdgeOneDeliveryEnv(stage: EdgeOneStage = "prod") {
  try {
    const config = requireEdgeOneRuntimeConfig();
    const assetDomain =
      stage === "staging"
        ? config.stagingAssetDomain
        : stage === "gray"
          ? config.grayAssetDomain
          : config.assetDomain;

    if (!assetDomain) {
      throw new Error(`缺少 EdgeOne 资源域名配置，无法生成 ${stage} 阶段的资源 URL。`);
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
      error: error instanceof Error ? error.message : "EdgeOne 环境变量校验失败。",
    };
  }
}

export function requireEdgeOneDeliveryEnv(stage: EdgeOneStage = "prod") {
  const result = validateEdgeOneDeliveryEnv(stage);

  if (!result.ok) {
    throw new Error(result.error);
  }

  return result;
}
