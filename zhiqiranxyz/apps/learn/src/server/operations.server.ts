import { evidenceBridge, toolEvidencePath } from "../../../../packages/tool-contracts/src/evidence-bridge.server";
import type { GoalExport } from "../../../../packages/core/src/courses/personal-goals";
import { randomUUID } from "node:crypto";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
export type Ticket = {
  id: string;
  requestId: string | null;
  category: string;
  state: string;
  revision: number;
  description: string | null;
  readerId?: string | null;
};
export type AccountData = {
  assessment?: {
    reports: { id: string; paper: string; validity: string; scoreUnits: number | null; originalScoreUnits: number | null }[];
    plans: Omit<import("../../../../packages/core/src/courses/assessment-remediation").AssessmentPlan, "result">[];
  };
  attempts?: import("../../../../packages/core/src/courses/attempts").AttemptView[];
  continuationSessions?: {
    enrollmentId: string;
    state: string;
    revision: number;
    updatedAt: string;
  }[];
  continuation?: (import("../../../../packages/core/src/courses/continuation").LessonContinuation & {
    enrollmentId: string;
  })[];
  active: boolean;
  deletions: {
    id: string;
    kind: string;
    targetId: string;
    purgeAt: string;
    state: string;
  }[];
  goals: { id: string; objective: string; revision: number }[];
  tickets: Ticket[];
  failures: { requestId: string; code: string; status: number }[];
  personalGoalPlans?: GoalExport;
  prerequisiteReceipts?: {
    id: string;
    enrollmentId: string;
    taskId: string;
    kind: string;
    result: string;
    evidenceId: string;
    revoked: boolean;
  }[];
  assets?: { id: string; mime: string; sha256: string }[];
};
export type OperationsData = {
  firstBatch?: {
    learners: number;
    started: number;
    startsByDay: { day: string; learners: number }[];
    confirmedRetests: number;
    scheduledRetests: number;
    recordedRetests: number;
  };
  maintenance?: { day: string; state: string; attempts: number }[];
  tickets: Ticket[];
  audit: {
    id: number;
    actor: string;
    action: string;
    target: string;
    at: string;
  }[];
  jobs: Record<string, number>;
  packages: Record<string, number>;
  roles: Record<string, number>;
  recovery: string;
  retention: { personalDays: number; logDays: number; backupDays: number };
};
export async function accountData(
  db: LearnDatabase,
  p: Principal,
  exporting = false,
) {
  return db.withIdentity(p, "account", async (c) => {
    const data = (
      await c.query<{ data: AccountData }>(
        "SELECT public.learn_account_data($1)data",
        [exporting],
      )
    ).rows[0].data;
    if (exporting)
      data.personalGoalPlans = (
        await c.query<{ data: NonNullable<AccountData["personalGoalPlans"]> }>(
          "SELECT public.learn_goal_export()data",
        )
      ).rows[0].data;
    if (exporting)
      data.continuation = (
        await c.query<{ data: NonNullable<AccountData["continuation"]> }>(
          "SELECT public.learn_continuation_export()data",
        )
      ).rows[0].data;
    if (exporting)
      data.continuationSessions = (
        await c.query<{
          data: NonNullable<AccountData["continuationSessions"]>;
        }>("SELECT public.learn_continuation_lifecycle_export()data")
      ).rows[0].data;
    if (exporting)
      data.attempts = (
        await c.query<{ data: NonNullable<AccountData["attempts"]> }>(
          "SELECT public.learn_attempt_export()data",
        )
      ).rows[0].data;
    if (exporting)
      data.assessment = (
        await c.query<{ data: NonNullable<AccountData["assessment"]> }>("SELECT public.learn_assessment_export() data")
      ).rows[0].data;
    const excludedAssets = new Set<string>();
    for (const attempt of data.attempts ?? []) {
      const scope = (
        await c.query<{
          data: { files: { id: string }[]; restrictedWork: boolean };
        }>("SELECT public.learn_owner_evidence_export($1) data", [attempt.id])
      ).rows[0].data;
      const eligible = new Set(scope.files.map((f) => f.id));
      attempt.files = attempt.files.filter((f) => {
        if (eligible.has(f.id)) return true;
        excludedAssets.add(f.id);
        return false;
      });
      attempt.snapshot = null;
      attempt.snapshotRestricted = true;
      delete attempt.migrationRule;
      delete attempt.migrationTarget;
      // Preserve the legacy JSON record of owner-entered text and its assistance declaration.
      // The ZIP uses the narrower byte-export projection for tool-sourced work.
      if (scope.restrictedWork && attempt.assistance.sourceKind !== "tool_output") {
        attempt.text = "";
        attempt.links = [];
        attempt.assistance = {
          ...attempt.assistance,
          toolsUsed: "",
          helpNotes: "",
        };
      }
      if (attempt.review) {
        attempt.review.rule = null;
        attempt.review.feedback = attempt.review.feedback.map((item) => ({
          ...item,
          reason: "",
          evidenceRefs: [],
          ruleReport: [],
        }));
      }
    }
    if (data.assets)
      data.assets = data.assets.filter(
        (asset) => !excludedAssets.has(asset.id),
      );
    data.prerequisiteReceipts = (
      await c.query<{
        data: NonNullable<AccountData["prerequisiteReceipts"]>;
      }>("SELECT public.learn_prerequisite_account_data()data")
    ).rows[0].data;
    return data;
  });
}
export async function operationsData(db: LearnDatabase, p: Principal) {
  return db.withIdentity(
    p,
    "operator",
    async (c) =>
      (
        await c.query<{ data: OperationsData }>(
          `SELECT public.learn_operations_index()||jsonb_build_object('firstBatch',public.learn_first_batch_metrics()) data`,
        )
      ).rows[0].data,
  );
}
export async function operationsCommand(
  db: LearnDatabase,
  p: Principal,
  surface: "account" | "operator",
  body: unknown,
) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new DataError("INVALID_OPERATIONS");
  const x = body as Record<string, unknown>,
    a = x.action;
  const fields: Record<string, string[]> = {
    delete_goal: ["action", "id", "revision", "confirm"],
    close_account: ["action", "confirm"],
    restore: ["action", "id"],
    create: ["action", "requestId", "category", "description"],
    status: ["action", "id", "revision", "state"],
    share: ["action", "id", "revision", "readerId"],
  };
  if (
    typeof a !== "string" ||
    !fields[a] ||
    Object.keys(x).some((k) => !fields[a].includes(k)) ||
    (surface === "operator" && a !== "status") ||
    (surface === "account" && a === "status") ||
    JSON.stringify(x).length > 4096
  )
    throw new DataError("INVALID_OPERATIONS");
  for (const key of ["id", "readerId", "requestId"])
    if (
      x[key] !== undefined &&
      x[key] !== null &&
      (typeof x[key] !== "string" ||
        !/^[a-zA-Z0-9._-]{1,128}$/.test(x[key] as string))
    )
      throw new DataError("INVALID_OPERATIONS");
  if (
    ["delete_goal", "status", "share"].includes(a) &&
    (!Number.isInteger(x.revision) || Number(x.revision) < 1)
  )
    throw new DataError("INVALID_OPERATIONS");
  if (
    a === "create" &&
    (typeof x.description !== "string" ||
      !x.description.trim() ||
      x.description.length > 1000 ||
      !["access", "download", "content", "account", "other"].includes(
        String(x.category),
      ))
  )
    throw new DataError("INVALID_OPERATIONS");
  return db.withIdentity(
    p,
    surface,
    async (c) =>
      (
        await c.query<{ data: unknown }>(
          ["create", "status", "share"].includes(a)
            ? "SELECT public.learn_support_command($1::jsonb,$2) data"
            : "SELECT public.learn_privacy_command($1::jsonb) data",
          [
            JSON.stringify(x),
            ...(["create", "status", "share"].includes(a)
              ? [randomUUID()]
              : []),
          ],
        )
      ).rows[0].data,
  );
}
// Trusted central identity event consumer. This port receives authenticated provider
// events; it is neither a user-selected identity nor a public HTTP hook.
export async function applyIdentityEvent(
  db: LearnDatabase,
  event: {
    userId: string;
    revision: number;
    status: "active" | "disabled" | "deleted";
    effectiveAt?: string;
  },
  relay?: (event: {userId:string;revision:number;status:"active"|"disabled"|"deleted"})=>Promise<unknown>,
) {
  if (
    !event.userId ||
    event.userId.length > 128 ||
    !Number.isSafeInteger(event.revision) ||
    event.revision < 1 ||
    (event.effectiveAt !== undefined && (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(event.effectiveAt) ||
      !Number.isFinite(Date.parse(event.effectiveAt)))) ||
    !["active", "disabled", "deleted"].includes(event.status)
  )
    throw new DataError("INVALID_IDENTITY_EVENT");
  const result = await db.transaction(
    async (c) =>
      (
        await c.query<{ data: unknown }>(
          "SELECT public.learn_mock_identity_event($1,$2,$3,$4) data",
          [event.userId, event.revision, event.status, event.effectiveAt ?? null],
        )
      ).rows[0].data,
  );
  await relay?.({ userId: event.userId, revision: event.revision, status: event.status });
  return result;
}
export function toolIdentityRelay(bridge:ReturnType<typeof evidenceBridge>) {
  return async (event: Parameters<typeof applyIdentityEvent>[1]) => {
    const reply = await bridge.call(toolEvidencePath,{operation:"lifecycle:identity",event}) as {applied?:boolean};
    if (reply?.applied !== true) throw new DataError("TOOL_IDENTITY_UNCONFIRMED");
  };
}
