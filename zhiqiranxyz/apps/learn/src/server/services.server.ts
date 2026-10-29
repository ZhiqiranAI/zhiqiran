import type { Principal } from "./auth.server";
import {
  createLearnerAccess,
  createTeacherAccess,
  createManagementAccess,
  type ReadInput,
} from "./access.server";
import { createPersistentJobs } from "./jobs.server";
import type { LearnDatabase } from "./platform/database.server";
import type { FdeOssStorage } from "@zhiqiran/platform/node-entry";

export function createLearnServices(
  db: LearnDatabase,
  verify: (request: Request) => Promise<Principal | null>,
  objects: Pick<FdeOssStorage, "getObjectStream" | "headObject">,
) {
  const learner = createLearnerAccess(db, verify);
  return {
    learner,
    teacher: createTeacherAccess(db, verify),
    management: createManagementAccess(db, verify),
    jobs: createPersistentJobs(db),
    readPrivateObject(
      request: Request,
      input: ReadInput,
      options: { range?: string; signal?: AbortSignal } = {},
    ) {
      return learner.withAuthorizedObject(request, input, (resource) =>
        objects.getObjectStream(resource.objectKey!, options),
      );
    },
    headPrivateObject(request: Request, input: ReadInput) {
      return learner.withAuthorizedObject(request, input, (resource) =>
        objects.headObject(resource.objectKey!),
      );
    },
  };
}
