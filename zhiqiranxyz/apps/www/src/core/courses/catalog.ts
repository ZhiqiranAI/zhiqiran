import type { PublicCourseDTO } from "@zhiqiranxyz/core/courses/public";
export { publicCourses } from "@zhiqiranxyz/core/courses/public";

export function publicLearnOrigin(
  configuredOrigin = import.meta.env.VITE_LEARN_PUBLIC_ORIGIN,
) {
  if (!configuredOrigin) return;
  try {
    const origin = new URL(configuredOrigin);
    if (
      origin.protocol !== "https:" ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    )
      return;
    return origin.origin;
  } catch {
    return;
  }
}

// Learn evaluates the current publication and lesson access at the destination.
export function learnPreviewUrl(
  preview: NonNullable<PublicCourseDTO["preview"]>,
  configuredOrigin: string | undefined,
) {
  const origin = configuredOrigin && publicLearnOrigin(configuredOrigin);
  if (!preview.learnLesson || !origin) return;
  const { courseId, lessonId } = preview.learnLesson;
  return new URL(
    "/courses/" +
      encodeURIComponent(courseId) +
      "/lessons/" +
      encodeURIComponent(lessonId),
    origin,
  ).href;
}
