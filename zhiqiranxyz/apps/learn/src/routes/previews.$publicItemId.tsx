import { createFileRoute, notFound } from "@tanstack/react-router";
import { publicCourses } from "@zhiqiranxyz/core/courses/public";
import { SafeMarkdown } from "../content/safe-markdown";

export const Route = createFileRoute("/previews/$publicItemId")({
  loader: ({ params }) => {
    const course = publicCourses.find(
      ({ preview }) => preview?.id === params.publicItemId,
    );
    if (!course?.preview) throw notFound();
    return {
      title: course.title,
      markdown: course.preview.paragraphs.join("\n\n"),
    };
  },
  component: PublicPreview,
});

function PublicPreview() {
  const { title, markdown } = Route.useLoaderData();
  return (
    <main>
      <article>
        <h1>{title} · 公开试读</h1>
        <SafeMarkdown source={markdown} />
      </article>
      <a href="/">返回学习入口</a>
    </main>
  );
}
