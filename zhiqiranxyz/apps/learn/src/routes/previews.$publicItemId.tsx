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
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: `${loaderData.title} · 知其然学习` }] : [],
  }),
  component: PublicPreview,
});

function PublicPreview() {
  const { title, markdown } = Route.useLoaderData();
  return (
    <main className="learn-preview">
      <a className="learn-back-link" href="/#previews">
        <span aria-hidden="true">←</span> 返回公开试读
      </a>
      <article className="learn-preview-article">
        <div className="learn-preview-heading">
          <p className="learn-kicker">公开试读</p>
          <h1>{title}</h1>
        </div>
        <div className="learn-preview-body">
          <SafeMarkdown source={markdown} />
        </div>
      </article>
    </main>
  );
}
