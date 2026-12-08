import { createFileRoute } from "@tanstack/react-router";
import { publicCourses, publicLearnOrigin } from "@/core/courses/catalog";
import { CoursesPage } from "@/features/courses/courses-page";
import { SiteShell } from "@/shared/layout/site-shell";
export const Route = createFileRoute("/courses")({
  component: () => (
    <SiteShell>
      <CoursesPage courses={publicCourses} learnOrigin={publicLearnOrigin()} />
    </SiteShell>
  ),
});
