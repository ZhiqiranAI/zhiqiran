import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { SessionMaterialList } from "../classroom";
import { classroomReadSchema } from "@zhiqiranxyz/core/courses/classroom";
const load = createServerFn({ method: "GET" })
  .validator((v: unknown) => classroomReadSchema.parse(v))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime } = await import("../server/runtime.server");
    try {
      return { data: await runtime.materials(getRequest(), data), error: null };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : "UNAVAILABLE",
      };
    }
  });
export const Route = createFileRoute(
  "/learn/classes/$classId/sessions/$sessionId",
)({
  validateSearch: (search: Record<string, unknown>) => ({
    enrollmentId:
      typeof search.enrollmentId === "string" ? search.enrollmentId : "",
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const r = await load({
      data: { ...params, enrollmentId: deps.enrollmentId },
    });
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({ href: "/auth/login?returnTo=%2Fworkspace%2Fclasses" });
      throw new Error("课次材料不可用，请确认课程、成员、课次和发放状态。");
    }
    return r.data;
  },
  component: Page,
});
function Page() {
  const data = Route.useLoaderData(),
    router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新确认课次与材料许可…">
      <SessionMaterialList data={data} refresh={recheck} />
    </CourseAccessBoundary>
  );
}
