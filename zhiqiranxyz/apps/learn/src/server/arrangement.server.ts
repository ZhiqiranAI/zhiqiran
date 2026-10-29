import { randomUUID } from "node:crypto";
import {
  arrangementSchema,
  arrangeCourse,
} from "@zhiqiranxyz/core/courses/arrangement";
import { draftCourse, importCourse } from "./courses.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
export async function editArrangement(
  db: LearnDatabase,
  principal: Principal,
  subjectId: string,
  input: unknown,
) {
  const parsed = arrangementSchema.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_ARRANGEMENT");
  const draft = await draftCourse(db, principal, subjectId);
  if (draft.draftDigest !== parsed.data.expectedDigest)
    throw new DataError("DATA_CONFLICT");
  let course;
  try {
    course = arrangeCourse(
      draft.course,
      parsed.data.operation,
      subjectId + ".node." + randomUUID(),
    );
  } catch {
    throw new DataError("INVALID_ARRANGEMENT");
  }
  // SQL rechecks edit duty and expectedDigest in the actual write transaction.
  return importCourse(db, principal, course, parsed.data.expectedDigest);
}
