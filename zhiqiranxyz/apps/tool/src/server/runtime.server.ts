import { evidenceBridge, learnEvidencePath, toolEvidencePath } from "../../../../packages/tool-contracts/src/evidence-bridge.server";
import { evidenceId, type ArtifactRef } from "../../../../packages/tool-contracts/src/evidence";
import { createToolEvidence } from "./evidence.server";
import { prepareQa, uploadText } from "./document-qa.server";
import { createCourseQaResolver } from "./qa-course.server";
import { decodeCourseSource, documentQaTool } from "../../../../packages/tool-contracts/src/document-qa";
import { configuredDocumentQa, configuredQaCitations } from "./configured-persistence.server";
import { eventResponse } from "./sse.server";
import { ExecutionError } from "@zhiqiranxyz/ai-execution";
import {
  configuredPorts,
  configuredPersistence,
  configuredAssets,
  configuredHistory,
  configuredWorkshop,
  configuredGrants,
  configuredRuns,
  configuredManagement,
  configuredLifecycle,
} from "./configured-persistence.server";
import type { ToolPersistence } from "./persistence.server";
import { randomBytes } from "node:crypto";
import {
  definitions,
  validateRegistry,
  publicTool,
  resolveToolPath,
  resourceKind,
  ToolError,
  identifier,
  type ToolPorts,
  type ResourceKind,
} from "@zhiqiranxyz/tool-contracts";
import {
  createAuthAdapter,
  createFixtureAuthority,
  readConfig,
  csrfToken,
  checkWrite,
  AuthError,
  type AuthConfig,
  type Transport,
} from "./auth.server";
import { createAccess } from "./access.server";
import { createDelegations, type GrantStore } from "./delegation.server";
import { createFixturePorts } from "./fixture.server";
export const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
};
const exact = (v: unknown, keys: string[]) =>
  v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.includes(k));
