export const taskI02: "L1-I02-01";
export const i02Scope: Readonly<Record<"database"|"host"|"owner"|"web"|"worker"|"bucket"|"region"|"endpoint"|"originalKey"|"zipKey", string>>;
export const i02Assertions: string[];
type Window = { startsAt: string; endsAt: string };
export function checkI02Window(manifest: Window, now?: number): void;
export function readI02(input: {
  admission: string; sha: string; env: NodeJS.ProcessEnv;
  verifyFrozen: (bundle: string) => {sourceSha: string}; now?: number;
}): { manifest: Window; ca: Buffer; secrets: string };
