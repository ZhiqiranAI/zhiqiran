import { useCallback } from "react";
import { CourseAccessBoundary } from "../course-access-boundary";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseManager } from "../course-manager";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime } = await import("../server/runtime.server");
  try {
    return { data: await runtime.courseManagement(getRequest()), error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/manage/courses")({
  loader: async () => {
    const result = await load();
    if (!result.data) {
      if (result.error === "AUTH_REQUIRED")
        throw redirect({ href: "/auth/login?returnTo=%2Fmanage%2Fcourses" });
      throw new Error("课程管理入口不可用");
    }
    return result.data;
  },
  component: ManagementRoute,
});

function ManagementRoute() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck}>
      <CourseManager data={data} />
    </CourseAccessBoundary>
  );
}
