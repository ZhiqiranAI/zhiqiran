import { createFileRoute, redirect, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { ToolView } from "../tool-view";
const page = createServerFn({ method: "GET" })
  .inputValidator((p: unknown) => {
    if (typeof p !== "string" || p.length > 240) throw Error("INVALID_PATH");
    return p;
  })
  .handler(async ({ data: path }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime, failureCode } = await import("../server/runtime.server");
    try {
      return { data: await runtime.page(getRequest(), path), code: null };
    } catch (e) {
      return {
        data: null,
        code: failureCode(e),
      };
    }
  });
export const Route = createFileRoute("/$")({
  loader: async ({ location }) => {
    const result = await page({ data: location.pathname });
    if (!result.data) {
      if (result.code === "AUTH_REQUIRED")
        throw redirect({
          href: "/auth/login?returnTo=" + encodeURIComponent(location.pathname),
        });
      if (result.code === "NOT_FOUND") throw notFound();
      throw Error("当前页面不可访问");
    }
    return result.data;
  },
  component: () => <ToolView data={Route.useLoaderData()} />,
});
