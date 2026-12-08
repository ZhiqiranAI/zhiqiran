import { beforeEach, it, expect } from "vitest";
import {
  definitions,
  validateRegistry,
  resolveToolPath,
  ToolError,
  resourceKind,
  type ToolDefinition,
} from "@zhiqiranxyz/tool-contracts";
import { createRuntime, failureCode } from "../src/server/runtime.server";
import {
  readConfig,
  createFixtureAuthority,
  csrfToken,
} from "../src/server/auth.server";
import { createFixturePorts } from "../src/server/fixture.server";
let now: number,
  f: ReturnType<typeof createFixturePorts>,
  authority: ReturnType<typeof createFixtureAuthority>,
  runtime: ReturnType<typeof createRuntime>;
const config = readConfig({});
beforeEach(() => {
  now = 1800000000000;
  f = createFixturePorts();
  authority = createFixtureAuthority(() => now);
  runtime = createRuntime(config, {
    ports: f.ports,
    store: f.store,
    authority,
    now: () => now,
  });
});
function session(user = "u1") {
  const token = authority.login(user);
  return {
    token,
    cookie: "zr_xyz_session=" + token,
    csrf: csrfToken(token, config),
  };
}
const url = "http://127.0.0.1:3040";
async function call(
  path: string,
  s?: ReturnType<typeof session>,
  method = "GET",
  value?: unknown,
  extra: Record<string, string> = {},
) {
  return runtime.api(
    new Request(url + path, {
      method,
      headers: {
        ...(s ? { cookie: s.cookie, "x-csrf-token": s.csrf } : {}),
        ...(value !== undefined ? { "content-type": "application/json" } : {}),
        ...(method !== "GET" ? { origin: url } : {}),
        ...extra,
      },
      ...(value !== undefined ? { body: JSON.stringify(value) } : {}),
    }),
  );
}
const own = "/api/tools/prompt-optimizer/runs/sample-prompt-run";
it("F0901-REGISTRY fixed routes reject duplicates, reserved/encoded/nested paths and invalid sections", () => {
  expect(validateRegistry(definitions).map((d) => d.id)).toEqual([
    "prompt-optimizer",
    "document-qa",
  ]);
  for (const patch of [
    { routeBase: "/api" },
    { routeBase: "/auth" },
    { routeBase: "/manage" },
    { routeBase: "/a/b" },
    { routeBase: "/%61pi" },
    { routeBase: "/Prompt" },
    { sections: ["execute"] },
    { id: "../owner" },
  ])
    expect(() =>
      validateRegistry([
        { ...definitions[0], ...patch },
      ] as unknown as ToolDefinition[]),
    ).toThrow();
  expect(() =>
    validateRegistry([
      definitions[0],
      { ...definitions[1], routeBase: definitions[0].routeBase },
    ]),
  ).toThrow();
  expect(() =>
    validateRegistry([
      definitions[0],
      { ...definitions[1], id: definitions[0].id },
    ]),
  ).toThrow();
  for (const path of [
    "/prompt-optimizer/../document-qa",
    "/prompt-optimizer/execute",
    "/api",
    "/prompt-optimizer/runs/../../other",
    "/prompt-optimizer/runs/%61",
    "/prompt-optimizer/assets",
  ])
    expect(() => resolveToolPath(path, definitions)).toThrow();
  expect(
    resolveToolPath("/prompt-optimizer/prompts/sample-prompt", definitions).tool
      .id,
  ).toBe("prompt-optimizer");
  expect(resourceKind("assets")).toBe("asset");
  expect(() => resourceKind("execute")).toThrow(ToolError);
});
it("F0901-OWNER page and API always bind actual owner and expected tool, independent of course/class/global admin", async () => {
  const s = session();
  expect((await call(own, s)).status).toBe(200);
  for (const path of [
    own.replace("sample-prompt-run", "sample-other-run"),
    own.replace("prompt-optimizer", "document-qa"),
    own + "?expectedToolId=document-qa",
    own + "?ownerId=u2",
  ])
    expect((await call(path, s)).status).toBe(404);
  await expect(
    runtime.page(
      new Request(url, { headers: { cookie: s.cookie } }),
      "/document-qa/runs/sample-prompt-run",
    ),
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
  const page = await runtime.page(
    new Request(url, { headers: { cookie: s.cookie } }),
    "/prompt-optimizer/runs/sample-prompt-run",
  );
  expect(page.items[0].ownerId).toBe("u1");
  expect(JSON.stringify(page)).not.toMatch(
    /classId|enrollment|sessionId|zr_xyz_session/,
  );
  expect((await call("/api/manage/tools", s)).status).toBe(403);
  expect(
    (await call("/api/tools/prompt-optimizer/runs", s, "POST", {})).status,
  ).toBe(501);
});
it("F0901-LIVE revocation, deletion, expiry and storage outage affect the next request without positive auth/data fallback", async () => {
  const s = session();
  expect((await call(own, s)).status).toBe(200);
  f.revoked.add("u1:prompt-optimizer");
  expect((await call(own, s)).status).toBe(404);
  f.revoked.clear();
  f.resources[0].deleted = true;
  expect((await call(own, s)).status).toBe(404);
  f.resources[0].deleted = false;
  f.stopped.add("u1");
  expect((await call(own, s)).status).toBe(404);
  f.stopped.clear();
  authority.revoke(s.token);
  expect((await call(own, s)).status).toBe(401);
  const another = session();
  now += 3600001;
  expect((await call(own, another)).status).toBe(401);
  const p = {
    ...f.ports,
    resource: async () => {
      throw Error("postgres://internal:secret@cloud/table");
    },
  };
  const broken = createRuntime(config, { ports: p, store: f.store, authority });
  const fresh = session();
  const response = await broken.api(
    new Request(url + own, { headers: { cookie: fresh.cookie } }),
  );
  expect(response.status).toBe(503);
  expect(await response.text()).not.toMatch(/postgres|secret|cloud\/table/);
});
it("F0901-DTO list-port violations fail closed and public catalog excludes private definition fields", async () => {
  const p = {
    ...f.ports,
    registry: async () => [{ ...definitions[0], secret: "PRIVATE_CONFIG" }],
    resources: async () => f.resources,
  };
  const app = createRuntime(config, { ports: p, store: f.store, authority });
  const s = session();
  const r = await app.api(
    new Request(url + "/api/tools/prompt-optimizer/runs", {
      headers: { cookie: s.cookie },
    }),
  );
  expect(r.status).toBe(503);
  const publicResponse = await app.api(new Request(url + "/api/tools"));
  expect(await publicResponse.text()).not.toContain("PRIVATE_CONFIG");
});
it("F0901-CSRF protected writes require current central session, exact Origin and session token before mutation", async () => {
  const s = session();
  for (const extra of [
    { origin: "https://other.invalid" },
    { "x-csrf-token": "0".repeat(64) },
    { "sec-fetch-site": "cross-site" },
  ] as Record<string, string>[])
    expect(
      (await call("/api/auth/logout", s, "POST", undefined, extra)).status,
    ).toBe(403);
  expect((await call(own)).status).toBe(401);
  expect((await call(own, s)).headers.get("cache-control")).toBe(
    "private, no-store",
  );
});
it("F0901-RETURN safe login return belongs to registered tool nesting; reserved paths/traversal/origin attacks never redirect", async () => {
  for (const target of [
    "https://evil.invalid/",
    "//evil.invalid/",
    "javascript:alert(1)",
    "/prompt-optimizer/../document-qa",
    "/prompt-optimizer/%2e%2e/document-qa",
    "/api/health",
    "/prompt-optimizer/execute",
    "/prompt-optimizer?token=secret",
  ]) {
    const r = await call(
      "/api/login-info?returnTo=" + encodeURIComponent(target),
    );
    expect(r.status).toBe(400);
  }
  const r = await call(
    "/api/login-info?returnTo=" +
      encodeURIComponent("/prompt-optimizer/runs/sample-prompt-run"),
  );
  expect(r.status).toBe(200);
  expect((await r.json()).data.returnTo).toBe(
    url + "/prompt-optimizer/runs/sample-prompt-run",
  );
});
it("F0901-DELEGATE exact actor/owner/tool/resource/version/audience/operation, bounded expiry and live revocation are rechecked", async () => {
  const s = session(),
    input = {
      toolId: "prompt-optimizer",
      kind: "run",
      resourceId: "sample-prompt-run",
      operation: "resource:read",
      audience: "tool-internal",
    };
  const issued = await call("/api/delegations", s, "POST", input);
  expect(issued.status).toBe(200);
  const token = (await issued.json()).data.token;
  const internal = (v: unknown, t = token, extra = {}) =>
    call("/internal/resources/read", undefined, "POST", v, {
      authorization: "Bearer " + t,
      ...extra,
    });
  const resource = {
    toolId: "prompt-optimizer",
    kind: "run",
    id: "sample-prompt-run",
  };
  expect((await internal(resource)).status).toBe(200);
  for (const v of [
    { ...resource, toolId: "document-qa" },
    { ...resource, id: "sample-other-run" },
  ])
    expect((await internal(v)).status).toBe(403);
  expect((await internal(resource, token + "x")).status).toBe(403);
  expect((await internal(resource, token, { cookie: s.cookie })).status).toBe(
    403,
  );
  expect(
    (await call("/api/delegations", s, "POST", { ...input, ownerId: "u2" }))
      .status,
  ).toBe(400);
  f.resources[0].revision++;
  expect((await internal(resource)).status).toBe(403);
  f.resources[0].revision--;
  f.revoked.add("u1:prompt-optimizer");
  expect((await internal(resource)).status).toBe(404);
  f.revoked.clear();
  now += 60000;
  expect((await internal(resource)).status).toBe(403);
});
it("F0901-LOGOUT central logout preserves cookie semantics and revokes issued delegates; old browser and delegated replay deny", async () => {
  const s = session();
  const token = await runtime.delegates.issue(
    "u1",
    s.token,
    "prompt-optimizer",
    "run",
    "sample-prompt-run",
    "resource:read",
    "tool-internal",
  );
  const response = await call("/api/auth/logout", s, "POST");
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  expect((await call(own, s)).status).toBe(401);
  await expect(
    runtime.delegates.authorize(
      token,
      "tool-internal",
      "resource:read",
      "prompt-optimizer",
      "run",
      "sample-prompt-run",
    ),
  ).rejects.toMatchObject({ code: "INVALID_DELEGATION" });
  expect(
    authority.calls.filter((c) => c === "POST /api/auth/logout"),
  ).toHaveLength(1);
});
it("F0901-REAL real-mode protocol can use injected ports/transport, never chooses demo identity or fixture data on failure", async () => {
  const cfg = readConfig({
    TOOL_ADAPTER_MODE: "real",
    TOOL_ORIGIN: "https://tools.example.test",
    TOOL_AUTH_ORIGIN: "https://identity.example.test",
    TOOL_CSRF_SECRET: "a".repeat(40),
  });
  const calls: string[] = [];
  const r = createRuntime(cfg, {
    ports: f.ports,
    store: f.store,
    delegationSecret: "b".repeat(40),
    transport: async (u, init) => {
      calls.push(u);
      expect(new Headers(init.headers).get("cookie")).toBe(
        "zr_xyz_session=controlled",
      );
      expect(new Headers(init.headers).get("accept-language")).toBe(
        "zh-CN,zh;q=0.9",
      );
      return Response.json({
        success: true,
        data: {
          authenticated: true,
          userId: "u1",
          sessionId: "opaque",
          expiresAt: "2099-01-01",
          isAdmin: true,
        },
      });
    },
  });
  expect(
    (
      await r.api(
        new Request("https://tools.example.test" + own, {
          headers: {
            cookie: "zr_xyz_session=controlled",
            "accept-language": "zh-CN,zh;q=0.9",
          },
        }),
      )
    ).status,
  ).toBe(200);
  expect(calls).toEqual(["https://identity.example.test/api/auth/session"]);
  const failed = createRuntime(cfg, {
    ports: f.ports,
    store: f.store,
    delegationSecret: "b".repeat(40),
    transport: async () => {
      throw Error("credential secret");
    },
  });
  const response = await failed.api(
    new Request("https://tools.example.test" + own),
  );
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  expect(
    (
      await r.api(
        new Request("https://tools.example.test/api/auth/fixture-login", {
          method: "POST",
        }),
      )
    ).status,
  ).toBe(404);
  const noPorts = createRuntime(cfg, {
    delegationSecret: "b".repeat(40),
    transport: async () =>
      Response.json({
        success: true,
        data: {
          authenticated: true,
          userId: "u1",
          sessionId: "s",
          expiresAt: "2099-01-01",
        },
      }),
  });
  expect(
    (await noPorts.api(new Request("https://tools.example.test" + own))).status,
  ).toBe(503);
});
it("F0901-DTO exact resource IDs and allowlisted fields prevent a faulty provider from returning another record or private metadata", async () => {
  expect(failureCode(new Error("postgres://secret@internal"))).toBe(
    "SERVICE_UNAVAILABLE",
  );
  const s = session();
  const wrong = createRuntime(config, {
    authority,
    store: f.store,
    ports: {
      ...f.ports,
      resource: async () => ({ ...f.resources[0], id: "different-id" }),
    },
  });
  expect(
    (await wrong.api(new Request(url + own, { headers: { cookie: s.cookie } })))
      .status,
  ).toBe(404);
  const extra = createRuntime(config, {
    authority,
    store: f.store,
    ports: {
      ...f.ports,
      resource: async () => ({
        ...f.resources[0],
        secret: "PRIVATE_PORT_METADATA",
      }),
    },
  });
  const r = await extra.api(
    new Request(url + own, { headers: { cookie: s.cookie } }),
  );
  expect(r.status).toBe(200);
  expect(await r.text()).not.toContain("PRIVATE_PORT_METADATA");
});
it("F0901-SSO malformed current identity cannot become a demo or administrator session", async () => {
  const cfg = readConfig({
    TOOL_ADAPTER_MODE: "real",
    TOOL_ORIGIN: "https://tools.example.test",
    TOOL_AUTH_ORIGIN: "https://identity.example.test",
    TOOL_CSRF_SECRET: "c".repeat(40),
  });
  for (const data of [
    { authenticated: true, userId: "u1", sessionId: "s", expiresAt: "bad" },
    { authenticated: true, userId: "u1", sessionId: "s" },
    {
      authenticated: true,
      userId: "u1",
      sessionId: "s",
      expiresAt: "2000-01-01",
    },
  ]) {
    const r = createRuntime(cfg, {
      ports: f.ports,
      store: f.store,
      delegationSecret: "d".repeat(40),
      transport: async () => Response.json({ success: true, data }),
    });
    const response = await r.api(
      new Request("https://tools.example.test" + own),
    );
    expect([401, 503]).toContain(response.status);
  }
});
