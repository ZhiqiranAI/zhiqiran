import { certificationOperations } from "./certification-operations.server";
import { assessmentRemediation } from "./assessment-remediation.server";
import { mockReport } from "./mock-report.server";
import { readMockSnapshot, writeMockDelivery } from "./mock-snapshot.server";
import { createPracticeSessions, readPracticeReport, practiceReview } from "./practice-session.server";
import { createQuestionBank } from "./question-bank.server";
import { ownerEvidenceExport } from "./owner-evidence-export.server";
import { evidenceBridge, learnEvidencePath } from "../../../../packages/tool-contracts/src/evidence-bridge.server";
import { createLearnEvidence } from "./tool-evidence.server";
import { createLearnDocumentQa } from "./document-qa-source.server";
import { courseSourcePath } from "../../../../packages/tool-contracts/src/document-qa-auth.server";
import { createReviews } from "./reviews.server";
import { createAttempts } from "./attempts.server";
import { boundedBytes } from "./attempt-files.server";
import { createContinuation } from "./continuation.server";
import { createPersonalGoals } from "./personal-goals.server";
import { createPrerequisites } from "./prerequisites.server";
import { createStudy } from "./study.server";
import { selfStudyContext } from "../../../../packages/core/src/courses/study";
import { selfIndex, claimSelf, commandSelf } from "./self-entitlements.server";
import { withServerTiming } from "./measurements.server";
import {
  accountData,
  operationsData,
  operationsCommand,
} from "./operations.server";
import { presentation } from "./presentation.server";
import { createDownloads } from "./downloads.server";
import {
  deliveryObjects,
  type DeliveryObjects,
} from "./delivery-objects.server";
import { createPackageWorker } from "./package-worker.server";
import {
  createFileReviewService,
  type FileReviewDependencies,
} from "./file-review.server";
import {
  classroomContext,
  classroomCommand,
  sessionMaterials,
} from "./classroom.server";
import {
  peopleIndex,
  peopleCommand,
  invitation,
  myClasses,
} from "./people.server";
import { editArrangement } from "./arrangement.server";
import {
  publicationContext,
  publicationAction,
  candidatePreview,
} from "./publishing.server";
import {
  importCourse,
  draftCourse,
  currentCourse,
  managementIndex,
} from "./courses.server";
import type { LearningContext } from "./access.server";
import { randomBytes } from "node:crypto";
import { runtimeDatabase, workspaceSummary } from "./workspace.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import {
  AuthError,
  checkWrite,
  cookie,
  createAuthAdapter,
  createFixtureAuthority,
  csrfToken,
  readConfig,
  safeReturnTo,
} from "./auth.server";

