import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { CompletionManager } from "../completion-manager";
const load = createServerFn({ method: "GET" })
  .inputValidator((v: unknown) => {
    const subjectId = (v as { subjectId: string })?.subjectId;
    if (!/^[a-zA-Z0-9._-]{1,128}$/.test(subjectId))
      throw Error("INVALID_STUDY");
    return { subjectId };
  })
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    setResponseHeader("Referrer-Policy", "no-referrer");
    const { runtime } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.completionManagement(getRequest(), data.subjectId),
        error: null,
      };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : "UNAVAILABLE",
      };
    }
  });
export const Route = createFileRoute(
  "/manage/courses_/$subjectId/continuation",
)({
  loader: async ({ params }) => {
    const r = await load({ data: { subjectId: params.subjectId } });
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent(
              "/manage/courses/" + params.subjectId + "/continuation",
            ),
        });
      throw new Error("本轮任务完成条件配置入口不可用");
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
    <CourseAccessBoundary
      recheck={recheck}
      label="正在重新确认本轮任务完成条件配置权限…"
    >
      <CompletionManager data={data} subjectId={Route.useParams().subjectId} />
    </CourseAccessBoundary>
  );
}
