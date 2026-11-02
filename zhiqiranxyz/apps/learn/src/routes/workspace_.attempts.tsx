import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { PersonalAttempts } from "../personal-attempts";
const load = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime } = await import("../server/runtime.server");
  try {
    return { data: await runtime.personalAttempts(getRequest()), error: null };
  } catch (e) {
    return {
      data: null,
      error: e instanceof Error ? e.message : "UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/workspace_/attempts")({
  loader: async () => {
    const r = await load();
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href: "/auth/login?returnTo=%2Fworkspace%2Fattempts",
        });
      throw Error("个人尝试入口不可访问");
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
    <CourseAccessBoundary recheck={recheck} label="正在重新确认本人尝试访问…">
      <PersonalAttempts initial={initial} />
    </CourseAccessBoundary>
  );
}
