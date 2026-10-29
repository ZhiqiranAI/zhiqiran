import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { PeopleManager } from "../people-manager";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  setResponseHeader("Referrer-Policy", "no-referrer");
  const { runtime } = await import("../server/runtime.server");
  try {
    return { data: await runtime.people(getRequest()), error: null };
  } catch (e) {
    return {
      data: null,
      error: e instanceof Error ? e.message : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/manage/classes")({
  loader: async () => {
    const r = await load();
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({ href: "/auth/login?returnTo=%2Fmanage%2Fclasses" });
      throw new Error("班级管理入口不可用");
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
    <CourseAccessBoundary recheck={recheck} label="正在重新确认班级管理权限…">
      <PeopleManager data={data} />
    </CourseAccessBoundary>
  );
}
