import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { fixture } from "./platform-fixture";
import {
  AuthError,
  checkWrite,
  createAuthAdapter,
  createFixtureAuthority,
  csrfToken,
  readConfig,
  safeReturnTo,
  type Transport,
} from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
const config = readConfig({});
let database: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  database = await fixture();
  await database.pg.exec(
    "INSERT INTO learn_accounts VALUES('fixture-learner',true)",
  );
}, 20000);
afterAll(async () => {
  await database?.pg.close();
});
const req = (path = "/api/workspace", token = "") =>
  new Request(config.origin + path, {
    headers: token ? { cookie: `zr_xyz_session=${token}` } : {},
  });

describe("controlled central authentication protocol", () => {
  it("starts anonymous, logs in, revokes and checks again without a positive cache", async () => {
    let now = 100000;
    const authority = createFixtureAuthority(() => now);
    const adapter = createAuthAdapter(config, authority.transport, () => now);
    expect(await adapter.session(req())).toBeNull();
    const token = authority.login();
    expect((await adapter.session(req("/", token)))?.userId).toBe(
      "fixture-learner",
    );
    authority.revoke(token);
    expect(await adapter.session(req("/", token))).toBeNull();
    const expiring = authority.login();
    now += 3600001;
    expect(await adapter.session(req("/", expiring))).toBeNull();
    expect(authority.calls).toHaveLength(4);
  });
  it("logs out at the authority and replays cannot restore the old session", async () => {
    const a = createFixtureAuthority();
    const token = a.login();
    const adapter = createAuthAdapter(config, a.transport);
    expect((await adapter.logout(req("/", token))).cookies).toEqual([
      expect.stringContaining("Max-Age=0"),
    ]);
    expect(await adapter.session(req("/", token))).toBeNull();
  });
  it("uses the actual central session/logout paths with injected transport, fixed origin and cookie forwarding", async () => {
    const real = readConfig({
      LEARN_ADAPTER_MODE: "real",
      LEARN_ORIGIN: "https://learn.example.invalid",
      LEARN_AUTH_ORIGIN: "https://accounts.example.test",
      LEARN_CSRF_SECRET: "x".repeat(32),
    });
    const calls: { url: string; init: RequestInit }[] = [];
    const transport: Transport = async (url, init) => {
      calls.push({ url, init });
      return Response.json(
        {
          success: true,
          data: {
            authenticated: true,
            sessionId: "sid",
            userId: "u1",
            displayName: "User",
            expiresAt: "2099-01-01T00:00:00Z",
            role: "admin",
            isAdmin: true,
          },
        },
        {
          headers: {
            "set-cookie":
              "zr_xyz_session=; Domain=.example.test; HttpOnly; Secure; Max-Age=0",
          },
        },
      );
    };
    const adapter = createAuthAdapter(real, transport);
    const request = new Request(real.origin + "/workspace", {
      headers: {
        cookie: "zr_xyz_session=secret",
        "user-agent": "learn-test",
        "accept-language": "zh-CN,zh;q=0.9",
      },
    });
    const user = await adapter.session(request);
    expect(user).not.toHaveProperty("isAdmin");
    expect(user).not.toHaveProperty("role");
    const clear = await adapter.logout(request);
    expect(clear.cookies[0]).toContain("Secure");
    expect(calls.map((c) => c.url)).toEqual([
      "https://accounts.example.test/api/auth/session",
      "https://accounts.example.test/api/auth/logout",
    ]);
    expect(calls[0].init).toMatchObject({
      method: "GET",
      cache: "no-store",
      redirect: "error",
    });
    expect(new Headers(calls[0].init.headers).get("cookie")).toBe(
      "zr_xyz_session=secret",
    );
    expect(calls[1].init.method).toBe("POST");
    for (const call of calls) {
      expect(new Headers(call.init.headers).get("accept-language")).toBe(
        "zh-CN,zh;q=0.9",
      );
    }
    expect(
      new URL(adapter.loginUrl("/workspace")).searchParams.get("returnTo"),
    ).toBe(real.origin + "/workspace");
  });
  it.each([
    async () => {
      throw new Error("secret internal failure");
    },
    async () => new Response("down", { status: 500 }),
    async () =>
      Response.json({
        success: true,
        data: { authenticated: true, userId: "u" },
      }),
    async () => new Response("not JSON"),
    async () =>
      Response.json({ success: false, data: { authenticated: true } }),
  ])(
    "fails closed without demonstration identity or leaking provider errors",
    async (transport) => {
      const adapter = createAuthAdapter(config, transport as Transport);
      await expect(adapter.session(req())).rejects.toMatchObject({
        code: "AUTH_UNAVAILABLE",
        status: 503,
      });
    },
  );
  it("does not return an expired identity even if central reports authenticated", async () => {
    const adapter = createAuthAdapter(config, async () =>
      Response.json({
        success: true,
        data: {
          authenticated: true,
          userId: "u",
          sessionId: "s",
          expiresAt: "2000-01-01T00:00:00Z",
        },
      }),
    );
    expect(await adapter.session(req())).toBeNull();
  });
  it("does not let fixture configuration or secrets override the real adapter", () => {
    expect(() => readConfig({ LEARN_ADAPTER_MODE: "real" })).toThrow();
    expect(() => readConfig({ LEARN_ADAPTER_MODE: "bad" })).toThrow();
    expect(() => readConfig({ NODE_ENV: "production" })).toThrow();
    expect(() =>
      readConfig({ LEARN_ORIGIN: "https://cloud.example.test" }),
    ).toThrow();
    expect(
      readConfig({
        LEARN_AUTH_ORIGIN: "https://unwanted-cloud.test",
        DATABASE_URL: "must-not-be-read",
        AUTH_SESSION_SECRET: "must-not-be-used",
      }).authOrigin,
    ).toBe("https://fixture-auth.invalid");
  });
  it.each([
    "https://evil.test/workspace",
    "//evil.test/workspace",
    "javascript:alert(1)",
    "/manage",
    "/workspace/../../manage",
  ])("rejects unsafe login returnTo %s", (value) => {
    expect(() => safeReturnTo(value, config)).toThrow();
  });
  it("requires both Origin and a session-bound CSRF token for writes", () => {
    const valid = csrfToken("a", config);
    expect(() =>
      checkWrite(
        new Request(config.origin, { headers: { origin: config.origin } }),
        valid,
        "a",
        config,
      ),
    ).not.toThrow();
    for (const headers of [
      { origin: "https://evil.test" },
      {},
    ] as HeadersInit[])
      expect(() =>
        checkWrite(new Request(config.origin, { headers }), valid, "a", config),
      ).toThrow(AuthError);
    expect(() =>
      checkWrite(
        new Request(config.origin, { headers: { origin: config.origin } }),
        valid,
        "b",
        config,
      ),
    ).toThrow(AuthError);
  });
});

