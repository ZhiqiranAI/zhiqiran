import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import {
  courseReaderInputSchema,
  normalizeCourseReaderSearch,
} from "@zhiqiranxyz/core/courses/arrangement";
import type { LearningContext } from "../server/access.server";
import { CourseReader } from "../course-reader";
import { CourseAccessBoundary } from "../course-access-boundary";
const load = createServerFn({ method: "GET" })
  .validator((input: unknown) => courseReaderInputSchema.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.course(
          getRequest(),
          "learner",
          data.subjectId,
          data.context
            ? (JSON.parse(data.context) as LearningContext)
            : undefined,
          data.nodeId,
        ),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : "UNAVAILABLE",
      };
    }
  });
export const Route = createFileRoute("/learn/courses/$subjectId")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...normalizeCourseReaderSearch(search),
    practiceSession: typeof search.practiceSession === "string" &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(search.practiceSession)
      ? search.practiceSession : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const result = await load({
      data: {
        subjectId: params.subjectId,
        nodeId: deps.nodeId,
        context: deps.context ? JSON.stringify(deps.context) : undefined,
      },
    });
    if (!result.data) {
      if (result.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent(
              "/learn/courses/" +
                params.subjectId +
                (deps.context
                  ? "?context=" +
                    encodeURIComponent(JSON.stringify(deps.context))
                  : ""),
            ),
        });
      throw new Error("当前内容不可用，请检查授权或从当前目录重新进入");
    }
    return result.data;
  },
  component: ReaderRoute,
});
function ReaderRoute() {
  const { practiceSession } = Route.useSearch();
  const data = Route.useLoaderData(),
    router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新确认课程访问权限…">
      <CourseReader
        data={data}
        deviceScope={data.deviceScope}
        delivery={data.delivery}
        documentQaLinks={data.documentQaLinks}
        practiceSession={practiceSession}
        teacher={false}
      />
    </CourseAccessBoundary>
  );
}
