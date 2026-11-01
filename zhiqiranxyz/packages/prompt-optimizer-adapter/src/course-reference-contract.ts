import type { PromptReference, PromptAsset } from "./asset-contract";
// F05/F08 implement their current course/enrolment/mentor facts. A saved pointer grants nothing.
export type CoursePromptReadRequest = {
  courseId: string;
  purpose: "learner-material" | "mentor-read";
  reference: PromptReference;
};
export type CoursePromptReader = {
  read: (
    actorId: string,
    request: CoursePromptReadRequest,
  ) => Promise<Pick<PromptAsset, "id" | "name" | "selected">>;
};
export async function readCoursePrompt(
  actorId: string,
  request: CoursePromptReadRequest,
  ports: {
    authorizeCurrentCourse: (
      actorId: string,
      courseId: string,
      purpose: CoursePromptReadRequest["purpose"],
    ) => Promise<void>;
    readCurrentOwnedVersion: (
      actorId: string,
      reference: PromptReference,
    ) => Promise<PromptAsset>;
  },
) {
  await ports.authorizeCurrentCourse(
    actorId,
    request.courseId,
    request.purpose,
  );
  const asset = await ports.readCurrentOwnedVersion(actorId, request.reference);
  return { id: asset.id, name: asset.name, selected: asset.selected };
}
