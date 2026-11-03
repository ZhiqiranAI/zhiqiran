import {
  reviewAdminCommand,
  reviewDecisionCommand,
  personalReviewRequest,
  firstRetestConfirmation,
  retestScheduleCommand,
  practiceEvidenceCommand,
  type RetestSchedule,
  type FirstRetestStatus,
  type ReviewAdmin,
  type ReviewEvidence,
  type ReviewQueueItem,
  type ReviewStatus,
} from "../../../../packages/core/src/courses/reviews";
import type { Principal } from "./auth.server";
import {
  DataError,
  type LearnDatabase,
  type Surface,
} from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import { boundedBytes, validateAttemptBytes } from "./attempt-files.server";
const uuid = (v: string) =>
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
export function createReviews(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
) {
  async function rpc<T>(
    p: Principal,
    surface: Surface,
    sql: string,
    args: unknown[] = [],
  ) {
    return (await database()).withIdentity(
      p,
      surface,
      async (c) => (await c.query<{ data: T }>(sql, args)).rows[0].data,
    );
  }
  function valid(id: string) {
    if (!uuid(id)) throw new DataError("INVALID_REVIEW");
  }
  async function download(p: Principal, id: string, fid: string) {
    valid(id);
    valid(fid);
    const f = await rpc<{
      id: string;
      name: string;
      size: number;
      sha256: string;
      objectKey: string;
    }>(p, "reviewer", "SELECT public.learn_review_file($1,$2)data", [id, fid]);
    const store = await objects();
    if ((await store.headObject(f.objectKey)).size !== f.size)
      throw new DataError("OBJECT_UNAVAILABLE");
    const bytes = await boundedBytes(
      (await store.getObjectStream(f.objectKey)).stream,
    );
    validateAttemptBytes(
      { name: f.name, size: f.size, sha256: f.sha256 },
      bytes,
    );
    return {
      file: { id: f.id, name: f.name, size: f.size, sha256: f.sha256 },
      bytes,
    };
  }
  return {
    async retestInbox(p: Principal) {
      return rpc<{ attemptId: string; dueAt: string; timezone: string }[]>(
        p, "learner", "SELECT public.learn_retest_inbox() data",
      );
    },
    async status(p: Principal, id: string) {
      valid(id);
      return rpc<ReviewStatus>(
        p,
        "learner",
        "SELECT public.learn_first_retest_feedback($1) || jsonb_build_object('retestTodo',public.learn_retest_todo_view($1)) data",
        [id],
      );
    },
    async confirmFirstRetest(p: Principal, id: string, input: unknown) {
      valid(id);
      const parsed = firstRetestConfirmation.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_REVIEW");
      return rpc<FirstRetestStatus>(
        p,
        "learner",
        "SELECT public.learn_confirm_first_retest($1,$2,$3)data",
        [id, parsed.data.reviewId, parsed.data.reviewRevision],
      );
    },
    async scheduleRetest(p: Principal, id: string, input: unknown) {
      valid(id);
      const parsed = retestScheduleCommand.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_REVIEW");
      return rpc<RetestSchedule>(
        p,
        "learner",
        "SELECT public.learn_retest_schedule_command($1,$2::jsonb)data",
        [id, JSON.stringify(parsed.data)],
      );
    },
    async recordPracticeEvidence(p: Principal, id: string, input: unknown) {
      valid(id);
      const parsed = practiceEvidenceCommand.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_REVIEW");
      const { targetAttemptId, kind, planRevision } = parsed.data;
      return rpc<{ attemptId: string; kind: string }>(
        p, "learner",
        "SELECT public.learn_record_practice_evidence($1,$2,$3,$4)data",
        [id, targetAttemptId, kind, planRevision],
      );
    },
    async request(p: Principal, id: string, input: unknown) {
      valid(id);
      const parsed = personalReviewRequest.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_REVIEW");
      return rpc<{ attemptId: string; state: string }>(
        p,
        "learner",
        "SELECT public.learn_review_request($1,$2::jsonb)data",
        [id, JSON.stringify(parsed.data)],
      );
    },
    async queue(p: Principal) {
      return rpc<ReviewQueueItem[]>(
        p,
        "reviewer",
        "SELECT public.learn_review_queue(false)data",
      );
    },
    async read(p: Principal, id: string) {
      valid(id);
      return rpc<ReviewEvidence>(
        p,
        "reviewer",
        "SELECT public.learn_review_read($1)data",
        [id],
      );
    },
    download,
    async decide(p: Principal, id: string, input: unknown) {
      valid(id);
      const parsed = reviewDecisionCommand.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_REVIEW");
      for (const ref of parsed.data.evidenceRefs)
        if (ref.kind === "file") await download(p, id, ref.fileId);
      return rpc<{
        reviewId: string;
        revision: number;
        result: string;
        replayed?: boolean;
      }>(p, "reviewer", "SELECT public.learn_review_decide($1,$2::jsonb)data", [
        id,
        JSON.stringify(parsed.data),
      ]);
    },
    async admin(p: Principal) {
      return rpc<ReviewAdmin>(
        p,
        "management",
        "SELECT public.learn_review_admin()data",
      );
    },
    async configure(p: Principal, input: unknown) {
      const parsed = reviewAdminCommand.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_REVIEW");
      return rpc<{
        revision: number;
        attemptId?: string;
        policyId?: string;
        state?: string;
      }>(
        p,
        "management",
        "SELECT public.learn_review_admin_command($1::jsonb)data",
        [JSON.stringify(parsed.data)],
      );
    },
    async sweep() {
      return (await database()).transaction(
        async (c) =>
          (
            await c.query<{ data: number }>(
              "SELECT public.learn_review_escalate()data",
            )
          ).rows[0].data,
      );
    },
  };
}
