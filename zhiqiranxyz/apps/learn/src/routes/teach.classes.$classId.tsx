import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { Classroom } from "../classroom";
const load = createServerFn({ method: "GET" })
  .validator((v: unknown) => {
    if (typeof v !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(v))
      throw new Error("INVALID_CLASSROOM");
    return v;
  })
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime } = await import("../server/runtime.server");
    try {
      return { data: await runtime.classroom(getRequest(), data), error: null };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : "UNAVAILABLE",
      };
    }
  });
export const Route = createFileRoute("/teach/classes/$classId")({
  loader: async ({ params }) => {
    const r = await load({ data: params.classId });
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent("/teach/classes/" + params.classId),
        });
      throw new Error("课次操作入口不可用，请确认本班授课授权。");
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
    <CourseAccessBoundary recheck={recheck} label="正在重新确认授课权限…">
      <Classroom data={data} />
    </CourseAccessBoundary>
  );
}
