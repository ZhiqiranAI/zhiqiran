import {
  PlatformCoreConfigError,
  requireEdgeOneRuntimeConfig,
} from "./server-config";

export type EdgeOneStage = "prod" | "staging" | "gray";
export type EdgeOneSite = "notebook" | "zhiqishu";
export type AssetDeliveryMode = "public" | "private" | "signed";

export interface EdgeOneAssetUrlInput {
  storagePath: string;
  stage?: EdgeOneStage;
  assetDomain?: string;
}

export interface SharePageUrlInput {
  shareCode: string;
  site: EdgeOneSite;
  stage?: EdgeOneStage;
}

export interface AssetDeliveryPolicyInput {
  visibility?: "public" | "private";
  fileType?: string | null;
  prefersSignedUrl?: boolean;
}

function ensureTrailingSlash(url: string) {
  return url.endsWith("/") ? url : `${url}/`;
}

function trimLeadingSlash(value: string) {
  return value.replace(/^\/+/, "");
}

function getAssetDomainByStage(stage: EdgeOneStage) {
  const config = requireEdgeOneRuntimeConfig();
  const domain =
    stage === "staging"
      ? config.stagingAssetDomain
      : stage === "gray"
        ? config.grayAssetDomain
        : config.assetDomain;

  if (!domain) {
    throw new PlatformCoreConfigError(
      `缺少 EdgeOne 资源域名配置，当前阶段 ${stage} 无可用资源域名。`,
    );
  }

  return domain;
}

function getSiteDomainByStage(site: EdgeOneSite, _stage: EdgeOneStage) {
  const config = requireEdgeOneRuntimeConfig();
  const domain =
    site === "zhiqishu"
      ? config.zhiqishuPrimaryDomain
      : config.notebookPrimaryDomain;

  if (!domain) {
    throw new PlatformCoreConfigError(
      `缺少 EdgeOne 站点域名配置，当前站点 ${site} 无可用主域名。`,
    );
  }

  return domain;
}

export function assertEdgeOneEnv(stage: EdgeOneStage = "prod") {
  const config = requireEdgeOneRuntimeConfig();
  const assetDomain =
    stage === "staging"
      ? config.stagingAssetDomain
      : stage === "gray"
        ? config.grayAssetDomain
        : config.assetDomain;

  if (!assetDomain) {
    throw new PlatformCoreConfigError(
      `缺少 EdgeOne 资源域名配置，无法生成 ${stage} 阶段的资源 URL。`,
    );
  }

  return {
    ...config,
    stage,
    assetDomain,
  };
}

export function buildEdgeOneAssetUrl(input: EdgeOneAssetUrlInput) {
  const domain = input.assetDomain ?? getAssetDomainByStage(input.stage ?? "prod");
  return new URL(trimLeadingSlash(input.storagePath), ensureTrailingSlash(domain)).toString();
}

export function buildSharePageUrl(input: SharePageUrlInput) {
  const domain = getSiteDomainByStage(input.site, input.stage ?? "prod");
  return new URL(`share/${trimLeadingSlash(input.shareCode)}`, ensureTrailingSlash(domain)).toString();
}

export function resolveAssetDeliveryPolicy(input: AssetDeliveryPolicyInput = {}) {
  const normalizedFileType = input.fileType?.toLowerCase() ?? null;
  const isHtmlLike =
    normalizedFileType === "html" || normalizedFileType === "json";

  const deliveryMode: AssetDeliveryMode =
    input.visibility === "private"
      ? input.prefersSignedUrl
        ? "signed"
        : "private"
      : "public";

  return {
    deliveryMode,
    shouldCache: deliveryMode === "public",
    recommendedPurgeScope: isHtmlLike ? "html" : "asset",
  };
}

export function collectEdgeOnePurgeTargets(input: {
  assetUrls?: Array<string | null | undefined>;
  paths?: Array<string | null | undefined>;
}) {
  const targets = new Set<string>();

  for (const url of input.assetUrls ?? []) {
    if (typeof url === "string" && url.trim().length > 0) {
      targets.add(url.trim());
    }
  }

  for (const path of input.paths ?? []) {
    if (typeof path === "string" && path.trim().length > 0) {
      targets.add(path.trim().startsWith("/") ? path.trim() : `/${path.trim()}`);
    }
  }

  return Array.from(targets);
}
