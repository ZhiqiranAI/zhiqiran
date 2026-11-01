export type Core = typeof import("../releases/server.js");
export type Build = Readonly<{
  version: number;
  buildId: string;
  node: string;
  upstreamSha: string;
  coreTree: string;
  lockSha256: string;
  artifactSha256: string;
  contentSha256: string;
  scope: string;
  exports: string[];
  noticesSha256: string;
  controlledOnly?: boolean;
  identity?: string;
}>;
export const engineBuild: Build;
export const engineBuilds: Readonly<Record<string, Build>>;
export function resolveEngine(buildId?: string): Build;
export function assertEngineNode(version?: string, buildId?: string): void;
export function verifyArtifact(
  bytes: Uint8Array,
  manifest?: typeof engineBuild,
): Buffer;
export function loadCore(
  buildId?: string,
): Core & { INTERNAL_ENGINE_IDENTITY?: string };
