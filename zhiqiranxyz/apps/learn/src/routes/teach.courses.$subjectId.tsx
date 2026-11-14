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
import { denyPrivatePage, privatePageResponse } from "../private-page-response";
const load = createServerFn({ method: "GET" })
  .validator((input: unknown) => courseReaderInputSchema.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.course(
          getRequest(),
          "teacher",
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
export const Route = createFileRoute("/teach/courses/$subjectId")({
  validateSearch: normalizeCourseReaderSearch,
  loaderDeps: ({ search }) => search,
  server: { middleware: [privatePageResponse] },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: async ({ params, deps }) => {
    const result = await load({
      data: {
        subjectId: params.subjectId,
        nodeId: deps.nodeId,
        context: deps.context ? JSON.stringify(deps.context) : undefined,
      },
    });
    if (result.error === "ACCESS_DENIED") {
      denyPrivatePage();
      return { data: null };
    }
    if (!result.data) {
      if (result.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent(
              "/teach/courses/" +
                params.subjectId +
                (deps.context
                  ? "?context=" +
                    encodeURIComponent(JSON.stringify(deps.context))
                  : ""),
            ),
        });
      throw new Error("当前内容不可用，请检查授权或从当前目录重新进入");
    }
    return { data: result.data };
  },
  component: ReaderRoute,
});
function ReaderRoute() {
  const { data } = Route.useLoaderData(),
    router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  if (!data)
    return (
      <main>
        <h1>无权访问</h1>
        <p>当前内容不可用，请检查授权或从当前目录重新进入</p>
      </main>
    );
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新确认课程访问权限…">
      <CourseReader
        data={data}
        deviceScope={data.deviceScope}
        delivery={data.delivery}
        teacher={true}
      />
    </CourseAccessBoundary>
  );
}
