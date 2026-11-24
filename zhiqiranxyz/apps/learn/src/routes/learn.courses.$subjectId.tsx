import { useCallback, useEffect } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import {
  courseReaderInputSchema,
  normalizeCourseReaderSearch,
} from "@zhiqiranxyz/core/courses/arrangement";
import type { LearningContext } from "../server/access.server";
import { CourseReader } from "../course-reader";
import { CourseAccessBoundary } from "../course-access-boundary";
const load = createServerFn({ method: "GET" })
  .validator((input: unknown) => courseReaderInputSchema.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime } = await import("../server/runtime.server");
    const target = await runtime.legacyCourseTarget(
      data.subjectId,
      data.nodeId,
    );
    if (target) return { target, data: null, error: null };
    try {
      return {
        target: null,
        data: await runtime.course(
          getRequest(),
          data.subjectId,
          data.context
            ? (JSON.parse(data.context) as LearningContext)
            : undefined,
          data.nodeId,
        ),
        error: null,
      };
    } catch (error) {
      return {
        target: null,
        data: null,
        error: error instanceof Error ? error.message : "UNAVAILABLE",
      };
    }
  });
export const Route = createFileRoute("/learn/courses/$subjectId")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...normalizeCourseReaderSearch(search),
    practiceSession:
      typeof search.practiceSession === "string" &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
        search.practiceSession,
      )
        ? search.practiceSession
        : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const result = await load({
      data: {
        subjectId: params.subjectId,
        nodeId: deps.nodeId,
        context: deps.context ? JSON.stringify(deps.context) : undefined,
      },
    });
    if (!result.data && !result.target && result.error !== "AUTH_REQUIRED")
      throw new Error("当前内容不可用，请检查授权或从当前目录重新进入");
    return result;
  },
  headers: () => ({ "Cache-Control": "private, no-store", Vary: "Cookie" }),
  component: LegacyCourseRoute,
});

const resolveAnchor = createServerFn({ method: "GET" })
  .validator((input: unknown) => courseReaderInputSchema.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { runtime } = await import("../server/runtime.server");
    return runtime.legacyCourseTarget(data.subjectId, data.nodeId);
  });

function withNotice(target: { href: string; missing: boolean }) {
  return target.href + (target.missing ? "?legacy=unavailable" : "");
}

function LegacyCourseRoute() {
  const result = Route.useLoaderData();
  const { subjectId } = Route.useParams();
  const search = Route.useSearch();
  const current = "/learn/courses/" + encodeURIComponent(subjectId);
  const params = new URLSearchParams();
  if (search.context) params.set("context", JSON.stringify(search.context));
  if (search.nodeId) params.set("nodeId", search.nodeId);
  if (search.practiceSession)
    params.set("practiceSession", search.practiceSession);
  const login =
    "/auth/login?returnTo=" +
    encodeURIComponent(current + (params.size ? "?" + params : ""));
  useEffect(() => {
    if (result.data) return;
    const hash = window.location.hash;
    if (!result.target) {
      window.location.replace(
        "/auth/login?returnTo=" +
          encodeURIComponent(
            window.location.pathname + window.location.search + hash,
          ),
      );
      return;
    }
    const fallback = withNotice(result.target);
    if (!hash) {
      window.location.replace(fallback);
      return;
    }
    let anchor: string;
    try {
      anchor = decodeURIComponent(hash.slice(1));
    } catch {
      window.location.replace(fallback);
      return;
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(anchor)) {
      window.location.replace(fallback);
      return;
    }
    let active = true;
    void resolveAnchor({ data: { subjectId, nodeId: anchor } })
      .then((target) => {
        if (active)
          window.location.replace(target ? withNotice(target) : fallback);
      })
      .catch(() => {
        if (active) window.location.replace(fallback);
      });
    return () => {
      active = false;
    };
  }, [result, subjectId]);
  if (result.data) return <ReaderRoute data={result.data} />;
  return (
    <main>
      <a href={result.target ? withNotice(result.target) : login}>
        {result.target ? "前往当前课程" : "登录后继续学习"}
      </a>
    </main>
  );
}
function ReaderRoute({
  data,
}: {
  data: NonNullable<Awaited<ReturnType<typeof load>>["data"]>;
}) {
  const { practiceSession } = Route.useSearch();
  const router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新确认课程访问权限…">
      <CourseReader
        data={data}
        deviceScope={data.deviceScope}
        delivery={data.delivery}
        documentQaLinks={data.documentQaLinks}
        practiceSession={practiceSession}
      />
    </CourseAccessBoundary>
  );
}
