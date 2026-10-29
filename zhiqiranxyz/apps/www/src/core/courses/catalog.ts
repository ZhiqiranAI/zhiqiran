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
