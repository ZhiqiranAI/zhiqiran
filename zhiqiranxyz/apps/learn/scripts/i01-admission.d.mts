type Action = { approved: boolean; candidateSha: string; startsAt: string; endsAt: string;
  receipt: string; receiptDigest: string };
export type I01Manifest = {
  candidateSha: string; runId: string; startsAt: string; endsAt: string;
  database: { host: string; port: number; name: string; development: string };
  cloud: { region: string; bucket: string; prefix: string; readApp: string; opsApp: string };
  actions: Record<string, Action>;
  ca: string; caDigest: string; wrongCa: string; wrongCaDigest: string;
  roles: string; rolesDigest: string; state: string; stateDigest: string;
  probe: string; probeDigest: string; secrets: string; trace: string;
};
type Receipt = {
  i01: { manifest: string };
  receipts: Record<string, { evidence: string; evidenceDigest: string }>;
};
type Environment = Record<string, string | undefined>;
type VerifyFrozen = (dir: string) => { sourceSha: string };
export function validateI01(manifest: unknown, env: Environment, sha: string, now?: number): I01Manifest;
export function readI01(options: {
  admission: string; sha: string; env: Environment; verifyFrozen: VerifyFrozen; now?: number;
}): { manifest: I01Manifest; file: (name: string) => string; receipt: Receipt };
