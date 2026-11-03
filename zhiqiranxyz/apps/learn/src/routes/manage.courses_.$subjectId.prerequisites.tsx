import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { QuestionBankManager } from "../question-bank-manager";
import { PrerequisiteManager } from "../prerequisite-manager";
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
        data: await runtime.prerequisiteManagement(
          getRequest(),
          data.subjectId,
        ),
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
  "/manage/courses_/$subjectId/prerequisites",
)({
  loader: async ({ params }) => {
    const r = await load({ data: { subjectId: params.subjectId } });
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent(
              "/manage/courses/" + params.subjectId + "/prerequisites",
            ),
        });
      throw new Error("个人前置配置入口不可用");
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
      label="正在重新确认个人前置配置权限…"
    >
      <>
        <PrerequisiteManager data={data} />
        {data.subjectId === "adp-fde" && <QuestionBankManager subjectId={data.subjectId} csrf={data.csrfToken} />}
      </>
    </CourseAccessBoundary>
  );
}
