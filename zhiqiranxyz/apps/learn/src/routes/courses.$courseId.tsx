import { createFileRoute } from "@tanstack/react-router";
import {
  onlineCourseLoader,
  onlineCourseHeaders,
  onlineCoursePageMiddleware,
} from "../online-course-loader";
import { OnlineCourseReader } from "../online-course-reader";

export const Route = createFileRoute("/courses/$courseId")({
  headers: onlineCourseHeaders,
  server: { middleware: [onlineCoursePageMiddleware] },
  loader: ({ params, context }) => onlineCourseLoader(params, context),
  component: Outline,
});

function Outline() {
  const { courseId } = Route.useParams();
  return (
    <OnlineCourseReader courseId={courseId} page={Route.useLoaderData()} />
  );
}
