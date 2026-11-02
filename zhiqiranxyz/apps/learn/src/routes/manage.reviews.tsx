import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { ReviewManager } from "../review-manager";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime } = await import("../server/runtime.server");
  try {
    return { data: await runtime.reviewManagement(getRequest()), error: null };
  } catch (e) {
    return {
      data: null,
      error: e instanceof Error ? e.message : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/manage/reviews")({
  loader: async () => {
    const r = await load();
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href: "/auth/login?returnTo=" + encodeURIComponent("/manage/reviews"),
        });
      throw Error("当前复核范围不可访问");
    }
    return r.data;
  },
  component: Page,
});
function Page() {
  const initial = Route.useLoaderData(),
    router = useRouter(),
    recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新核对复核分配…">
      <ReviewManager initial={initial} />
    </CourseAccessBoundary>
  );
}
