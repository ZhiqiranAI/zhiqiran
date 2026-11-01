import { it, expect } from "vitest";
import {
  readRecovery,
  writeRecovery,
  clearRecovery,
  clearAllRecovery,
  recoveryPrefix,
  type RecoveryRecord,
} from "../src/continuation-recovery";
const store = () => {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (n: number) => [...m.keys()][n] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      m.set(k, v);
    },
    removeItem: (k: string) => {
      m.delete(k);
    },
    clear: () => m.clear(),
  } as Storage;
};
const record = (): RecoveryRecord => ({
  version: 1,
  scope: "owner-subject-enrollment",
  at: 100000,
  lessonId: "lesson",
  revision: 2,
  sessionRevision: 4,
  draft: {
    readingBlockId: null,
    positionMs: null,
    draft: "保留本人中断的原始填写\n",
    preparation: "drafting",
  },
  pending: null,
});
it("L20203-RECOVERY-SCOPE tab recovery reads only exact authorized scope and never imports another owner or enrollment into current fields", () => {
  const s = store(),
    v = record();
  writeRecovery(s, v);
  expect(readRecovery(s, "another-owner", 100001)).toBeNull();
  expect(readRecovery(s, v.scope, 100001)).toEqual(v);
  clearRecovery(s, v.scope);
  expect(s.length).toBe(0);
});
it("L20203-RECOVERY-BOUNDS expired corrupt oversized and forged recovery records clear without touching another scope", () => {
  for (const raw of [
    JSON.stringify({ ...record(), at: 0 }),
    "{invalid",
    "x".repeat(100001),
    JSON.stringify({ ...record(), owner: "other" }),
    JSON.stringify({
      ...record(),
      draft: { ...record().draft, preparation: "passed" },
    }),
  ]) {
    const s = store();
    s.setItem(recoveryPrefix + record().scope, raw);
    expect(readRecovery(s, record().scope, 100000000)).toBeNull();
    expect(s.length).toBe(0);
  }
});
it("L20203-RECOVERY-REQUEST pending request restores byte-identical serialization and never creates a new UUID or automatic mutation", () => {
  const s = store(),
    v = record();
  v.pending = JSON.stringify({
    action: "save",
    requestId: "00000000-0000-4000-8000-000000000001",
    lessonId: "lesson",
    expectedRevision: 2,
    expectedSessionRevision: 4,
    fingerprint: "a".repeat(64),
    ...v.draft,
  });
  writeRecovery(s, v);
  expect(readRecovery(s, v.scope, 100001)?.pending).toBe(v.pending);
  expect(s.length).toBe(1);
});

it("L20203-RECOVERY-LOGOUT explicit logout removes every app recovery key while preserving unrelated tab data", () => {
  const s = store();
  writeRecovery(s, record());
  writeRecovery(s, { ...record(), scope: "other-enrollment" });
  s.setItem("unrelated", "keep");
  clearAllRecovery(s);
  expect(s.length).toBe(1);
  expect(s.getItem("unrelated")).toBe("keep");
});