export function createRuntime(
  config = readConfig(process.env),
  authority = createFixtureAuthority(),
  transport = globalThis.fetch,
  database: () => Promise<LearnDatabase> = () => runtimeDatabase(config.mode),
  reviewDependencies?: FileReviewDependencies,
  downloadObjects?: () => Promise<DeliveryObjects>,
  evidenceTransport = fetch,
) {
  const adapter = createAuthAdapter(
    config,
    config.mode === "fixture" ? authority.transport : transport,
  );
  const fileReviews = createFileReviewService(
    database,
    config.mode,
    reviewDependencies,
  );
  const objects = downloadObjects ?? deliveryObjects(config.mode);
  const downloads = createDownloads(database, objects);
  const attempts = createAttempts(database, objects);
  const documentQa = createLearnDocumentQa(config.mode, process.env, database);
  const reviews = createReviews(database, objects);
  const evidence = createLearnEvidence(database,evidenceBridge(config.mode,process.env,evidenceTransport));
  const continuation = createContinuation(database);
  const goals = createPersonalGoals(database);
  const study = createStudy(database, objects);
  const prerequisites = createPrerequisites(database);
  const practiceSessions = createPracticeSessions(database);
  const questionBank = createQuestionBank(database);
  const packageWorker = createPackageWorker(database, objects);
  let fixtureWorkerRunning = false;
  function wakeFixtureWorker() {
    if (config.mode !== "fixture" || fixtureWorkerRunning) return;
    fixtureWorkerRunning = true;
    setTimeout(() => {
      void (async () => {
        try {
          while (await packageWorker.tick("fixture-package-worker")) {}
        } catch {
        } finally {
          fixtureWorkerRunning = false;
        }
      })();
    }, 0);
  }
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
  async function workspace(request: Request) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    const db = await database();
    let canManage = false;
    try {
      await managementIndex(db, principal);
      canManage = true;
    } catch (error) {
      if (!(error instanceof DataError) || error.code !== "ACCESS_DENIED")
        throw error;
    }
    let canManagePeople = false;
    try {
      await peopleIndex(db, principal);
      canManagePeople = true;
    } catch (error) {
      if (!(error instanceof DataError) || error.code !== "ACCESS_DENIED")
        throw error;
    }
    let canOperate = false;
    try {
      await operationsData(db, principal);
      canOperate = true;
    } catch (e) {
      if (
        !(e instanceof DataError) ||
        !["ACCESS_DENIED", "DATABASE_UNAVAILABLE"].includes(e.code)
      )
        throw e;
    }
    let mentorCount = 0,
      canManageReviews = false;
    try {
      mentorCount = (await reviews.queue(principal)).length;
    } catch {}
    try {
      await reviews.admin(principal);
      canManageReviews = true;
    } catch {}
    return {
      user: { userId: principal.userId, displayName: principal.displayName },
      csrfToken: csrfToken(principal.sessionId, config),
      summary: await workspaceSummary(db, principal),
      entries: [
        ...(mentorCount
          ? [
              {
                title: "导师个人复核队列",
                state: "仅明确分配的已提交原件与评价依据",
                href: "/mentor/reviews",
              },
            ]
          : []),
        ...(canManageReviews
          ? [
              {
                title: "导师责任与超时分配",
                state: "公布工作日历、服务配置和逐提交分配",
                href: "/manage/reviews",
              },
            ]
          : []),
        {
          title: "个人尝试与成果",
          state: "条件快照、本人草稿、文件与提交记录",
          href: "/workspace/attempts",
        },
        {
          title: "个人目标与原始基线",
          state: "本人填写目标、可用时间和原始记录；无需课程授权",
          href: "/workspace/goals",
        },
        {
          title: "本人数据与问题处理",
          state: "导出、删除、恢复及问题状态",
          href: "/workspace/account",
        },
        ...(canOperate
          ? [
              {
                title: "运营与审计",
                state: "问题处理、运行概况和审计",
                href: "/manage/operations",
              },
            ]
          : []),
        {
          title: "我的班级",
          state: "查看本人学习班级",
          href: "/workspace/classes",
        },
        {
          title: "授课班级",
          state: "查看获授权授课班级",
          href: "/workspace/teaching",
        },
        ...(canManagePeople
          ? [
              {
                title: "班级与课程职责",
                state: "管理邀请、成员和期限",
                href: "/manage/classes",
              },
            ]
          : []),
        {
          title: "自学课程与个人权益",
          state: "登录领取或查看本人授权",
          href: "/workspace/courses",
        },
        ...(canManagePeople
          ? [
              {
                title: "自学权益管理",
                state: "配置领取规则、授予与撤销个人权益",
                href: "/manage/enrollments",
              },
            ]
          : []),
        { title: "教师工作入口", state: "尚未开放" },
        canManage
          ? {
              title: "课程工作稿",
              state: "可导入工作稿",
              href: "/manage/courses",
            }
          : { title: "内容与授权管理", state: "尚未开放" },
      ],
    };
  }
  async function courseManagement(request: Request) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await managementIndex(await database(), principal)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function people(request: Request) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await peopleIndex(await database(), principal)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function invitationPage(request: Request, token: string) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await invitation(await database(), principal, token)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function classes(request: Request, surface: "learner" | "teacher") {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return myClasses(await database(), principal, surface);
  }
  async function fileReviewManagement(request: Request, subject: string) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await fileReviews.index(principal, subject)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function classroom(request: Request, classId: string) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await classroomContext(await database(), principal, classId)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function materials(request: Request, input: unknown) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    const data = await sessionMaterials(await database(), principal, input);
    const value = input as { enrollmentId: string };
    return {
      ...data,
      delivery: {
        items: data.materials
          .filter((m) => m.kind === "object" && m.purpose === "download")
          .map((m) => ({
            assetId: m.targetId,
            bindingId: m.bindingId,
            title: m.title,
          })),
        context: {
          kind: "cohort" as const,
          enrollmentId: value.enrollmentId,
          classId: data.classId,
          teachingSessionId: data.sessionId,
        },
        csrfToken: csrfToken(principal.sessionId, config),
      },
    };
  }
  async function course(
    request: Request,
    surface: "learner" | "teacher",
    subjectId: string,
    context?: import("./access.server").LearningContext,
    nodeId?: string,
  ) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    const data = await currentCourse(
      await database(),
      principal,
      surface,
      subjectId,
      context,
      request.headers.get("If-Match") ?? undefined,
    );
    if (nodeId && !data.nodes.some((n) => n.id === nodeId))
      throw new DataError("COURSE_NOT_FOUND");
    return {
      ...data,
      documentQaLinks: surface === "learner"
        ? documentQa.links(subjectId, data.lessons.filter((l) => l.availability !== "blocked").flatMap((l) => l.blocks), context)
        : {},
      deviceScope: JSON.stringify([
        principal.userId,
        surface,
        subjectId,
        context ?? {},
      ]),
      delivery: {
        items: await downloads.index(
          principal,
          surface,
          subjectId,
          context ?? {},
        ),
        context: (context ??
          {}) as import("@zhiqiranxyz/core/courses/downloads").DownloadPanelData["context"],
        csrfToken: csrfToken(principal.sessionId, config),
      },
    };
  }
  async function presentationView(
    request: Request,
    surface: "presenter" | "projection",
    classId: string,
    sessionId: string,
  ) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return presentation(await database(), principal, surface, {
      classId,
      sessionId,
    });
  }
  async function account(request: Request) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await accountData(await database(), principal)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function operations(request: Request) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await operationsData(await database(), principal)),
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function selfCourses(request: Request, manage = false) {
    const principal = await adapter.session(request);
    if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await selfIndex(await database(), principal, manage)),
      userId: principal.userId,
      manage,
      csrfToken: csrfToken(principal.sessionId, config),
    };
  }
  async function studyManagement(request: Request, subject: string) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    const media = await study.videos.admin(p, subject);
    return {
      ...(media.canEdit ? await study.admin(p, subject) : { subjectId: subject, lessons: [], assets: [] }),
      media,
      csrfToken: csrfToken(p.sessionId, config),
    };
  }
  async function prerequisiteManagement(request: Request, subject: string) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await prerequisites.admin(p, subject)),
      csrfToken: csrfToken(p.sessionId, config),
    };
  }
  async function completionManagement(request: Request, subject: string) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await continuation.admin(p, subject)),
      csrfToken: csrfToken(p.sessionId, config),
    };
  }
  async function personalGoals(request: Request) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await goals.index(p)),
      csrfToken: csrfToken(p.sessionId, config),
    };
  }
  async function personalAttempts(request: Request) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await attempts.index(p)),
      retestTodos: await reviews.retestInbox(p),
      goals: (await goals.index(p)).goals,
      csrfToken: csrfToken(p.sessionId, config),
      userId: p.userId,
    };
  }
  async function mentorReviews(request: Request) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      queue: await reviews.queue(p),
      userId: p.userId,
      csrfToken: csrfToken(p.sessionId, config),
    };
  }
  async function reviewManagement(request: Request) {
    const p = await adapter.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return {
      ...(await reviews.admin(p)),
      userId: p.userId,
      csrfToken: csrfToken(p.sessionId, config),
    };
  }
  async function api(request: Request): Promise<Response> {
    const requestId = randomBytes(8).toString("hex");
    const json = (data: unknown, status = 200) =>
      Response.json({ requestId, data }, { status, headers });
    const redirect = (to: string, cookies: string[] = []) => {
      const h = new Headers({ ...headers, Location: to });
      for (const c of cookies) h.append("Set-Cookie", c);
      return new Response(null, { status: 303, headers: h });
    };
    try {
      const path = new URL(request.url).pathname;
      if (path === learnEvidencePath) return json(await evidence.verify(request));
      if (path === courseSourcePath) return json(await documentQa.read(request));
      const reviewRoute =
          /^\/api\/mentor\/reviews(?:\/([a-f0-9-]{36})(?:\/files\/([a-f0-9-]{36}))?)?$/.exec(
            path,
          ),
        feedbackRoute =
          /^\/api\/personal\/attempts\/([a-f0-9-]{36})\/feedback$/.exec(path);
      if (reviewRoute || feedbackRoute || path === "/api/manage/reviews") {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        if (reviewRoute?.[1] && !reviewRoute[2] && request.method === "GET" &&
            new URL(request.url).search === "?evidence=1")
          return json(await evidence.view(p,reviewRoute[1],"mentor"));
        if (new URL(request.url).search) throw new DataError("INVALID_REVIEW");
        const id = reviewRoute?.[1] ?? feedbackRoute?.[1],
          fid = reviewRoute?.[2],
          manage = path === "/api/manage/reviews";
        if (fid && id) {
          if (!["GET", "HEAD"].includes(request.method))
            return json({ code: "METHOD_NOT_ALLOWED" }, 405);
          if (request.headers.has("range"))
            return new Response(null, { status: 416, headers });
          const d = await reviews.download(p, id, fid);
          return new Response(
            request.method === "HEAD" ? null : new Uint8Array(d.bytes),
            {
              headers: {
                ...headers,
                "Content-Type": "application/octet-stream",
                "Content-Length": String(d.file.size),
                "Content-Disposition":
                  "attachment; filename=artifact.bin; filename*=UTF-8''" +
                  encodeURIComponent(d.file.name),
                "Content-Security-Policy": "sandbox; default-src 'none'",
                "Accept-Ranges": "none",
              },
            },
          );
        }
        if (request.method === "GET")
          return json({
            ...(manage
              ? await reviews.admin(p)
              : feedbackRoute
                ? await reviews.status(p, id!)
                : id
                  ? await reviews.read(p, id)
                  : { queue: await reviews.queue(p) }),
            csrfToken: csrfToken(p.sessionId, config),
            userId: p.userId,
          });
        if (request.method === "POST") {
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            p.sessionId,
            config,
          );
          if (manage) await reviews.admin(p);
          else if (feedbackRoute) await reviews.status(p, id!);
          else if (id) await reviews.read(p, id);
          if (
            !request.headers.get("content-type")?.startsWith("application/json")
          )
            throw new DataError("INVALID_REVIEW");
          let body: unknown;
          try {
            body = JSON.parse(
              new TextDecoder("utf-8", { fatal: true }).decode(
                await boundedBytes(request.body, 512000),
              ),
            );
          } catch {
            throw new DataError("INVALID_REVIEW");
          }
          if (feedbackRoute && id) {
            const confirm = (body as { confirm?: unknown } | null)?.confirm;
            if (confirm === "CONFIRM_FIRST_RETEST")
              return json(await reviews.confirmFirstRetest(p, id, body));
            if (confirm === "UPDATE_FIRST_RETEST")
              return json(await reviews.scheduleRetest(p, id, body));
            if (confirm === "RECORD_PRACTICE_EVIDENCE")
              return json(await reviews.recordPracticeEvidence(p, id, body));
            return json(await reviews.request(p, id, body));
          }
          return json(
            manage
              ? await reviews.configure(p, body)
              : id
                ? await reviews.decide(p, id, body)
                : (() => {
                    throw new DataError("INVALID_REVIEW");
                  })(),
          );
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }
      const goalRoute =
        /^\/api\/personal\/goals(?:\/([a-zA-Z0-9._-]{1,128}))?$/.exec(path);
      if (goalRoute) {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const url = new URL(request.url),
          goalId = goalRoute[1];
        if (request.method === "GET") {
          if ([...url.searchParams.keys()].some((k) => k !== "before"))
            throw new DataError("INVALID_GOAL");
          const cursor = url.searchParams.get("before");
          if (goalId && cursor !== null && !/^[1-9][0-9]{0,15}$/.test(cursor))
            throw new DataError("INVALID_GOAL");
          return json(
            goalId
              ? await goals.detail(
                  p,
                  goalId,
                  cursor === null ? null : Number(cursor),
                )
              : await goals.index(p, cursor),
          );
        }
        if (!goalId && request.method === "POST") {
          if (url.search) throw new DataError("INVALID_GOAL");
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            p.sessionId,
            config,
          );
          if (
            !request.headers.get("content-type")?.startsWith("application/json")
          )
            throw new DataError("INVALID_GOAL");
          const reader = request.body?.getReader();
          if (!reader) throw new DataError("INVALID_GOAL");
          const chunks: Uint8Array[] = [];
          let size = 0;
          for (;;) {
            const x = await reader.read();
            if (x.done) break;
            size += x.value.length;
            if (size > 65536) {
              await reader.cancel();
              throw new DataError("INVALID_GOAL");
            }
            chunks.push(x.value);
          }
          let input: unknown;
          try {
            input = JSON.parse(
              new TextDecoder("utf-8", { fatal: true }).decode(
                Buffer.concat(chunks),
              ),
            );
          } catch {
            throw new DataError("INVALID_GOAL");
          }
          return json(await goals.command(p, input));
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }

      const attemptRoute =
        /^\/api\/personal\/attempts(?:\/([a-f0-9-]{36})(?:\/files\/([a-f0-9-]{36}))?)?$/.exec(
          path,
        );
      if (attemptRoute || path === "/api/personal/attempt-context") {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const url = new URL(request.url),
          id = attemptRoute?.[1] ?? null,
          fid = attemptRoute?.[2];
        if (path === "/api/personal/attempt-context") {
          const keys = ["subjectId", "enrollmentId", "taskId", "goalId"];
          if (
            request.method !== "GET" ||
            [...url.searchParams.keys()].some((k) => !keys.includes(k)) ||
            keys.some(
              (k) =>
                url.searchParams.getAll(k).length !== 1 ||
                !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(
                  url.searchParams.get(k) ?? "",
                ),
            )
          )
            throw new DataError("INVALID_ATTEMPT");
          return json(
            await attempts.context(p, {
              subjectId: url.searchParams.get("subjectId")!,
              enrollmentId: url.searchParams.get("enrollmentId")!,
              taskId: url.searchParams.get("taskId")!,
              goalId: url.searchParams.get("goalId")!,
            }),
          );
        }
        if (id && !fid && request.method === "GET" && url.search === "?evidence=1")
          return json(await evidence.view(p,id));
        if (
          (id && url.search) ||
          (!id && [...url.searchParams.keys()].some((k) => k !== "before")) ||
          url.searchParams.getAll("before").length > 1
        )
          throw new DataError("INVALID_ATTEMPT");
        if (fid && id) {
          if (request.method === "PUT") {
            checkWrite(
              request,
              request.headers.get("x-csrf-token") ?? "",
              p.sessionId,
              config,
            );
            if (
              request.headers.get("content-type") !== "application/octet-stream"
            )
              throw new DataError("INVALID_ATTEMPT");
            return json(await attempts.upload(p, id, fid, request.body));
          }
          if (request.method === "GET" || request.method === "HEAD") {
            if (request.headers.has("range"))
              return new Response(null, { status: 416, headers });
            const d = await attempts.download(p, id, fid);
            return new Response(
              request.method === "HEAD" ? null : new Uint8Array(d.bytes),
              {
                headers: {
                  ...headers,
                  "Content-Type": "application/octet-stream",
                  "Content-Length": String(d.file.size),
                  "Content-Disposition":
                    "attachment; filename=artifact.bin; filename*=UTF-8''" +
                    encodeURIComponent(d.file.name),
                  "Content-Security-Policy": "sandbox; default-src 'none'",
                  "Accept-Ranges": "none",
                },
              },
            );
          }
          return json({ code: "METHOD_NOT_ALLOWED" }, 405);
        }
        if (request.method === "GET")
          return json(
            id
              ? {
                  ...(await attempts.read(p, id)),
                  csrfToken: csrfToken(p.sessionId, config),
                  userId: p.userId,
                }
              : {
                  ...(await attempts.index(p, url.searchParams.get("before"))),
                  retestTodos: await reviews.retestInbox(p),
                  goals: (await goals.index(p)).goals,
                  csrfToken: csrfToken(p.sessionId, config),
                  userId: p.userId,
                },
          );
        if (request.method === "POST") {
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            p.sessionId,
            config,
          );
          if (
            url.search ||
            !request.headers.get("content-type")?.startsWith("application/json")
          )
            throw new DataError("INVALID_ATTEMPT");
          const bytes = await boundedBytes(request.body, 512000);
          let body: unknown;
          try {
            body = JSON.parse(
              new TextDecoder("utf-8", { fatal: true }).decode(bytes),
            );
          } catch {
            throw new DataError("INVALID_ATTEMPT");
          }
          if (id && (body as {action?:string})?.action === "confirm_artifact")
            return json(await evidence.confirm(p,id,body));
          return json(await attempts.command(p, id, body));
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }
      const continuationRoute =
        /^\/api\/(learner|manage)\/courses\/([a-zA-Z0-9._-]{1,128})\/continuation(?:\/requests\/([a-f0-9-]{36}))?$/.exec(
          path,
        );
      if (continuationRoute) {
        const [, surface, subject, requestId] = continuationRoute,
          url = new URL(request.url),
          manage = surface === "manage";
        if (
          [...url.searchParams.keys()].some((k) => k !== "enrollmentId") ||
          url.searchParams.getAll("enrollmentId").length > 1 ||
          (manage && url.search)
        )
          throw new DataError("INVALID_CONTINUATION");
        const enrollment = url.searchParams.get("enrollmentId") ?? "";
        if (!manage && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(enrollment))
          throw new DataError("INVALID_CONTINUATION");
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        if (requestId) {
          if (manage) throw new DataError("INVALID_CONTINUATION");
          return request.method === "GET"
            ? json(
                await continuation.request(p, subject, enrollment, requestId),
              )
            : json({ code: "METHOD_NOT_ALLOWED" }, 405);
        }
        if (request.method === "GET")
          return json({
            ...(manage
              ? await continuation.admin(p, subject)
              : await continuation.read(p, subject, enrollment)),
            csrfToken: csrfToken(p.sessionId, config),
          });
        if (request.method === "POST") {
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            p.sessionId,
            config,
          );
          if (
            !request.headers.get("content-type")?.startsWith("application/json")
          )
            throw new DataError("INVALID_CONTINUATION");
          const reader = request.body?.getReader();
          if (!reader) throw new DataError("INVALID_CONTINUATION");
          const chunks: Uint8Array[] = [];
          let size = 0;
          for (;;) {
            const x = await reader.read();
            if (x.done) break;
            size += x.value.length;
            if (size > 65536) {
              await reader.cancel();
              throw new DataError("INVALID_CONTINUATION");
            }
            chunks.push(x.value);
          }
          let body: unknown;
          try {
            body = JSON.parse(
              new TextDecoder("utf-8", { fatal: true }).decode(
                Buffer.concat(chunks),
              ),
            );
          } catch {
            throw new DataError("INVALID_CONTINUATION");
          }
          return json(
            manage
              ? await continuation.policy(p, subject, body)
              : await continuation.save(p, subject, enrollment, body),
          );
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }
      if (path === "/api/learner/remediation") {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const query = new URL(request.url).searchParams;
        const keys = [...query.keys()];
        if (keys.length > 1 || keys.some((key) => key !== "source"))
          throw new DataError("INVALID_REVIEW");
        if (request.method === "GET") return json({
          remediation: await assessmentRemediation(await database(), p, query.get("source")),
          csrfToken: csrfToken(p.sessionId, config),
        });
        if (request.method === "POST" && !query.has("source")) {
          checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
          if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
            throw new DataError("INVALID_REVIEW");
          let body: unknown;
          try {
            body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBytes(request.body, 4096)));
          } catch { throw new DataError("INVALID_REVIEW"); }
          return json(await assessmentRemediation(await database(), p, null, body));
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }
      if (path === "/api/learner/assessments") {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const query = new URL(request.url).searchParams;
        const keys = [...query.keys()];
        if (new Set(keys).size !== keys.length || keys.some((key) => !["attempt", "review"].includes(key)) ||
            query.has("review") && query.get("review") !== "1") throw new DataError("INVALID_REVIEW");
        const id = query.get("attempt");
        if (request.method === "GET") return json({
          report: await mockReport(await database(), p, id, query.has("review")),
          csrfToken: csrfToken(p.sessionId, config),
        });
        if (request.method === "POST" && id && !query.has("review")) {
          checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
          if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
            throw new DataError("INVALID_REVIEW");
          let body: unknown;
          try {
            body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBytes(request.body, 4096)));
          } catch { throw new DataError("INVALID_REVIEW"); }
          return json(await mockReport(await database(), p, id, true, body));
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }
      const prerequisiteRoute =
        /^\/api\/(manage|learner)\/courses\/([a-zA-Z0-9._-]{1,128})\/prerequisites(?:\/tasks\/([a-zA-Z0-9._-]{1,128}))?$/.exec(
          path,
        );
      if (prerequisiteRoute) {
        const [, surface, subject, task] = prerequisiteRoute,
          p = await adapter.session(request),
          url = new URL(request.url);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        if (!task && url.searchParams.has("certificationFeedback")) {
          const query = url.searchParams;
          const filter = surface === "manage" ? "case" : "source";
          const keys = [...query.keys()];
          if (query.get("certificationFeedback") !== "1" || new Set(keys).size !== keys.length ||
              keys.some((key) => key !== filter && key !== "certificationFeedback")) throw new DataError("INVALID_REVIEW");
          if (request.method === "GET") return json({
            feedback: await certificationOperations(await database(), p, surface === "manage" ? "manage" : "learner", subject, query.get(filter)),
            csrfToken: csrfToken(p.sessionId, config),
          });
          if (request.method === "POST" && !query.has(filter)) {
            checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
            if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
              throw new DataError("INVALID_REVIEW");
            let body: unknown;
            try {
              body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBytes(request.body, 8192)));
            } catch { throw new DataError("INVALID_REVIEW"); }
            return json(await certificationOperations(await database(), p, surface === "manage" ? "manage" : "learner", subject, null, body));
          }
          return json({ code: "METHOD_NOT_ALLOWED" }, 405);
        }
        if (surface === "learner" && !task && url.searchParams.get("practice") === "1") {
          const keys = [...url.searchParams.keys()];
          if (new Set(keys).size !== keys.length || keys.some((key) => !["practice", "context", "session", "report", "review", "point", "mock", "paper"].includes(key)))
            throw new DataError("INVALID_REVIEW");
          let context: unknown;
          try { context = JSON.parse(url.searchParams.get("context") ?? "null"); }
          catch { throw new DataError("ACCESS_DENIED"); }
          const mock = url.searchParams.get("mock") === "1";
          if (url.searchParams.has("mock") && !mock || !mock && url.searchParams.has("paper") ||
              mock && keys.some((key) => !["practice", "context", "mock", "paper", "session"].includes(key)))
            throw new DataError("INVALID_REVIEW");
          if (mock && request.method === "GET") return json({
            snapshot: await readMockSnapshot(await database(), p, subject, context,
              url.searchParams.get("paper"), url.searchParams.get("session")),
            csrfToken: csrfToken(p.sessionId, config),
          });
          const review = url.searchParams.get("review") === "1";
          if (review && (url.searchParams.has("session") || url.searchParams.has("report")))
            throw new DataError("INVALID_REVIEW");
          if (!review && (url.searchParams.has("review") || url.searchParams.has("point")))
            throw new DataError("INVALID_REVIEW");
          if (review && request.method === "GET")
            return json(await practiceReview(await database(), p, subject, context, { target: url.searchParams.get("point") }));
          if (url.searchParams.has("report")) {
            if (request.method !== "GET" || url.searchParams.get("report") !== "1")
              throw new DataError("INVALID_REVIEW");
            return json(await readPracticeReport(await database(), p, subject, context, url.searchParams.get("session")));
          }
          if (request.method === "GET") return json({
            practice: await practiceSessions(p, subject, context, url.searchParams.get("session")),
            csrfToken: csrfToken(p.sessionId, config),
          });
          if (request.method === "POST" && !url.searchParams.has("session")) {
            checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
            if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
              throw new DataError("INVALID_REVIEW");
            let body: unknown;
            try {
              body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBytes(request.body, 4096)));
            } catch { throw new DataError("INVALID_REVIEW"); }
            if (mock) {
              if (url.searchParams.has("paper")) throw new DataError("INVALID_REVIEW");
              if (body && typeof body === "object" && "action" in body)
                return json(await writeMockDelivery(await database(), p, subject, context, body));
              const start = body as { id?: unknown; paper?: unknown; expected?: unknown } | null;
              if (typeof start?.id !== "string" || typeof start.paper !== "string" ||
                  typeof start.expected !== "number")
                throw new DataError("INVALID_REVIEW");
              return json(await readMockSnapshot(await database(), p, subject, context,
                start.paper, start.id, start.expected));
            }
            return json(review
              ? await practiceReview(await database(), p, subject, context, body)
              : await practiceSessions(p, subject, context, null, body));
          }
          return json({ code: "METHOD_NOT_ALLOWED" }, 405);
        }
        if (!task && url.searchParams.get("questionBank") === "1") {
          const allowed = surface === "manage" ? ["questionBank", "id", "blueprint", "revision", "impact"] : ["questionBank", "context"];
          const keys = [...url.searchParams.keys()];
          if (new Set(keys).size !== keys.length || keys.some((key) => !allowed.includes(key)))
            throw new DataError("INVALID_REVIEW");
          if (surface === "manage") {
            const blueprint = url.searchParams.get("blueprint") === "1";
            const rawRevision = url.searchParams.get("revision");
            const revision = rawRevision === null ? null : Number(rawRevision);
            if ((blueprint && url.searchParams.has("id")) ||
                (!blueprint && (rawRevision !== null || url.searchParams.has("blueprint"))) ||
                (revision !== null && (!/^[1-9]\d*$/.test(rawRevision!) || !Number.isSafeInteger(revision))))
              throw new DataError("INVALID_REVIEW");
            if (url.searchParams.has("impact")) {
              if (!blueprint || revision === null || request.method !== "GET") throw new DataError("INVALID_REVIEW");
              return json({ impact: await questionBank.readImpact(p, subject, url.searchParams.get("impact")!, revision) });
            }
            if (blueprint && request.method === "GET") return json({
              blueprint: await questionBank.readBlueprint(p, subject, revision),
              csrfToken: csrfToken(p.sessionId, config),
            });
            if (request.method === "GET") return json({
              bank: await questionBank.read(p, subject, url.searchParams.get("id")),
              csrfToken: csrfToken(p.sessionId, config),
            });
            if (request.method === "POST" && !url.searchParams.has("id") && revision === null) {
              checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
              if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
                throw new DataError("INVALID_REVIEW");
              let body: unknown;
              try {
                body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(
                  await boundedBytes(request.body, 512000),
                ));
              } catch {
                throw new DataError("INVALID_REVIEW");
              }
              return json(blueprint
                ? await questionBank.writeBlueprint(p, subject, body)
                : await questionBank.write(p, subject, body));
            }
          } else if (request.method === "GET") {
            let context: unknown;
            try {
              context = selfStudyContext.parse(JSON.parse(url.searchParams.get("context") ?? "null"));
            } catch {
              throw new DataError("ACCESS_DENIED");
            }
            return json(await questionBank.practice(p, subject, context));
          }
          return json({ code: "METHOD_NOT_ALLOWED" }, 405);
        }
        if (surface === "manage" && !task) {
          if (request.method === "GET" && url.search === "?certification=1") {
            const { readCertification } = await import("./certification.server");
            return json(await readCertification(await database(), p, subject));
          }
          if (url.search) throw new DataError("INVALID_PREREQUISITE");
          if (request.method === "GET")
            return json(await prerequisiteManagement(request, subject));
          if (request.method === "POST") {
            checkWrite(
              request,
              request.headers.get("x-csrf-token") ?? "",
              p.sessionId,
              config,
            );
            if (
              !request.headers
                .get("content-type")
                ?.startsWith("application/json")
            )
              throw new DataError("INVALID_PREREQUISITE");
            const reader = request.body?.getReader();
            if (!reader) throw new DataError("INVALID_PREREQUISITE");
            const chunks: Uint8Array[] = [];
            let size = 0;
            for (;;) {
              const x = await reader.read();
              if (x.done) break;
              size += x.value.length;
              if (size > 65536) {
                await reader.cancel();
                throw new DataError("INVALID_PREREQUISITE");
              }
              chunks.push(x.value);
            }
            let body: unknown;
            try {
              body = JSON.parse(
                new TextDecoder("utf-8", { fatal: true }).decode(
                  Buffer.concat(chunks),
                ),
              );
            } catch {
              throw new DataError("INVALID_PREREQUISITE");
            }
            return json(await prerequisites.save(p, subject, body));
          }
        }
        if (surface === "learner" && request.method === "GET") {
          if (
            [...url.searchParams.keys()].some(
              (k) => !["context", ...(task ? ["v"] : [])].includes(k),
            )
          )
            throw new DataError("INVALID_PREREQUISITE");
          let context: unknown;
          try {
            context = selfStudyContext.parse(
              JSON.parse(url.searchParams.get("context") ?? "null"),
            );
          } catch {
            throw new DataError("ACCESS_DENIED");
          }
          return json(
            task
              ? await prerequisites.task(
                  p,
                  subject,
                  task,
                  context,
                  url.searchParams.get("v") ?? "",
                )
              : await prerequisites.view(p, subject, context),
          );
        }
        return json({ code: "METHOD_NOT_ALLOWED" }, 405);
      }

      if (
        [
          "/api/self/courses",
          "/api/self/claim",
          "/api/manage/enrollments",
        ].includes(path)
      ) {
        const url = new URL(request.url);
        if (url.search) throw new DataError("INVALID_SELF");
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        const manage = path === "/api/manage/enrollments";
        if (request.method === "GET" && path !== "/api/self/claim")
          return json(await selfCourses(request, manage));
        if (
          request.method === "POST" &&
          (manage || path === "/api/self/claim")
        ) {
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            principal.sessionId,
            config,
          );
          if (
            !request.headers.get("content-type")?.startsWith("application/json")
          )
            throw new DataError("INVALID_SELF");
          const reader = request.body?.getReader();
          if (!reader) throw new DataError("INVALID_SELF");
          let size = 0;
          const chunks: Uint8Array[] = [];
          for (;;) {
            const x = await reader.read();
            if (x.done) break;
            size += x.value.length;
            if (size > 16384) {
              await reader.cancel();
              throw new DataError("INVALID_SELF");
            }
            chunks.push(x.value);
          }
          let value: unknown;
          try {
            value = JSON.parse(
              new TextDecoder("utf-8", { fatal: true }).decode(
                Buffer.concat(chunks),
              ),
            );
          } catch {
            throw new DataError("INVALID_SELF");
          }
          return json(
            manage
              ? await commandSelf(await database(), principal, value)
              : await claimSelf(await database(), principal, value),
          );
        }
        return json({ error: "NOT_FOUND" }, 404);
      }
      const studyPath = path.match(
        /^\/api\/(manage|learner)\/courses\/([a-zA-Z0-9._-]+)\/study(?:\/([a-zA-Z0-9._-]+)(?:\/(task|parts\/[a-zA-Z0-9_-]+))?)?$/,
      );
      if (studyPath) {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const url = new URL(request.url),
          manage = studyPath[1] === "manage",
          subject = studyPath[2],
          lesson = studyPath[3],
          action = studyPath[4];
        if (manage && !lesson) {
          const mediaId = url.searchParams.get("media"), part = url.searchParams.get("part");
          if (mediaId && part && [...url.searchParams.keys()].sort().join(",") === "media,part") {
            if (request.method === "GET")
              return await study.videos.preview(p, () => adapter.session(request), subject, mediaId, part, request);
            if (request.method === "POST") {
              checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
              return json(await study.videos.upload(p, subject, mediaId, part, request));
            }
          }
          if (url.search) throw new DataError("INVALID_STUDY");
          if (request.method === "GET")
            return json(await studyManagement(request, subject));
          if (request.method === "POST") {
            checkWrite(
              request,
              request.headers.get("x-csrf-token") ?? "",
              p.sessionId,
              config,
            );
            if (
              !request.headers
                .get("content-type")
                ?.startsWith("application/json")
            )
              throw new DataError("INVALID_STUDY");
            const reader = request.body?.getReader();
            if (!reader) throw new DataError("INVALID_STUDY");
            const chunks: Uint8Array[] = [];
            let size = 0;
            for (;;) {
              const x = await reader.read();
              if (x.done) break;
              size += x.value.length;
              if (size > 65536) {
                await reader.cancel();
                throw new DataError("INVALID_STUDY");
              }
              chunks.push(x.value);
            }
            let value: unknown;
            try {
              value = JSON.parse(
                new TextDecoder("utf-8", { fatal: true }).decode(
                  Buffer.concat(chunks),
                ),
              );
            } catch {
              throw new DataError("INVALID_STUDY");
            }
            return json(value && typeof value === "object" && "action" in value
              ? await study.videos.command(p, subject, value)
              : await study.save(p, subject, value));
          }
        }
        if (!manage && lesson && ["GET", "HEAD"].includes(request.method)) {
          if (
            [...url.searchParams.keys()].some(
              (k) => !["context", "v"].includes(k),
            )
          )
            throw new DataError("INVALID_STUDY");
          let context: unknown;
          try {
            context = selfStudyContext.parse(
              JSON.parse(url.searchParams.get("context") ?? "null"),
            );
          } catch {
            throw new DataError("ACCESS_DENIED");
          }
          const fingerprint = url.searchParams.get("v") ?? "";
          if (action?.startsWith("parts/"))
            return await study.respond(
              request,
              p,
              () => adapter.session(request),
              subject,
              lesson,
              context,
              fingerprint,
              action.slice(6),
            );
          if (action === "task" && request.method === "GET")
            return json(
              await study.task(p, subject, lesson, context, fingerprint),
            );
          if (!action && request.method === "GET") {
            const { studyView } = await import("./study.server");
            return json(
              await (
                await database()
              ).withIdentity(p, "learner", (c) =>
                studyView(c, subject, lesson, context),
              ),
            );
          }
        }
        return json({ error: "NOT_FOUND" }, 404);
      }
      if (path === "/api/health" && request.method === "GET")
        return json({ service: "learn", mode: config.mode });
      if (path === "/api/auth/session" && request.method === "GET") {
        const p = await adapter.session(request);
        return json(
          p
            ? {
                authenticated: true,
                user: { userId: p.userId, displayName: p.displayName },
                csrfToken: csrfToken(p.sessionId, config),
              }
            : { authenticated: false, user: null },
        );
      }
      if (path === "/api/workspace" && request.method === "GET")
        return json(await workspace(request));
      if (
        [
          "/api/account",
          "/api/account/export",
          "/api/manage/operations",
        ].includes(path)
      ) {
        const query = new URL(request.url).searchParams;
        const attemptId = query.get("attemptId");
        if (path === "/api/account/export" && request.method === "GET" &&
            attemptId && [...query.keys()].join(",") === "attemptId") {
          const p = await adapter.session(request);
          if (!p) throw new AuthError("AUTH_REQUIRED",401);
          const body = await ownerEvidenceExport(await database(),p,attemptId,attempts,evidence);
          const current = await adapter.session(request);
          if (!current || current.userId !== p.userId || current.sessionId !== p.sessionId)
            throw new AuthError("AUTH_REQUIRED",401);
          return new Response(body as ReadableStream<Uint8Array>,{headers:{
            ...headers,"Content-Type":"application/zip",
            "Content-Disposition":"attachment; filename=personal-evidence.zip",
            "Content-Security-Policy":"sandbox; default-src 'none'",
          }});
        }
        if (new URL(request.url).search)
          throw new DataError("INVALID_OPERATIONS");
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const db = await database();
        if (request.method === "GET") {
          if (path === "/api/manage/operations")
            return json(await operations(request));
          if (path === "/api/account") return json(await account(request));
          return Response.json(
            { requestId, data: await accountData(db, p, true) },
            {
              headers: {
                ...headers,
                "Content-Disposition":
                  "attachment; filename=personal-data.json",
              },
            },
          );
        }
        if (request.method === "POST" && path !== "/api/account/export") {
          checkWrite(
            request,
            request.headers.get("X-CSRF-Token") ?? "",
            p.sessionId,
            config,
          );
          const raw = await request.text();
          if (raw.length > 4096) throw new DataError("INVALID_OPERATIONS");
          return json(
            await operationsCommand(
              db,
              p,
              path === "/api/account" ? "account" : "operator",
              JSON.parse(raw),
            ),
          );
        }
        throw new DataError("INVALID_OPERATIONS");
      }
      const personalPath = path.match(
        /^\/api\/account\/assets\/([a-zA-Z0-9._-]+)$/,
      );
      if (personalPath && ["GET", "HEAD"].includes(request.method)) {
        if (new URL(request.url).search)
          throw new DataError("INVALID_OPERATIONS");
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const r = await (
          await database()
        ).withIdentity(
          p,
          "account",
          async (c) =>
            (
              await c.query<{
                data: import("./downloads.server").DeliveryResource;
              }>("SELECT public.learn_personal_resource($1) data", [
                personalPath[1],
              ])
            ).rows[0].data,
        );
        return downloads.respond(request, r);
      }
      const presentationPath = path.match(
        /^\/api\/(presenter|projection)\/classes\/([a-zA-Z0-9._-]+)\/sessions\/([a-zA-Z0-9._-]+)$/,
      );
      if (presentationPath && request.method === "GET") {
        if (new URL(request.url).search)
          throw new DataError("INVALID_PRESENTATION");
        return json(
          await presentationView(
            request,
            presentationPath[1] as "presenter" | "projection",
            presentationPath[2],
            presentationPath[3],
          ),
        );
      }
      const filePath = path.match(
        /^\/api\/(learner|teacher)\/assets\/([a-zA-Z0-9._-]+)\/download$/,
      );
      const packagePath = path.match(
        /^\/api\/(learner|teacher)\/packages(?:\/([a-zA-Z0-9._-]+)(?:\/(download))?)?$/,
      );
      if (filePath || packagePath) {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        const surface = (filePath?.[1] ?? packagePath![1]) as
          | "learner"
          | "teacher";
        if (filePath && ["GET", "HEAD"].includes(request.method)) {
          const u = new URL(request.url);
          if (
            [...u.searchParams.keys()].some(
              (k) => !["bindingId", "context"].includes(k),
            ) ||
            u.searchParams.getAll("bindingId").length !== 1 ||
            u.searchParams.getAll("context").length > 1
          )
            throw new DataError("INVALID_DOWNLOAD");
          const resource = await downloads.resource(
            principal,
            surface,
            filePath[2],
            u.searchParams.get("bindingId")!,
            JSON.parse(u.searchParams.get("context") ?? "{}"),
          );
          return await downloads.respond(request, resource);
        }
        if (packagePath) {
          if (new URL(request.url).search)
            throw new DataError("INVALID_PACKAGE");
          const job = packagePath[2];
          if (job && packagePath[3] && ["GET", "HEAD"].includes(request.method))
            return await downloads.respond(
              request,
              await downloads.packageResource(principal, surface, job),
            );
          if (job && !packagePath[3] && request.method === "GET") {
            const status = await downloads.status(principal, surface, job);
            if (status.state === "queued") wakeFixtureWorker();
            return json(status);
          }
          if (
            (!job && request.method === "POST") ||
            (job && !packagePath[3] && request.method === "DELETE")
          ) {
            checkWrite(
              request,
              request.headers.get("X-CSRF-Token") ?? "",
              principal.sessionId,
              config,
            );
            if (job)
              return json(await downloads.cancel(principal, surface, job));
            const raw = await request.text();
            if (raw.length > 10000) throw new DataError("INVALID_PACKAGE");
            const result = await downloads.enqueue(
              principal,
              surface,
              JSON.parse(raw),
            );
            wakeFixtureWorker();
            return json(result, 202);
          }
        }
        return json({ error: "METHOD_NOT_ALLOWED" }, 405);
      }
      const reviewPage = path.match(
        /^\/api\/manage\/courses\/([a-zA-Z0-9._-]+)\/file-reviews\/([a-zA-Z0-9._-]+)\/pages\/([0-9]+)$/,
      );
      if (reviewPage && request.method === "GET") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        const bytes = await fileReviews.page(
          principal,
          reviewPage[1],
          reviewPage[2],
          Number(reviewPage[3]),
        );
        return new Response(new Uint8Array(bytes), {
          headers: {
            ...headers,
            "Content-Type": "image/png",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Content-Disposition": "inline; filename=review-page.png",
          },
        });
      }
      const reviewPath = path.match(
        /^\/api\/manage\/courses\/([a-zA-Z0-9._-]+)\/file-reviews$/,
      );
      if (reviewPath && request.method === "GET")
        return json(await fileReviewManagement(request, reviewPath[1]));
      if (reviewPath && request.method === "POST") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        checkWrite(
          request,
          request.headers.get("X-CSRF-Token") ?? "",
          principal.sessionId,
          config,
        );
        const raw = await request.text();
        if (raw.length > 10000) throw new DataError("INVALID_FILE_REVIEW");
        return json(
          await fileReviews.action(principal, reviewPath[1], JSON.parse(raw)),
        );
      }
      const classroomPath = path.match(
        /^\/api\/teacher\/classes\/([a-zA-Z0-9._-]+)\/classroom$/,
      );
      if (classroomPath && request.method === "GET")
        return json(await classroom(request, classroomPath[1]));
      if (classroomPath && request.method === "POST") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        checkWrite(
          request,
          request.headers.get("X-CSRF-Token") ?? "",
          principal.sessionId,
          config,
        );
        const raw = await request.text();
        if (raw.length > 10000) throw new DataError("INVALID_CLASSROOM");
        return json(
          await classroomCommand(
            await database(),
            principal,
            classroomPath[1],
            JSON.parse(raw),
          ),
        );
      }
      const materialPath = path.match(
        /^\/api\/learner\/classes\/([a-zA-Z0-9._-]+)\/sessions\/([a-zA-Z0-9._-]+)$/,
      );
      if (materialPath && request.method === "GET")
        return json(
          await materials(request, {
            classId: materialPath[1],
            sessionId: materialPath[2],
            enrollmentId: new URL(request.url).searchParams.get("enrollmentId"),
          }),
        );
      if (path === "/api/manage/classes" && request.method === "GET")
        return json(await people(request));
      if (path === "/api/manage/classes" && request.method === "POST") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        checkWrite(
          request,
          request.headers.get("X-CSRF-Token") ?? "",
          principal.sessionId,
          config,
        );
        const db = await database();
        await peopleIndex(db, principal);
        const raw = await request.text();
        if (raw.length > 10000) throw new DataError("INVALID_PEOPLE");
        return json(await peopleCommand(db, principal, JSON.parse(raw)));
      }
      const invitePath = path.match(/^\/api\/invitations\/([a-f0-9]{64})$/);
      if (invitePath && ["GET", "POST"].includes(request.method)) {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        if (request.method === "POST")
          checkWrite(
            request,
            request.headers.get("X-CSRF-Token") ?? "",
            principal.sessionId,
            config,
          );
        return json({
          ...(await invitation(
            await database(),
            principal,
            invitePath[1],
            request.method === "POST",
          )),
          csrfToken: csrfToken(principal.sessionId, config),
        });
      }
      if (path === "/api/learner/classes" && request.method === "GET")
        return json(await classes(request, "learner"));
      if (path === "/api/teacher/classes" && request.method === "GET")
        return json(await classes(request, "teacher"));
      if (path === "/api/manage/courses" && request.method === "GET")
        return json(await courseManagement(request));
      if (path === "/api/manage/courses" && request.method === "POST") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        checkWrite(
          request,
          request.headers.get("X-CSRF-Token") ?? "",
          principal.sessionId,
          config,
        );
        // Refuse readers without edit/create scope before parsing their input.
        const db = await database();
        await managementIndex(db, principal);
        const raw = await request.text();
        if (raw.length > 2_000_000)
          return json({ error: "IMPORT_TOO_LARGE" }, 413);
        const input = JSON.parse(raw);
        if (
          !input ||
          typeof input !== "object" ||
          Object.keys(input).some(
            (k) => !["course", "expectedDigest"].includes(k),
          ) ||
          !(
            input.expectedDigest === null ||
            (typeof input.expectedDigest === "string" &&
              /^[a-f0-9]{64}$/.test(input.expectedDigest))
          )
        )
          throw new DataError("INVALID_COURSE");
        return json(
          await importCourse(db, principal, input.course, input.expectedDigest),
        );
      }
      const arrangementPath = path.match(
        /^\/api\/manage\/courses\/([a-zA-Z0-9._-]+)\/arrangement$/,
      );
      if (arrangementPath && request.method === "POST") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        checkWrite(
          request,
          request.headers.get("X-CSRF-Token") ?? "",
          principal.sessionId,
          config,
        );
        const raw = await request.text();
        if (raw.length > 100000) throw new DataError("INVALID_ARRANGEMENT");
        return json(
          await editArrangement(
            await database(),
            principal,
            arrangementPath[1],
            JSON.parse(raw),
          ),
        );
      }
      const publicationPath = path.match(
        /^\/api\/manage\/courses\/([a-zA-Z0-9._-]+)\/publication$/,
      );
      if (publicationPath && ["GET", "POST"].includes(request.method)) {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        const db = await database(),
          subjectId = publicationPath[1];
        if (request.method === "POST") {
          checkWrite(
            request,
            request.headers.get("X-CSRF-Token") ?? "",
            principal.sessionId,
            config,
          );
          const raw = await request.text();
          if (raw.length > 100000) throw new DataError("INVALID_PUBLICATION");
          return json(
            await publicationAction(db, principal, subjectId, JSON.parse(raw)),
          );
        }
        const params = new URL(request.url).searchParams;
        if (params.has("candidateId")) {
          const view = params.get("view") ?? "management";
          if (!["management", "learner", "teacher"].includes(view))
            throw new DataError("INVALID_PUBLICATION");
          return json(
            await candidatePreview(
              db,
              principal,
              subjectId,
              params.get("candidateId")!,
              params.get("candidateDigest") ?? "",
              view as "management" | "learner" | "teacher",
            ),
          );
        }
        return json(await publicationContext(db, principal, subjectId));
      }
      const coursePath = path.match(
        /^\/api\/(manage|learner|teacher)\/courses\/([a-zA-Z0-9._-]+)$/,
      );
      if (coursePath && request.method === "GET") {
        const principal = await adapter.session(request);
        if (!principal) throw new AuthError("AUTH_REQUIRED", 401);
        const db = await database();
        if (coursePath[1] === "manage")
          return json(await draftCourse(db, principal, coursePath[2]));
        const courseParams = new URL(request.url).searchParams;
        if (
          ["version", "candidateId", "digest", "asOf", "rollback"].some((key) =>
            courseParams.has(key),
          )
        )
          throw new DataError("CONTENT_HISTORY_UNAVAILABLE");
        const context = JSON.parse(
          new URL(request.url).searchParams.get("context") ?? "null",
        ) as LearningContext | undefined;
        const data = await currentCourse(
          db,
          principal,
          coursePath[1] as "learner" | "teacher",
          coursePath[2],
          context ?? undefined,
          request.headers.get("If-Match") ?? undefined,
        );
        const nodeId = courseParams.get("nodeId");
        if (nodeId && !data.nodes.some((n) => n.id === nodeId))
          throw new DataError("COURSE_NOT_FOUND");
        return json(data);
      }
      if (path === "/auth/login" && request.method === "GET") {
        const returnTo = safeReturnTo(
          new URL(request.url).searchParams.get("returnTo"),
          config,
        );
        return redirect(
          config.mode === "fixture"
            ? "/auth/fixture-login?returnTo=" + encodeURIComponent(returnTo)
            : adapter.loginUrl(returnTo),
        );
      }
      if (path === "/api/auth/logout" && request.method === "POST") {
        const p = await adapter.session(request);
        if (!p) throw new AuthError("AUTH_REQUIRED", 401);
        const data = await request.formData();
        checkWrite(
          request,
          String(data.get("csrfToken") ?? ""),
          p.sessionId,
          config,
        );
        const result = await adapter.logout(request);
        return redirect(result.redirectTo, result.cookies);
      }
      if (path === "/auth/fixture-login" && config.mode === "fixture") {
        if (request.method === "GET") {
          const nonce = randomBytes(24).toString("hex");
          const token = csrfToken(nonce, config);
          const returnTo = safeReturnTo(
            new URL(request.url).searchParams.get("returnTo"),
            config,
          );
          // Escape hidden attribute data; this endpoint exists only on the loopback fixture runtime.
          const escaped = returnTo
            .replaceAll("&", "&amp;")
            .replaceAll('"', "&quot;")
            .replaceAll("<", "&lt;");
          return new Response(
            `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>本地受控登录</title><main><h1>本地受控登录</h1><p>此入口只验证登录流程，使用本地合成账号。</p><form method="post"><input type="hidden" name="returnTo" value="${escaped}"><input type="hidden" name="csrfToken" value="${token}"><label>合成账号<select name="accountId"><option value="fixture-learner">本地学习账号</option><option value="fixture-other">另一合成账号</option><option value="fixture-reviewer">本地独立复核账号</option><option value="fixture-publisher">本地发布账号</option></select></label><button>使用本地学习账号登录</button></form><a href="/">返回</a></main></html>`,
            {
              headers: {
                ...headers,
                "content-type": "text/html; charset=utf-8",
                // Native same-origin form POST must retain its Origin for CSRF.
                "Referrer-Policy": "same-origin",
                "set-cookie": `learn_login_csrf=${nonce}; Path=/auth/fixture-login; HttpOnly; SameSite=Strict`,
              },
            },
          );
        }
        if (request.method === "POST") {
          const data = await request.formData();
          const nonce = cookie(request, "learn_login_csrf");
          if (!nonce) throw new AuthError("CSRF_REJECTED", 403);
          checkWrite(
            request,
            String(data.get("csrfToken") ?? ""),
            nonce,
            config,
          );
          const returnTo = safeReturnTo(
            String(data.get("returnTo") ?? "/workspace"),
            config,
          );
          const accountId = String(data.get("accountId") ?? "fixture-learner");
          if (
            ![
              "fixture-learner",
              "fixture-other",
              "fixture-reviewer",
              "fixture-publisher",
            ].includes(accountId)
          )
            throw new AuthError("INVALID_FIXTURE_ACCOUNT", 400);
          return redirect(returnTo, [
            `zr_xyz_session=${authority.login(accountId)}; Path=/; HttpOnly; SameSite=Lax`,
            "learn_login_csrf=; Path=/auth/fixture-login; HttpOnly; SameSite=Strict; Max-Age=0",
          ]);
        }
      }
      return Response.json(
        {
          requestId,
          error: { code: "NOT_FOUND", message: "入口不存在", retryable: false },
        },
        { status: 404, headers },
      );
    } catch (error) {
      const known = error instanceof AuthError;
      const dataError = error instanceof DataError;
      const status = known
        ? error.status
        : dataError
          ? error.code === "AUTH_REQUIRED"
            ? 401
            : error.code === "ACCESS_DENIED"
              ? 403
              : [
                    "DATA_CONFLICT",
                    "CONTENT_CHANGED",
                    "PUBLICATION_DEPENDENCY_BLOCKED",
                  ].includes(error.code)
                ? 409
                : [
                      "DOCUMENT_CONVERSION_BLOCKED",
                      "DOCUMENT_UNSUPPORTED",
                    ].includes(error.code)
                  ? 422
                  : error.code === "COURSE_NOT_FOUND"
                    ? 404
                    : [
                          "INVALID_GOAL",
                          "INVALID_ATTEMPT",
                          "INVALID_REVIEW",
                          "ATTEMPT_LIMIT",
                          "INVALID_CONTINUATION",
                          "INVALID_STUDY",
                          "INVALID_PREREQUISITE",
                          "INVALID_SELF",
                          "INVALID_OPERATIONS",
                          "INVALID_FILE_REVIEW",
                          "INVALID_PRESENTATION",
                          "INVALID_DOWNLOAD",
                          "INVALID_PACKAGE",
                          "INVALID_CLASSROOM",
                          "INVALID_PEOPLE",
                          "INVALID_COURSE",
                          "UNSAFE_MANUSCRIPT",
                          "INVALID_PUBLICATION",
                          "INVALID_ARRANGEMENT",
                          "CONTENT_HISTORY_UNAVAILABLE",
                        ].includes(error.code)
                      ? 400
                      : 503
          : 400;
      const safeCode =
        (known || dataError) && /^[A-Z_]{1,80}$/.test(error.code)
          ? error.code
          : "INVALID_REQUEST";
      let recorded = false;
      try {
        const p = await adapter.session(request);
        await (
          await database()
        ).transaction(async (c) => {
          await c.query("SELECT public.learn_record_failure($1,$2,$3,$4)", [
            requestId,
            p?.userId ?? null,
            safeCode,
            status,
          ]);
        });
        recorded = true;
      } catch {
        /* Preserve the request ID even when the durable store is down. */
      }
      return Response.json(
        {
          requestId,
          error: {
            code: safeCode,
            recorded,
            message:
              known && error.code === "AUTH_REQUIRED"
                ? "请先登录"
                : "请求未完成，请重新确认状态",
            retryable: status === 503,
          },
        },
        { status, headers },
      );
    }
  }
  return {
    api: withServerTiming(api),
    selfCourses,
    personalGoals,
    personalAttempts,
    mentorReviews,
    reviewManagement,
    completionManagement,
    studyManagement,
    prerequisiteManagement,
    account,
    operations,
    workspace,
    courseManagement,
    course,
    people,
    invitationPage,
    classes,
    classroom,
    materials,
    authority,
    fileReviewManagement,
    presentationView,
  };
}
// Explicit singleton for the local fixture authority, not a business store.
export const runtime = createRuntime();
