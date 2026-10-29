import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { Workspace } from "../workspace";
const getWorkspace = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { runtime } = await import("../server/runtime.server");
  try {
    return { data: await runtime.workspace(getRequest()), error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "AUTH_UNAVAILABLE",
    };
  }
});
export const Route = createFileRoute("/workspace")({
  loader: async () => {
    const result = await getWorkspace();
    if (!result.data) {
      if (result.error === "AUTH_REQUIRED")
        throw redirect({ href: "/auth/login?returnTo=%2Fworkspace" });
      throw new Error("认证中心暂时不可用，请稍后重试");
    }
    return result.data;
  },
  component: () => <Workspace data={Route.useLoaderData()} />,
});
