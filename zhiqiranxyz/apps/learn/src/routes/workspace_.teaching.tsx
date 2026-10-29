import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { MyClassList } from "../people-manager";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime } = await import("../server/runtime.server");
  try {
    return {
      data: await runtime.classes(getRequest(), "teacher"),
      error: null,
    };
  } catch (e) {
    return {
      data: null,
      error: e instanceof Error ? e.message : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/workspace_/teaching")({
  loader: async () => {
    const r = await load();
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href: "/auth/login?returnTo=%2Fworkspace%2Fteaching",
        });
      throw new Error("班级入口不可用");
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
    <CourseAccessBoundary recheck={recheck} label="正在重新确认班级权限…">
      <MyClassList data={data} surface="teacher" />
    </CourseAccessBoundary>
  );
}
