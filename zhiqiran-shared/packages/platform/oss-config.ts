export type OssEnvironment = Readonly<Record<string, string | undefined>>;
export type FdeOssCredentials =
  | { mode: "ecs_ram_role"; roleName: string }
  | {
      mode: "sts";
      accessKeyId: string;
      accessKeySecret: string;
      securityToken: string;
    };
export interface FdeOssConfig {
  provider: "aliyun_oss";
  bucket: string;
  region: string;
  endpoint: string;
  rootPrefix: string;
  credentials: FdeOssCredentials;
}

export class FdeOssConfigError extends Error {
  readonly code = "OSS_CONFIG_INVALID";
  constructor(key: string) {
    // Never include input values: these may contain temporary credentials.
    super(`缺少或无效的 OSS 服务端配置：${key}`);
    this.name = "FdeOssConfigError";
  }
}

function required(env: OssEnvironment, key: string): string {
  const value = env[key]?.trim();
  if (!value) throw new FdeOssConfigError(key);
  return value;
}

export function isOssKeyPath(value: string): boolean {
  return value
    .split("/")
    .every((part) => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part));
}

// Lazy parsing keeps unconfigured FDE storage optional for other workspace apps.
export function getFdeOssConfig(
  env: OssEnvironment = process.env,
): FdeOssConfig | null {
  const provider = env.FDE_STORAGE_PROVIDER?.trim();
  if (!provider) return null;
  if (provider !== "aliyun_oss")
    throw new FdeOssConfigError("FDE_STORAGE_PROVIDER");
  const bucket = required(env, "FDE_OSS_BUCKET");
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket))
    throw new FdeOssConfigError("FDE_OSS_BUCKET");
  const region = required(env, "FDE_OSS_REGION");
  if (!/^oss-[a-z0-9]+(?:-[a-z0-9]+)+$/.test(region))
    throw new FdeOssConfigError("FDE_OSS_REGION");
  let endpoint: URL;
  try {
    endpoint = new URL(required(env, "FDE_OSS_ENDPOINT"));
  } catch {
    throw new FdeOssConfigError("FDE_OSS_ENDPOINT");
  }
  if (
    endpoint.protocol !== "https:" ||
    endpoint.port ||
    endpoint.username ||
    endpoint.password ||
    endpoint.pathname !== "/" ||
    endpoint.search ||
    endpoint.hash ||
    ![`${region}.aliyuncs.com`, `${region}-internal.aliyuncs.com`].includes(
      endpoint.hostname,
    )
  ) {
    throw new FdeOssConfigError("FDE_OSS_ENDPOINT");
  }
  const rootPrefix = required(env, "FDE_OSS_ROOT_PREFIX");
  if (!rootPrefix.endsWith("/") || !isOssKeyPath(rootPrefix.slice(0, -1)))
    throw new FdeOssConfigError("FDE_OSS_ROOT_PREFIX");
  const mode = required(env, "FDE_OSS_CREDENTIAL_MODE");
  let credentials: FdeOssCredentials;
  if (mode === "ecs_ram_role") {
    credentials = {
      mode,
      roleName: required(env, "ALIBABA_CLOUD_ECS_METADATA"),
    };
  } else if (mode === "sts") {
    credentials = {
      mode,
      accessKeyId: required(env, "ALIBABA_CLOUD_ACCESS_KEY_ID"),
      accessKeySecret: required(env, "ALIBABA_CLOUD_ACCESS_KEY_SECRET"),
      securityToken: required(env, "ALIBABA_CLOUD_SECURITY_TOKEN"),
    };
  } else throw new FdeOssConfigError("FDE_OSS_CREDENTIAL_MODE");
  return {
    provider,
    bucket,
    region,
    endpoint: endpoint.origin,
    rootPrefix,
    credentials,
  };
}

export function requireFdeOssConfig(
  env: OssEnvironment = process.env,
): FdeOssConfig {
  const config = getFdeOssConfig(env);
  if (!config) throw new FdeOssConfigError("FDE_STORAGE_PROVIDER");
  return config;
}
