import { createFileRoute, redirect, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { ToolView } from "../tool-view";
const page = createServerFn({ method: "GET" })
  .inputValidator((p: unknown) => {
    if (!p || typeof p !== "object") throw Error("INVALID_PATH");
    const v = p as {
      path: string;
      runId?: string;
      compareId?: string;
      assetId?: string;
      versionId?: string;
      courseRef?: string;
    };
    if (
      v.compareId !== undefined &&
      !/^[a-zA-Z0-9_-]{1,120}$/.test(v.compareId)
    )
      throw Error("INVALID_PATH");
    if (
      typeof v.path !== "string" ||
      v.path.length > 240 ||
      (v.runId !== undefined && !/^[a-zA-Z0-9_-]{1,120}$/.test(v.runId))
    )
      throw Error("INVALID_PATH");
    for (const id of [v.assetId, v.versionId])
      if (id !== undefined && !/^[a-zA-Z0-9_-]{1,120}$/.test(id))
        throw Error("INVALID_PATH");
    if (v.courseRef !== undefined && (typeof v.courseRef !== "string" || v.courseRef.length > 1100)) throw Error("INVALID_PATH");
    return v;
  })
  .handler(async ({ data: { path, runId, compareId, assetId, versionId, courseRef } }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime, failureCode } = await import("../server/runtime.server");
    try {
      return {
        data: await runtime.page(
          getRequest(),
          path,
          runId,
          compareId,
          assetId,
          versionId,
          courseRef,
        ),
        code: null,
      };
    } catch (e) {
      return {
        data: null,
        code: failureCode(e),
      };
    }
  });
export const Route = createFileRoute("/$")({
  loader: async ({ location }) => {
    const runId =
      new URLSearchParams(location.searchStr).get("run") ?? undefined;
    const compareId =
      new URLSearchParams(location.searchStr).get("compare") ?? undefined;
    const assetId =
        new URLSearchParams(location.searchStr).get("asset") ?? undefined,
      versionId =
        new URLSearchParams(location.searchStr).get("version") ?? undefined;
    const params = new URLSearchParams(location.searchStr);
    const courseRef = params.get("course") ?? undefined;
    if (courseRef !== undefined && (location.pathname !== "/document-qa" || [...params.keys()].join(",") !== "course")) throw notFound();
    const result = await page({
      data: { path: location.pathname, runId, compareId, assetId, versionId, courseRef },
    });
    if (!result.data) {
      if (result.code === "AUTH_REQUIRED")
        throw redirect({
          href:
            "/auth/login?returnTo=" +
            encodeURIComponent(location.pathname + location.searchStr),
        });
      if (result.code === "NOT_FOUND") throw notFound();
      throw Error("当前页面不可访问");
    }
    return result.data;
  },
  component: () => <ToolView data={Route.useLoaderData()} />,
});
