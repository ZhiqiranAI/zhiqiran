import { createFileRoute } from "@tanstack/react-router";
import {
  onlineCourseLoader,
  onlineCourseHeaders,
  onlineCoursePageMiddleware,
} from "../online-course-loader";
import { OnlineCourseReader } from "../online-course-reader";

export const Route = createFileRoute("/courses/$courseId_/lessons/$lessonId")({
  headers: onlineCourseHeaders,
  server: { middleware: [onlineCoursePageMiddleware] },
  loader: ({ params, context }) => onlineCourseLoader(params, context),
  component: Lesson,
});

function Lesson() {
  const { courseId, lessonId } = Route.useParams();
  return (
    <OnlineCourseReader
      key={lessonId}
      courseId={courseId}
      lessonId={lessonId}
      page={Route.useLoaderData()}
    />
  );
}
