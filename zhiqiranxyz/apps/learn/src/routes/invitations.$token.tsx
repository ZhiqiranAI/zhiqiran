import { useCallback } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { CourseAccessBoundary } from "../course-access-boundary";
import { InvitationView } from "../people-manager";
const load = createServerFn({ method: "GET" })
  .validator((token: unknown) => {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
      throw new Error("INVALID_PEOPLE");
    return token;
  })
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    setResponseHeader("Referrer-Policy", "no-referrer");
    const { runtime } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.invitationPage(getRequest(), data),
        error: null,
      };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : "UNAVAILABLE",
      };
    }
  });
export const Route = createFileRoute("/invitations/$token")({
  loader: async ({ params }) => {
    const r = await load({ data: params.token });
    if (!r.data) {
      if (r.error === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent("/invitations/" + params.token),
        });
      throw new Error("邀请不可用或身份不符");
    }
    return r.data;
  },
  component: Page,
});
function Page() {
  const data = Route.useLoaderData(),
    { token } = Route.useParams(),
    router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新确认邀请…">
      <InvitationView data={data} token={token} />
    </CourseAccessBoundary>
  );
}
