import type { Principal } from "./auth.server";
import {
  DataError,
  type LearnDatabase,
  type SqlConnection,
  type Surface,
} from "./platform/database.server";

export type LearningContext =
  | { kind: "self_paced"; enrollmentId: string }
  | {
      kind: "cohort";
      enrollmentId: string;
      classId: string;
      teachingSessionId?: string;
    }
  | { kind: "personal"; goalId?: string; toolRunId?: string };
export type ReadInput = {
  kind: "content" | "goal" | "object";
  resourceId: string;
  bindingId?: string;
  action: "read" | "preview" | "play" | "download" | "export";
  context?: LearningContext;
};
export type AccessResult = {
  id: string;
  kind: ReadInput["kind"];
  digest: string;
  body?: string;
  objectKey?: string;
  mime?: string;
  sha256?: string;
};
export async function resolveAccess(
  connection: SqlConnection,
  input: ReadInput,
): Promise<AccessResult> {
  const row = await connection.query<{ data: AccessResult }>(
    "SELECT public.learn_resolve_access($1,$2,$3,$4::jsonb) AS data",
    [
      input.kind,
      input.resourceId,
      input.action,
      JSON.stringify({
        ...input.context,
        ...(input.bindingId ? { bindingId: input.bindingId } : {}),
      }),
    ],
  );
  if (!row.rows[0]?.data) throw new DataError("ACCESS_DENIED");
  return row.rows[0].data;
}
function boundAccess(
  db: LearnDatabase,
  verify: (request: Request) => Promise<Principal | null>,
  surface: Surface,
) {
  return {
    async authorizeAndRead(request: Request, input: ReadInput) {
      const principal = await verify(request);
      if (!principal) throw new DataError("AUTH_REQUIRED");
      const result = await db.withIdentity(principal, surface, (c) =>
        resolveAccess(c, input),
      );
      // Object location is server-only and never part of a learner DTO.
      const { objectKey: _, ...dto } = result;
      return dto;
    },
    async withAuthorizedObject<T>(
      request: Request,
      input: ReadInput,
      read: (result: AccessResult) => Promise<T>,
    ) {
      const principal = await verify(request);
      if (!principal) throw new DataError("AUTH_REQUIRED");
      const result = await db.withIdentity(principal, surface, (c) =>
        resolveAccess(c, input),
      );
      if (result.kind !== "object" || !result.objectKey)
        throw new DataError("ACCESS_DENIED");
      // Authorization and object registration share one SQL snapshot. Release
      // the transaction before SDK I/O so storage errors retain their own codes.
      return read(result);
    },
  };
}
// Fixed server-side entry points: the caller cannot select a surface from a body/Referer.
export const createLearnerAccess = (
  db: LearnDatabase,
  verify: (r: Request) => Promise<Principal | null>,
) => boundAccess(db, verify, "learner");
export const createTeacherAccess = (
  db: LearnDatabase,
  verify: (r: Request) => Promise<Principal | null>,
) => boundAccess(db, verify, "teacher");
export const createManagementAccess = (
  db: LearnDatabase,
  verify: (r: Request) => Promise<Principal | null>,
) => boundAccess(db, verify, "management");
