import { useCallback } from "react";
import { createFileRoute, notFound, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { FileReviewManager } from "../file-review-manager";
const load = createServerFn({ method: "GET" })
  .validator((s: unknown) => {
    if (typeof s !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(s))
      throw new Error("INVALID_FILE_REVIEW");
    return s;
  })
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    setResponseHeader("Referrer-Policy", "no-referrer");
    const { runtime } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.fileReviewManagement(getRequest(), data),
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
  "/manage/courses_/$subjectId/file-reviews",
)({
  loader: async ({ params }) => {
    const r = await load({ data: params.subjectId });
    if (!r.data) {
      if (r.error === "FILE_REVIEW_DISABLED") throw notFound();
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent(
              "/manage/courses/" + params.subjectId + "/file-reviews",
            ),
        });
      throw new Error("文件审核入口不可用，请确认当前审核职责。");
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
    <CourseAccessBoundary recheck={recheck} label="正在重新核验文件审核权限…">
      <FileReviewManager data={data} />
    </CourseAccessBoundary>
  );
}
