import { continuationSessionCommandSchema } from "../../../packages/core/src/courses/continuation";
export const recoveryPrefix = "learn:continuation-recovery:v1:";
export type RecoveryRecord = {
  version: 1;
  scope: string;
  lessonId: string;
  at: number;
  revision: number;
  sessionRevision: number;
  draft: {
    readingBlockId: string | null;
    positionMs: number | null;
    draft: string;
    preparation: "not_started" | "drafting" | "ready_to_submit";
  };
  pending: string | null;
};
const maxAge = 24 * 60 * 60 * 1000;
export function readRecovery(
  storage: Storage,
  scope: string,
  now = Date.now(),
): RecoveryRecord | null {
  const key = recoveryPrefix + scope;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    if (raw.length > 100000) throw Error();
    const v = JSON.parse(raw) as RecoveryRecord;
    if (
      Object.keys(v).sort().join(",") !==
        "at,draft,lessonId,pending,revision,scope,sessionRevision,version" ||
      v.version !== 1 ||
      v.scope !== scope ||
      !Number.isFinite(v.at) ||
      v.at > now + 60000 ||
      now - v.at > maxAge ||
      !Number.isSafeInteger(v.revision) ||
      v.revision < 0 ||
      !Number.isSafeInteger(v.sessionRevision) ||
      v.sessionRevision < 0
    )
      throw Error();
    if (
      Object.keys(v.draft).sort().join(",") !==
      "draft,positionMs,preparation,readingBlockId"
    )
      throw Error();
    if (
      !continuationSessionCommandSchema.safeParse({
        action: "save",
        requestId: "00000000-0000-4000-8000-000000000000",
        lessonId: v.lessonId,
        expectedRevision: v.revision,
        expectedSessionRevision: v.sessionRevision,
        fingerprint: "0".repeat(64),
        ...v.draft,
      }).success
    )
      throw Error();
    if (v.pending !== null) {
      if (
        typeof v.pending !== "string" ||
        !continuationSessionCommandSchema.safeParse(JSON.parse(v.pending))
          .success
      )
        throw Error();
      const p = JSON.parse(v.pending);
      if (p.lessonId && p.lessonId !== v.lessonId) throw Error();
    }
    return v;
  } catch {
    try {
      storage.removeItem(key);
    } catch {}
    return null;
  }
}
export function writeRecovery(storage: Storage, value: RecoveryRecord) {
  storage.setItem(recoveryPrefix + value.scope, JSON.stringify(value));
}
export function clearRecovery(storage: Storage, scope: string) {
  try {
    storage.removeItem(recoveryPrefix + scope);
  } catch {}
}

export function clearAllRecovery(storage: Storage) {
  try {
    const keys = Array.from({ length: storage.length }, (_, i) =>
      storage.key(i),
    );
    for (const k of keys)
      if (k?.startsWith(recoveryPrefix)) storage.removeItem(k);
  } catch {}
}