describe("same-origin route handlers", () => {
  it("protects direct API calls; login roundtrip, logout and revocation change the next read", async () => {
    const runtime = createRuntime(
      config,
      createFixtureAuthority(),
      fetch,
      async () => database.db,
    );
    expect((await runtime.api(req())).status).toBe(401);
    const login = await runtime.api(req("/auth/fixture-login"));
    const html = await login.text();
    const nonce = login.headers.getSetCookie()[0].split(";")[0];
    const csrf = html.match(/name="csrfToken" value="([^"]+)"/)![1];
    const response = await runtime.api(
      new Request(config.origin + "/auth/fixture-login", {
        method: "POST",
        headers: { origin: config.origin, cookie: nonce },
        body: new URLSearchParams({ csrfToken: csrf, returnTo: "/workspace" }),
      }),
    );
    expect(response.status).toBe(303);
    const session = response.headers.getSetCookie()[0].split(";")[0];
    const request = new Request(config.origin + "/api/workspace", {
      headers: { cookie: session },
    });
    const body = await (await runtime.api(request)).json();
    expect(body.data.user.userId).toBe("fixture-learner");
    expect(body.data).not.toHaveProperty("role");
    expect(
      body.data.entries
        .filter((e: { href?: string }) => !e.href)
        .every((e: { state: string }) => e.state === "尚未开放"),
    ).toBe(true);
    expect(
      body.data.entries.some(
        (e: { href?: string }) => e.href === "/manage/classes",
      ),
    ).toBe(false);
    const bad = await runtime.api(
      new Request(config.origin + "/api/auth/logout", {
        method: "POST",
        headers: { cookie: session, origin: "https://evil.test" },
        body: new URLSearchParams({ csrfToken: body.data.csrfToken }),
      }),
    );
    expect(bad.status).toBe(403);
    expect((await runtime.api(request)).status).toBe(200);
    const logout = await runtime.api(
      new Request(config.origin + "/api/auth/logout", {
        method: "POST",
        headers: { cookie: session, origin: config.origin },
        body: new URLSearchParams({ csrfToken: body.data.csrfToken }),
      }),
    );
    expect(logout.status).toBe(303);
    expect((await runtime.api(request)).status).toBe(401);
    const token = runtime.authority.login();
    expect((await runtime.api(req("/api/workspace", token))).status).toBe(200);
    runtime.authority.revoke(token);
    expect((await runtime.api(req("/api/workspace", token))).status).toBe(401);
  });
  it("never exposes the fixture login in a real runtime, and central outage has no fallback", async () => {
    const real = readConfig({
      LEARN_ADAPTER_MODE: "real",
      LEARN_ORIGIN: "https://learn.example.test",
      LEARN_AUTH_ORIGIN: "https://accounts.example.test",
      LEARN_CSRF_SECRET: "s".repeat(32),
    });
    const runtime = createRuntime(real, createFixtureAuthority(), async () => {
      throw new Error("private path / credentials");
    });
    expect(
      (await runtime.api(new Request(real.origin + "/auth/fixture-login")))
        .status,
    ).toBe(404);
    const response = await runtime.api(
      new Request(real.origin + "/api/workspace"),
    );
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("credentials");
  });
  it("rejects forged fixture login and supplies private/no-store headers", async () => {
    const runtime = createRuntime();
    const response = await runtime.api(
      new Request(config.origin + "/auth/fixture-login", {
        method: "POST",
        headers: { origin: config.origin },
        body: new URLSearchParams({ csrfToken: "forged" }),
      }),
    );
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
