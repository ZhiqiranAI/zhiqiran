export type Core = typeof import('../releases/server.js');
export const engineBuild: Readonly<{
  version: number; buildId: string; node: string; upstreamSha: string;
  coreTree: string; lockSha256: string; artifactSha256: string; contentSha256: string;
  scope: string; exports: string[]; noticesSha256: string;
}>;
export function assertEngineNode(version?: string): void;
export function verifyArtifact(bytes: Uint8Array, manifest?: typeof engineBuild): Buffer;
export function loadCore(): Core;
