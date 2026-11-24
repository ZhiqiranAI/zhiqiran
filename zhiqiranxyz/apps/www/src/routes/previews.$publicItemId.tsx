import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { learnPreviewUrl, publicCourses } from "@/core/courses/catalog";
import { PreviewPage } from "@/features/courses/courses-page";
import { SiteShell } from "@/shared/layout/site-shell";
export const Route = createFileRoute("/previews/$publicItemId")({
  loader: ({ params }) => {
    const preview = publicCourses.find(
      (c) => c.preview?.id === params.publicItemId,
    )?.preview;
    if (!preview) throw notFound();
    const href = learnPreviewUrl(
      preview,
      import.meta.env.VITE_LEARN_PUBLIC_ORIGIN,
    );
    if (href)
      throw redirect({
        href,
        statusCode: 302,
        headers: { "Cache-Control": "no-store" },
      });
    return preview;
  },
  component: () => (
    <SiteShell>
      <PreviewPage preview={Route.useLoaderData()} />
    </SiteShell>
  ),
});
