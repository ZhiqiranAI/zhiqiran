import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { SelfCourses } from "../self-courses";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime } = await import("../server/runtime.server");
  try {
    return {
      data: await runtime.selfCourses(getRequest(), false),
      error: null,
    };
  } catch (e) {
    return {
      data: null,
      error: e instanceof Error ? e.message : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/workspace_/courses")({
  loader: async () => {
    const r = await load();
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" + encodeURIComponent("/workspace/courses"),
        });
      throw Error("当前自学权益入口不可访问");
    }
    return r.data;
  },
  component: Page,
});
function Page() {
  const data = Route.useLoaderData(),
    router = useRouter(),
    recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck}>
      <SelfCourses initial={data} />
    </CourseAccessBoundary>
  );
}
