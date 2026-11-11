export const taskI0202: "L1-I02-02";
export type BatchName = "B" | "C";
export type Role = "owner" | "web" | "worker" | "conversion" | "document" | "collector";
export type Batch = {
  batch: BatchName; slice: "N-B" | "N-C"; database: string; resourceMarker: string;
  loginRoles: Partial<Record<Role, {login: string; role: string | null}>>;
  keys: string[]; ossPermissionDraft: Record<string, Record<string, string[]>>;
};
export const scopeI0202: {referenceCandidateSha: string; host: string; bucket: string; ossRegion: string; ossEndpoint: string; outputCapBytes: number; batches: Batch[]};
export const assertionsI0202: Readonly<Record<BatchName, string[]>>;
type Window = { startsAt: string; endsAt: string; runnerStopsAt: string; batch: BatchName };
export function checkI0202Window(manifest: Window, now?: number): number;
export function readI0202(input: { admission: string; sha: string; env: NodeJS.ProcessEnv;
  verifyFrozen: (bundle: string) => {sourceSha: string}; isAncestor: (base: string, head: string) => boolean; now?: number;
}): { manifest: Window; batch: Batch; ca: Buffer; secrets: string };
