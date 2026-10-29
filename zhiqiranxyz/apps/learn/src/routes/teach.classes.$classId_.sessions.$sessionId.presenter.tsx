import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import {
  presentationInputSchema,
  normalizePresentationSearch,
} from "@zhiqiranxyz/core/courses/experience";
import { Presentation } from "../presentation";
import { CourseAccessBoundary } from "../course-access-boundary";
const load = createServerFn({ method: "GET" })
  .validator((v: unknown) => presentationInputSchema.parse(v))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    setResponseHeader("Referrer-Policy", "no-referrer");
    const { runtime } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.presentationView(
          getRequest(),
          "presenter",
          data.classId,
          data.sessionId,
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
  "/teach/classes/$classId_/sessions/$sessionId/presenter",
)({
  validateSearch: normalizePresentationSearch,
  loader: async ({ params }) => {
    const r = await load({ data: params });
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href: "/auth/login?returnTo=%2Fworkspace%2Fteaching",
        });
      throw Error("课次演示不可用，请确认当前授课权和课次开放。");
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
    <CourseAccessBoundary recheck={recheck} label="正在重新确认演示权限…">
      <Presentation data={data} />
    </CourseAccessBoundary>
  );
}
