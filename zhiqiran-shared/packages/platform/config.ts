export {
  getPlatformRuntimeConfig,
  requirePlatformRuntimeConfig,
  platformRuntimeEnv,
  getPlatformAuthPublicConfig,
  PlatformCoreConfigError,
  type PlatformRuntimeConfig,
} from "./runtime-config";
export {
  getPlatformAuthRuntimeConfig,
  requirePlatformServerConfig,
  requireDatabaseUrl,
  requireDirectDatabaseUrl,
  getDeliveryRuntimeConfig,
  requireDeliveryRuntimeConfig,
  platformCoreServerConfig,
  type PlatformServerConfig,
} from "./server-config";
