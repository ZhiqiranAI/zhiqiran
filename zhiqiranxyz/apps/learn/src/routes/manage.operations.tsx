import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { OperationsPanel } from "../operations-panel";
import { CourseAccessBoundary } from "../course-access-boundary";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  try {
    const { runtime } = await import("../server/runtime.server");
    return { data: await runtime.operations(getRequest()), error: null };
  } catch (e) {
    return {
      data: null,
      error:
        e instanceof Error && e.message === "AUTH_REQUIRED"
          ? "AUTH_REQUIRED"
          : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/manage/operations")({
  loader: async () => {
    const r = await load();
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({ href: "/auth/login?returnTo=%2Fmanage%2Foperations" });
      throw Error("入口不可用，请重新确认权限。");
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
      <OperationsPanel data={data} surface="operator" />
    </CourseAccessBoundary>
  );
}
