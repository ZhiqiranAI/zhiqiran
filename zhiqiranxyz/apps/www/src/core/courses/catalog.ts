import { publicCatalogSchema } from "@zhiqiranxyz/core/courses/public";
import data from "./public-catalog.json";
// This module has no learn/DB/source-content dependency. Invalid extra private
// fields fail closed instead of being silently copied into public hydration.
export const publicCourses = publicCatalogSchema.parse(data);
if (
  new Set(publicCourses.map((c) => c.id)).size !== publicCourses.length ||
  new Set(publicCourses.flatMap((c) => (c.preview ? [c.preview.id] : [])))
    .size !== publicCourses.filter((c) => c.preview).length
)
  throw new Error("DUPLICATE_PUBLIC_ID");

// The catalog records a reviewed content match. Learn evaluates the current
// publication and lesson access on every visit to the destination.
export function learnPreviewUrl(
  preview: NonNullable<(typeof publicCourses)[number]["preview"]>,
  configuredOrigin: string | undefined,
) {
  if (!preview.learnLesson || !configuredOrigin) return;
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
    const { courseId, lessonId } = preview.learnLesson;
    return new URL(
      "/courses/" +
        encodeURIComponent(courseId) +
        "/lessons/" +
        encodeURIComponent(lessonId),
      origin,
    ).href;
  } catch {
    return;
  }
}
