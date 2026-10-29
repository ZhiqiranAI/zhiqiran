import { createFileRoute, notFound } from "@tanstack/react-router";
import { publicCourses } from "@/core/courses/catalog";
import { PreviewPage } from "@/features/courses/courses-page";
import { SiteShell } from "@/shared/layout/site-shell";
export const Route = createFileRoute("/previews/$publicItemId")({
  loader: ({ params }) => {
    const preview = publicCourses.find(
      (c) => c.preview?.id === params.publicItemId,
    )?.preview;
    if (!preview) throw notFound();
    return preview;
  },
  component: () => (
    <SiteShell>
      <PreviewPage preview={Route.useLoaderData()} />
    </SiteShell>
  ),
});