async function body(request: Request, limit = 16384) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new ToolError("INVALID_REQUEST");
  const reader = request.body?.getReader();
  if (!reader) throw new ToolError("INVALID_REQUEST");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const x = await reader.read();
      if (x.done) break;
      size += x.value.length;
      if (size > limit) throw new ToolError("INVALID_REQUEST");
      chunks.push(x.value);
    }
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
  } catch {
    await reader.cancel();
    throw new ToolError("INVALID_REQUEST");
  }
}
export function failureCode(error: unknown) {
  return (error instanceof AuthError ||
    error instanceof ToolError ||
    error instanceof ExecutionError) &&
    /^[A-Z_]{1,80}$/.test(error.code)
    ? error.code
    : "SERVICE_UNAVAILABLE";
}
export function createRuntime(
  config: AuthConfig = readConfig(process.env),
  options: {
    ports?: ToolPorts;
    documentQa?: typeof configuredDocumentQa;
    qaCitations?: typeof configuredQaCitations;
    evidenceStore?: typeof configuredPersistence;
    evidenceTransport?: typeof fetch;
    resolveQaCourse?: ReturnType<typeof createCourseQaResolver>;
    assets?: Pick<
      ToolPersistence["assets"],
      "describe" | "create" | "version" | "read" | "root" | "list" | "reference"
    >;
    history?: Pick<ToolPersistence["history"], "list" | "detail">;
    workshop?: Pick<
      ToolPersistence["workshop"],
      "describe" | "create" | "read"
    >;
    runs?: ToolPersistence["runs"];
    management?: ToolPersistence["management"];
    lifecycle?: Pick<
      ToolPersistence["lifecycle"],
      "read" | "remove" | "restore"
    >;
    streamWait?: (signal: AbortSignal) => Promise<void>;
    store?: GrantStore;
    transport?: Transport;
    authority?: ReturnType<typeof createFixtureAuthority>;
    now?: () => number;
    delegationSecret?: string;
  } = {},
) {
  const bridge = evidenceBridge(config.mode,process.env,options.evidenceTransport);
  const evidence = async () => createToolEvidence(await options.evidenceStore!(),
    options.resolveQaCourse ?? createCourseQaResolver(config.mode,process.env));
  const fixture = config.mode === "fixture" ? createFixturePorts() : null;
  const authority =
    config.mode === "fixture"
      ? (options.authority ?? createFixtureAuthority(options.now))
      : undefined;
  const unavailable = async (): Promise<never> => {
    throw new ToolError("TOOL_PORTS_NOT_CONFIGURED", 503);
  };
  const ports = options.ports ??
    fixture?.ports ?? {
      registry: unavailable,
      identityActive: unavailable,
      entitled: unavailable,
      resources: unavailable,
      resource: unavailable,
    };
  const store = options.store ??
    fixture?.store ?? {
      put: unavailable,
      get: unavailable,
      revokeIssuer: unavailable,
    };
  const auth = createAuthAdapter(
    config,
    authority?.transport ?? options.transport ?? fetch,
    definitions,
    options.now,
  );
  const access = createAccess(ports),
    delegationSecret =
      options.delegationSecret ??
      (config.mode === "fixture"
        ? "fixture-only-delegation-secret-not-for-real"
        : (process.env.TOOL_DELEGATION_SECRET ?? ""));
  const delegates = createDelegations(
    delegationSecret,
    store,
    access,
    options.now,
  );
  const json = (data: unknown, status = 200) =>
    Response.json({ data }, { status, headers });
  async function principal(request: Request) {
    const p = await auth.session(request);
    if (!p) throw new AuthError("AUTH_REQUIRED", 401);
    return p;
  }
  async function catalog() {
    const list = await ports.registry();
    if (!list.length) return [];
    return validateRegistry(list)
      .filter((d) => d.status !== "disabled")
      .map(publicTool);
  }
  async function page(
    request: Request,
    path: string,
    resumeId?: string,
    compareId?: string,
    assetId?: string,
    versionId?: string,
    courseRef?: string,
  ) {
    const p = await principal(request);
    const list = await ports.registry();
    const resolved = resolveToolPath(path, list);
    await access.tool(p.userId, resolved.tool.id);
    const kind = resolved.section ? resourceKind(resolved.section) : null;
    const promptRoute =
      resolved.tool.id === "prompt-optimizer" &&
      options.assets &&
      options.history &&
      ["prompts", "runs"].includes(resolved.section ?? "");
    if (promptRoute && resolved.id) {
      if (resolved.section === "prompts") {
        // The owner may open the asset tombstone to restore it.
        await options.assets!.root(p.userId, resolved.id);
      } else {
        await access.read(p.userId, resolved.tool.id, "run", resolved.id);
      }
    }
    const qaRoute = resolved.tool.id === documentQaTool && !!options.documentQa;
    if (courseRef !== undefined && (!qaRoute || resolved.section || !decodeCourseSource(courseRef)))
      throw new ToolError("NOT_FOUND", 404);
    const qaAssets = qaRoute && (!resolved.section || resolved.section === "assets")
      ? await options.documentQa!.list(p.userId)
      : [];
    if (qaRoute && resolved.section === "assets" && resolved.id && !qaAssets.some((a) => a.id === resolved.id))
      throw new ToolError("NOT_FOUND", 404);
    const items = promptRoute || (qaRoute && resolved.section === "assets")
      ? []
      : kind
        ? resolved.id
          ? [await access.read(p.userId, resolved.tool.id, kind, resolved.id)]
          : await access.list(p.userId, resolved.tool.id, kind)
        : [];
    return {
      user: { id: p.userId, name: p.displayName },
      tool: publicTool(resolved.tool),
      section: resolved.section,
      items,
      csrfToken: csrfToken(p.sessionId, config),
      fixture: config.mode === "fixture",
      documentQa: qaRoute
        ? { ready: resolved.tool.status === "enabled", assets: qaAssets, courseRef: courseRef ?? null }
        : null,
      promptRoute: promptRoute
        ? {
            section: resolved.section as "prompts" | "runs",
            id: resolved.id ?? null,
          }
        : null,
      workshop:
        resolved.tool.id === "prompt-optimizer" && !resolved.section
          ? {
              ...(options.workshop
                ? await options.workshop.describe(p.userId)
                : { ready: false as const }),
              ...(options.assets
                ? await options.assets.describe(p.userId)
                : {}),
              assetDraft:
                assetId && options.assets
                  ? (await options.assets.read(p.userId, assetId, versionId))
                      .selected
                  : null,
              resumeId: resumeId && identifier(resumeId) ? resumeId : null,
              resumeComparisonId:
                compareId && identifier(compareId) ? compareId : null,
            }
          : null,
      run:
        !promptRoute && options.runs && kind === "run" && resolved.id
          ? await options.runs.read(p.userId, resolved.tool.id, resolved.id)
          : null,
    };
  }
  async function loginUrl(target: string | null) {
    return createAuthAdapter(
      config,
      authority?.transport ?? options.transport ?? fetch,
      await ports.registry(),
      options.now,
    ).loginUrl(target);
  }
  async function api(request: Request): Promise<Response> {
    const requestId = randomBytes(8).toString("hex"),
      url = new URL(request.url),
      path = url.pathname;
    try {
      if (path === toolEvidencePath && options.evidenceStore) {
        const denied = () => { throw new ToolError("NOT_FOUND",404); };
        const grant = await bridge.read(request,toolEvidencePath).catch(denied) as {
          operation:string; ownerId:string; ref:unknown;
        };
        if (grant?.operation === "lifecycle:identity") {
          await (await options.evidenceStore()).administration.identity((grant as {event?:unknown}).event);
          return json({applied:true});
        }
        if (typeof grant?.ownerId !== "string" || !/^[\w.:-]{1,128}$/.test(grant.ownerId))
          return denied();
        if (grant.operation === "evidence:read") {
          const check = await bridge.call(learnEvidencePath,grant).catch(denied) as {allowed?:boolean};
          if (check?.allowed !== true) return denied();
        } else if (grant.operation === "evidence:export") {
          return json(await (await evidence()).export(grant.ownerId,grant.ref));
        } else if (grant.operation !== "evidence:owner") return denied();
        return json(await (await evidence()).fixed(grant.ownerId,grant.ref));
      }
      const artifact = /^\/api\/runs\/([a-zA-Z0-9_-]+)\/artifact$/.exec(path);
      if (artifact && options.evidenceStore) {
        const p = await principal(request);
        const tool = url.searchParams.get("expectedToolId") as ArtifactRef["toolId"];
        const version = url.searchParams.get("version") ?? "original";
        if (!["prompt-optimizer","document-qa"].includes(tool) || !evidenceId(version) ||
            [...url.searchParams.keys()].some((k) => k !== "expectedToolId" && k !== "version") ||
            url.searchParams.getAll("expectedToolId").length !== 1 || url.searchParams.getAll("version").length > 1)
          throw new ToolError("NOT_FOUND",404);
        const service = await evidence();
        if (request.method === "GET") return json(await service.read(p.userId,tool,artifact[1],version));
        if (request.method === "POST" && !url.searchParams.has("version")) {
          checkWrite(request,request.headers.get("x-csrf-token") ?? "",p.sessionId,config);
          return json(await service.revise(p.userId,tool,artifact[1],await body(request,150000)),201);
        }
        throw new ToolError("NOT_FOUND",404);
      }
      if (path === "/api/tools" && request.method === "GET")
        return json(await catalog());
      if (path === "/api/health" && request.method === "GET")
        return json({
          service: "tool-web",
          mode: config.mode,
          execution: "NOT_AVAILABLE",
        });
      if (path === "/api/auth/session" && request.method === "GET") {
        const p = await auth.session(request);
        return json(
          p
            ? {
                authenticated: true,
                userId: p.userId,
                csrfToken: csrfToken(p.sessionId, config),
              }
            : { authenticated: false },
        );
      }
      if (
        (path === "/auth/login" || path === "/api/login-info") &&
        request.method === "GET"
      ) {
        if (config.mode !== "fixture") {
          const target = await loginUrl(url.searchParams.get("returnTo"));
          return path === "/api/login-info"
            ? json({ loginUrl: target })
            : new Response(null, {
                status: 303,
                headers: { ...headers, Location: target },
              });
        }
        const target = new URL(
          await loginUrl(url.searchParams.get("returnTo")),
        ).searchParams.get("returnTo")!;
        return json({
          fixture: true,
          returnTo: target,
          csrfToken: csrfToken("fixture-login", config),
        });
      }
      if (path === "/api/auth/fixture-login" && request.method === "POST") {
        if (!authority) throw new ToolError("NOT_FOUND", 404);
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          "fixture-login",
          config,
        );
        const v = await body(request);
        if (!exact(v, ["userId"]) || !["u1", "u2", "fixture-learner"].includes(v.userId))
          throw new ToolError("INVALID_REQUEST");
        const token = authority.login(v.userId);
        return Response.json(
          { data: { authenticated: true } },
          {
            headers: {
              ...headers,
              "set-cookie": `zr_xyz_session=${token}; Path=/; HttpOnly; SameSite=Lax`,
            },
          },
        );
      }
      if (path === "/api/auth/logout" && request.method === "POST") {
        const p = await principal(request);
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          p.sessionId,
          config,
        );
        await delegates.revokeSession(p.sessionId);
        const result = await auth.logout(request);
        const h = new Headers(headers);
        for (const c of result.cookies) h.append("Set-Cookie", c);
        return Response.json(
          { data: { redirectTo: result.redirectTo } },
          { headers: h },
        );
      }
      if (path === "/internal/resources/read" && request.method === "POST") {
        if (request.headers.has("cookie"))
          throw new ToolError("INVALID_DELEGATION", 403);
        const v = await body(request);
        if (
          !exact(v, ["toolId", "kind", "id"]) ||
          !identifier(v.toolId) ||
          !identifier(v.id) ||
          !["run", "asset", "prompt"].includes(v.kind)
        )
          throw new ToolError("INVALID_REQUEST");
        const token =
          request.headers
            .get("authorization")
            ?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1] ?? "";
        return json(
          await delegates.authorize(
            token,
            "tool-internal",
            "resource:read",
            v.toolId,
            v.kind,
            v.id,
          ),
        );
      }
      const assetMatch = path.match(
        /^\/api\/prompts(?:\/([a-zA-Z0-9_-]+)(?:\/(versions|export|restore))?)?$/,
      );
      const historyMatch = path.match(
        /^\/api\/prompt-history\/runs(?:\/([a-zA-Z0-9_-]+)(?:\/(export))?)?$/,
      );
      if ((assetMatch && options.assets) || (historyMatch && options.history)) {
        const p = await principal(request);
        await access.tool(p.userId, "prompt-optimizer");
        if (
          url.searchParams.get("expectedToolId") !== "prompt-optimizer" ||
          [...url.searchParams.keys()].some(
            (k) =>
              ![
                "expectedToolId",
                "versionId",
                "deleted",
                "cursor",
                "format",
              ].includes(k),
          )
        )
          throw new ToolError("NOT_FOUND", 404);
        const m = assetMatch ?? historyMatch!,
          id = m[1],
          action = m[2],
          version = url.searchParams.get("versionId") ?? undefined;
        if (version && !identifier(version))
          throw new ToolError("INVALID_REQUEST");
        const api = assetMatch ? options.assets! : options.history!;
        if (request.method === "GET") {
          const data = !id
            ? await api.list(
                p.userId,
                url.searchParams.get("deleted") === "true",
                url.searchParams.get("cursor") ?? undefined,
              )
            : assetMatch
              ? await options.assets!.read(p.userId, id, version)
              : await options.history!.detail(p.userId, id);
          if (action === "export") {
            const format = url.searchParams.get("format") ?? "json";
            if (!["json", "txt"].includes(format))
              throw new ToolError("INVALID_REQUEST");
            const text =
              format === "json"
                ? JSON.stringify(data, null, 2)
                : assetMatch
                  ? (
                      data as Awaited<
                        ReturnType<ToolPersistence["assets"]["read"]>
                      >
                    ).selected.text
                  : JSON.stringify(data, null, 2);
            return new Response(text, {
              headers: {
                ...headers,
                "Content-Type":
                  format === "json"
                    ? "application/json; charset=utf-8"
                    : "text/plain; charset=utf-8",
                "Content-Disposition": `attachment; filename="${assetMatch ? "prompt" : "run"}-${id}.${format}"`,
              },
            });
          }
          if (action) throw new ToolError("NOT_FOUND", 404);
          return json(data);
        }
        if (!assetMatch) throw new ToolError("NOT_FOUND", 404);
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          p.sessionId,
          config,
        );
        const v = await body(request, 512000);
        if (!id && request.method === "POST")
          return json(await options.assets!.create(p.userId, v), 201);
        if (id && action === "versions" && request.method === "POST")
          return json(await options.assets!.version(p.userId, id, v), 201);
        if (
          id &&
          options.lifecycle &&
          ((!action && request.method === "DELETE") ||
            (action === "restore" && request.method === "POST"))
        ) {
          await options.assets!.root(p.userId, id);
          if (
            !exact(v, ["expectedRevision"]) ||
            !Number.isSafeInteger(v.expectedRevision) ||
            v.expectedRevision < 1
          )
            throw new ToolError("INVALID_REQUEST");
          return json(
            await options.lifecycle[
              action === "restore" ? "restore" : "remove"
            ](p.userId, "prompt-optimizer", id, v.expectedRevision),
          );
        }
        throw new ToolError("NOT_FOUND", 404);
      }
      const workshopMatch = path.match(
        /^\/api\/prompt-workshop\/runs(?:\/([a-zA-Z0-9_-]+))?$/,
      );
      if (workshopMatch && options.workshop) {
        const p = await principal(request);
        await access.tool(p.userId, "prompt-optimizer");
        if ([...url.searchParams.keys()].length)
          throw new ToolError("NOT_FOUND", 404);
        if (workshopMatch[1] && request.method === "GET")
          return json(await options.workshop.read(p.userId, workshopMatch[1]));
        if (!workshopMatch[1] && request.method === "POST") {
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            p.sessionId,
            config,
          );
          return json(
            await options.workshop.create(
              p.userId,
              await body(request, 512000),
            ),
            202,
          );
        }
        throw new ToolError("NOT_FOUND", 404);
      }
      const runMatch = path.match(
        /^\/api\/runs\/([a-zA-Z0-9_-]+)(\/(?:cancel|events))?$/,
      );
      if (runMatch && options.runs) {
        const p = await principal(request),
          toolId = url.searchParams.get("expectedToolId");
        if (
          !identifier(toolId) ||
          [...url.searchParams.keys()].some(
            (k) =>
              ![
                "expectedToolId",
                ...(runMatch[2] === "/events" ? ["after"] : []),
              ].includes(k),
          )
        )
          throw new ToolError("NOT_FOUND", 404);
        if (runMatch[2] === "/events" && request.method === "GET")
          return await eventResponse(
            request,
            p.userId,
            toolId,
            runMatch[1],
            options.runs,
            () => principal(request),
            options.streamWait,
          );
        if (!runMatch[2] && request.method === "GET")
          return json(await options.runs.read(p.userId, toolId, runMatch[1]));
        if (runMatch[2] === "/cancel" && request.method === "POST") {
          checkWrite(
            request,
            request.headers.get("x-csrf-token") ?? "",
            p.sessionId,
            config,
          );
          return json(await options.runs.cancel(p.userId, toolId, runMatch[1]));
        }
        throw new ToolError("NOT_FOUND", 404);
      }
      const qaCitations = /^\/api\/tools\/document-qa\/runs\/([a-zA-Z0-9_-]+)\/citations$/.exec(path);
      if (qaCitations && options.qaCitations && request.method === "GET" && !url.search) {
        const p = await principal(request);
        await access.tool(p.userId, documentQaTool);
        return json(await options.qaCitations(p.userId, qaCitations[1],
          options.resolveQaCourse ?? createCourseQaResolver(config.mode, process.env)));
      }
      const qaAsset = /^\/api\/tools\/document-qa\/assets(?:\/([a-zA-Z0-9_-]+))?$/.exec(path);
      if (qaAsset && options.documentQa) {
        const p = await principal(request);
        await access.tool(p.userId, documentQaTool);
        const id = qaAsset[1];
        if (request.method === "GET" && !url.search) {
          if (!id) return json(await options.documentQa.list(p.userId));
          const asset = await options.documentQa.download(p.userId, id);
          return new Response(asset.text, { headers: {
            ...headers, "content-type": "text/plain; charset=utf-8",
            "content-disposition": "attachment; filename=document.txt; filename*=UTF-8''" +
              encodeURIComponent(asset.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16)),
            "x-content-type-options": "nosniff",
            "content-security-policy": "sandbox",
          } });
        }
        checkWrite(request, request.headers.get("x-csrf-token") ?? "", p.sessionId, config);
        if (request.method === "POST" && !id && [...url.searchParams.keys()].join(",") === "name") {
          const name = url.searchParams.get("name")!;
          const text = await uploadText(request, name);
          return json(await options.documentQa.upload(p.userId, name, text), 201);
        }
        if (request.method === "DELETE" && id && !url.search) {
          const v = await body(request);
          if (!exact(v, ["expectedRevision"])) throw new ToolError("INVALID_REQUEST");
          return json(await options.documentQa.remove(p.userId, id, v.expectedRevision));
        }
        throw new ToolError("NOT_FOUND", 404);
      }
      const resourceMatch = path.match(
        /^\/api\/resources\/([a-zA-Z0-9_-]+)(\/restore)?$/,
      );
      if (resourceMatch && options.lifecycle) {
        const p = await principal(request),
          tool = url.searchParams.get("expectedToolId");
        if (
          !identifier(tool) ||
          [...url.searchParams.keys()].some((k) => k !== "expectedToolId")
        )
          throw new ToolError("NOT_FOUND", 404);
        if (!resourceMatch[2] && request.method === "GET")
          return json(
            await options.lifecycle.read(p.userId, tool, resourceMatch[1]),
          );
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          p.sessionId,
          config,
        );
        const v = await body(request);
        if (
          !exact(v, ["expectedRevision"]) ||
          !Number.isSafeInteger(v.expectedRevision) ||
          v.expectedRevision < 1
        )
          throw new ToolError("INVALID_REQUEST");
        if (request.method === "DELETE" && tool === documentQaTool && options.documentQa &&
            (await options.lifecycle.read(p.userId, tool, resourceMatch[1])).kind === "asset")
          throw new ToolError("USE_DOCUMENT_ASSET_GATEWAY", 409);
        if (!resourceMatch[2] && request.method === "DELETE")
          return json(
            await options.lifecycle.remove(
              p.userId,
              tool,
              resourceMatch[1],
              v.expectedRevision,
            ),
          );
        if (resourceMatch[2] && request.method === "POST")
          return json(
            await options.lifecycle.restore(
              p.userId,
              tool,
              resourceMatch[1],
              v.expectedRevision,
            ),
          );
        throw new ToolError("NOT_FOUND", 404);
      }
      const match = path.match(
        /^\/api\/tools\/([a-zA-Z0-9_-]+)\/(runs|assets|prompts)(?:\/([a-zA-Z0-9_-]+))?$/,
      );
      if (match) {
        const p = await principal(request);
        const [, toolId, section, id] = match;
        const kind = resourceKind(section);
        const definition = await access.tool(p.userId, toolId);
        if (!definition.sections.includes(section as never))
          throw new ToolError("NOT_FOUND", 404);
        if (request.method === "GET") {
          if (
            [...url.searchParams.keys()].some((k) => k !== "expectedToolId") ||
            (url.searchParams.has("expectedToolId") &&
              url.searchParams.get("expectedToolId") !== toolId)
          )
            throw new ToolError("NOT_FOUND", 404);
          if (options.runs && kind === "run" && id)
            return json(await options.runs.read(p.userId, toolId, id));
          return json(
            id
              ? await access.read(p.userId, toolId, kind, id)
              : await access.list(p.userId, toolId, kind),
          );
        }
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          p.sessionId,
          config,
        );
        if (options.runs && toolId === documentQaTool && options.documentQa &&
            kind === "run" && !id && request.method === "POST") {
          if (url.search) throw new ToolError("INVALID_REQUEST");
          const value = await body(request, 180000);
          if (!exact(value, ["operation", "idempotencyKey", "input"]) || value.operation !== "qa" ||
              !identifier(value.idempotencyKey)) throw new ToolError("INVALID_REQUEST");
          const input = await prepareQa(value.input, (source) =>
            (options.resolveQaCourse ?? createCourseQaResolver(config.mode, process.env))(p.userId, source),
          );
          return json(await options.runs.create(p.userId, toolId, {
            operation: "qa", idempotencyKey: value.idempotencyKey, input,
          }), 202);
        }
        if (options.runs && kind === "run" && !id && request.method === "POST")
          return json(
            await options.runs.create(
              p.userId,
              toolId,
              await body(
                request,
                toolId === "prompt-optimizer" ? 512000 : 16384,
              ),
            ),
            202,
          );
        throw new ToolError("TOOL_OPERATION_NOT_AVAILABLE", 501);
      }
      if (path === "/api/delegations" && request.method === "POST") {
        const p = await principal(request);
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          p.sessionId,
          config,
        );
        const v = await body(request);
        if (
          !exact(v, [
            "toolId",
            "kind",
            "resourceId",
            "operation",
            "audience",
          ]) ||
          !identifier(v.toolId) ||
          !identifier(v.resourceId) ||
          !["run", "asset", "prompt"].includes(v.kind) ||
          !["resource:read", "contract:probe"].includes(v.operation) ||
          !["tool-internal", "tool-worker"].includes(v.audience)
        )
          throw new ToolError("INVALID_REQUEST");
        return json({
          token: await delegates.issue(
            p.userId,
            p.sessionId,
            v.toolId,
            v.kind as ResourceKind,
            v.resourceId,
            v.operation,
            v.audience,
          ),
          expiresIn: 60,
        });
      }
      const manage = path.match(
        /^\/api\/manage\/tools(?:\/([a-zA-Z0-9_-]+))?$/,
      );
      if (manage) {
        const p = await principal(request);
        if (!options.management)
          throw new ToolError("MANAGEMENT_NOT_AVAILABLE", 403);
        if (!manage[1] && request.method === "GET")
          return json(await options.management.list(p.userId));
        checkWrite(
          request,
          request.headers.get("x-csrf-token") ?? "",
          p.sessionId,
          config,
        );
        if (manage[1] && request.method === "POST")
          return json(
            await options.management.update(
              p.userId,
              manage[1],
              await body(request),
            ),
          );
        throw new ToolError("NOT_FOUND", 404);
      }
      throw new ToolError("NOT_FOUND", 404);
    } catch (e) {
      const known =
        e instanceof AuthError ||
        e instanceof ToolError ||
        e instanceof ExecutionError;
      return Response.json(
        {
          requestId,
          error: {
            code: failureCode(e),
            message: "请求未完成，请重新确认访问权限",
          },
        },
        { status: known ? e.status : 503, headers },
      );
    }
  }
  return {
    api,
    page,
    catalog,
    managePage: async (request: Request) => {
      const p = await principal(request);
      if (!options.management)
        throw new ToolError("MANAGEMENT_NOT_AVAILABLE", 403);
      return {
        items: await options.management.list(p.userId),
        csrfToken: csrfToken(p.sessionId, config),
        userId: p.userId,
      };
    },
    auth,
    access,
    delegates,
    fixture,
    authority,
    config,
  };
}
export const runtime = createRuntime(readConfig(process.env), {
  ports: configuredPorts,
  documentQa: configuredDocumentQa,
  qaCitations: configuredQaCitations,
  evidenceStore: configuredPersistence,
  assets: configuredAssets,
  history: configuredHistory,
  workshop: configuredWorkshop,
  store: configuredGrants,
  runs: configuredRuns,
  management: configuredManagement,
  lifecycle: configuredLifecycle,
});
