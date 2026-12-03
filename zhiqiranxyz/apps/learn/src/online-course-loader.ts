import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { courseTiming } from "./server/measurements.server";
import {
  onlineCourseIdPattern,
  onlineCoursePathPattern,
  onlineCourseStatus,
  type OnlineCoursePage,
} from "./online-course";

export const loadOnlineCourse = createServerFn({ method: "GET" })
  .validator((input: { courseId: string; lessonId?: string }) => {
    if (
      !onlineCourseIdPattern.test(input?.courseId ?? "") ||
      (input.lessonId !== undefined &&
        !onlineCourseIdPattern.test(input.lessonId))
    ) {
      throw new Error("INVALID_COURSE_PATH");
    }
    return input;
  })
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    setResponseHeader("Vary", "Cookie");
    setResponseHeader("Referrer-Policy", "no-referrer");
    const { runtime } = await import("./server/runtime.server");
    const timing = courseTiming();
    try {
      return await runtime.onlineCourse(
        getRequest(),
        data.courseId,
        data.lessonId ?? null,
        timing,
      );
    } finally {
      setResponseHeader("Server-Timing", timing.header());
    }
  });

export const onlineCoursePageMiddleware = createMiddleware().server(
  async ({ request, next }) => {
    const match = onlineCoursePathPattern.exec(new URL(request.url).pathname);
    if (!match) return next();
    const { runtime } = await import("./server/runtime.server");
    const timing = courseTiming();
    const onlineCoursePage = await runtime.onlineCourse(
      request,
      match[1],
      match[2] ?? null,
      timing,
    );
    const serverTiming = timing.header();
    const result = await next({ context: { onlineCoursePage } });
    const status = onlineCourseStatus(onlineCoursePage);
    const headers = new Headers(result.response.headers);
    headers.append("Server-Timing", serverTiming);
    return new Response(result.response.body, {
      status: result.response.status === 200 ? status : result.response.status,
      headers,
    });
  },
);

export const onlineCourseHeaders = () => ({
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "Referrer-Policy": "no-referrer",
});

export function onlineCourseLoader(
  params: { courseId: string; lessonId?: string },
  context: { serverContext?: { onlineCoursePage?: OnlineCoursePage } },
) {
  return (
    context.serverContext?.onlineCoursePage ??
    loadOnlineCourse({ data: params })
  );
}
