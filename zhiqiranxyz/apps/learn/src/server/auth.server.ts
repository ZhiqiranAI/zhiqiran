import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SharedAuthSessionSummary } from "@zhiqiranxyz/core";
import { onlineCoursePathPattern } from "../online-course";
import { checkoutPathPattern } from "../course-sales";

export class AuthError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}
export type Principal = {
  userId: string;
  displayName: string;
  expiresAt: string;
  sessionId: string;
};
export type Transport = (url: string, init: RequestInit) => Promise<Response>;
export type AuthConfig = {
  mode: "fixture" | "real";
  origin: string;
  authOrigin: string;
  csrfSecret: string;
  testCheckout?: true;
};
export function readConfig(
  env: Record<string, string | undefined>,
): AuthConfig {
  const mode = env.LEARN_ADAPTER_MODE ?? "fixture";
  if (mode !== "fixture" && mode !== "real")
    throw new Error("Invalid learn adapter mode");
  if (mode === "real" && env.LEARN_TEST_CHECKOUT)
    throw new Error("Test checkout requires local fixture mode");
  if (
    mode === "fixture" &&
    env.NODE_ENV === "production" &&
    env.LEARN_LOCAL_FIXTURE !== "1"
  )
    throw new Error(
      "Production requires explicit real mode; local fixture build needs the F launcher",
    );
  const origin = new URL(env.LEARN_ORIGIN ?? "http://127.0.0.1:3020");
  if (
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash ||
    origin.username ||
    origin.password
  )
    throw new Error("Invalid learn Origin");
  if (mode === "fixture") {
    if (!["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname))
      throw new Error("Fixture must stay on loopback");
    return {
      mode,
      origin: origin.origin,
      authOrigin: "https://fixture-auth.invalid",
      csrfSecret: "fixture-only-csrf-secret-not-for-real",
      ...(env.LEARN_TEST_CHECKOUT === "1" ? { testCheckout: true } : {}),
    };
  }
  if (
    !env.LEARN_AUTH_ORIGIN ||
    !env.LEARN_CSRF_SECRET ||
    env.LEARN_CSRF_SECRET.length < 32
  )
    throw new Error("Missing real auth configuration");
  const auth = new URL(env.LEARN_AUTH_ORIGIN);
  if (
    origin.protocol !== "https:" ||
    auth.protocol !== "https:" ||
    auth.pathname !== "/" ||
    auth.search ||
    auth.hash ||
    auth.username ||
    auth.password ||
    auth.hostname.endsWith(".invalid")
  )
    throw new Error("Invalid real auth Origin");
  return {
    mode,
    origin: origin.origin,
    authOrigin: auth.origin,
    csrfSecret: env.LEARN_CSRF_SECRET,
  };
}
export function cookie(request: Request, name: string) {
  return (
    request.headers
      .get("cookie")
      ?.split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(name + "="))
      ?.slice(name.length + 1) ?? ""
  );
}
export function safeReturnTo(value: string | null, config: AuthConfig) {
  const url = new URL(value ?? "/workspace", config.origin);
  if (
    url.origin !== config.origin ||
    url.username ||
    url.password ||
    (url.pathname !== "/workspace" &&
      !url.pathname.startsWith("/workspace/") &&
      url.pathname !== "/manage/courses" &&
      url.pathname !== "/manage/classes" &&
      url.pathname !== "/manage/enrollments" &&
      url.pathname !== "/manage/operations" &&
      url.pathname !== "/manage/reviews" &&
      url.pathname !== "/mentor/reviews" &&
      !/^\/manage\/courses\/[a-zA-Z0-9._-]+\/(?:file-reviews|study|prerequisites)$/.test(
        url.pathname,
      ) &&
      !/^\/teach\/classes\/[a-zA-Z0-9._-]+$/.test(url.pathname) &&
      !/^\/invitations\/[a-f0-9]{64}$/.test(url.pathname) &&
      !onlineCoursePathPattern.test(url.pathname) &&
      !(config.testCheckout && checkoutPathPattern.test(url.pathname)) &&
      !/^\/(learn|teach)\/courses\/[a-zA-Z0-9._-]+$/.test(url.pathname))
  )
    throw new AuthError("INVALID_RETURN_TO", 400);
  return url.toString();
}
export function createAuthAdapter(
  config: AuthConfig,
  transport: Transport,
  now = () => Date.now(),
) {
  async function send(request: Request, pathname: string, method = "GET") {
    try {
      return await transport(new URL(pathname, config.authOrigin).toString(), {
        method,
        headers: {
          cookie: request.headers.get("cookie") ?? "",
          "user-agent": request.headers.get("user-agent") ?? "",
          "accept-language": request.headers.get("accept-language") ?? "",
          ...(method === "POST"
            ? { origin: config.authOrigin, "content-type": "application/json" }
            : {}),
        },
        ...(method === "POST"
          ? { body: JSON.stringify({ returnTo: config.origin + "/" }) }
          : {}),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new AuthError("AUTH_UNAVAILABLE", 503);
    }
  }
  return {
    loginUrl(returnTo: string | null) {
      const url = new URL("/login", config.authOrigin);
      url.searchParams.set("returnTo", safeReturnTo(returnTo, config));
      return url.toString();
    },
    async session(request: Request): Promise<Principal | null> {
      const response = await send(request, "/api/auth/session");
      if (response.status === 401) return null;
      if (!response.ok) throw new AuthError("AUTH_UNAVAILABLE", 503);
      try {
        const body = (await response.json()) as {
          success: boolean;
          data: SharedAuthSessionSummary;
        };
        if (
          body.success !== true ||
          typeof body.data?.authenticated !== "boolean"
        )
          throw new Error();
        const data = body.data;
        if (!data.authenticated) return null;
        if (
          typeof data.userId !== "string" ||
          !data.userId ||
          typeof data.sessionId !== "string" ||
          !data.sessionId ||
          typeof data.expiresAt !== "string" ||
          !Number.isFinite(Date.parse(data.expiresAt))
        )
          throw new Error();
        if (Date.parse(data.expiresAt) <= now()) return null;
        return {
          userId: data.userId,
          sessionId: data.sessionId,
          displayName:
            typeof data.displayName === "string"
              ? data.displayName
              : "学习用户",
          expiresAt: data.expiresAt,
        };
      } catch {
        throw new AuthError("AUTH_UNAVAILABLE", 503);
      }
    },
    async logout(request: Request) {
      const response = await send(request, "/api/auth/logout", "POST");
      if (!response.ok) throw new AuthError("AUTH_UNAVAILABLE", 503);
      let body: { success?: boolean; data?: { redirectTo?: string } };
      try {
        body = await response.json();
      } catch {
        throw new AuthError("AUTH_UNAVAILABLE", 503);
      }
      if (body.success !== true) throw new AuthError("AUTH_UNAVAILABLE", 503);
      const headers = response.headers.getSetCookie();
      // Preserve the central cookie's Domain/HttpOnly/Secure semantics; never forward arbitrary headers.
      let redirectTo = "/";
      if (body.data?.redirectTo) {
        const url = new URL(body.data.redirectTo, config.authOrigin);
        if (
          url.origin === config.authOrigin &&
          url.pathname === "/frontchannel-logout"
        )
          redirectTo = url.toString();
      }
      return { cookies: headers, redirectTo };
    },
  };
}
export function csrfToken(sessionId: string, config: AuthConfig) {
  return createHmac("sha256", config.csrfSecret)
    .update(sessionId)
    .digest("hex");
}
export function checkWrite(
  request: Request,
  token: string,
  subject: string,
  config: AuthConfig,
) {
  const expected = csrfToken(subject, config);
  if (
    request.headers.get("origin") !== config.origin ||
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(expected))
  )
    throw new AuthError("CSRF_REJECTED", 403);
}
export function createFixtureAuthority(now = () => Date.now()) {
  const sessions = new Map<string, { userId: string; expires: number }>();
  const calls: string[] = [];
  return {
    calls,
    login(user = "fixture-learner") {
      const token = randomBytes(24).toString("hex");
      sessions.set(token, { userId: user, expires: now() + 3600000 });
      return token;
    },
    revoke(token: string) {
      sessions.delete(token);
    },
    transport: (async (url: string, init: RequestInit) => {
      const target = new URL(url);
      if (target.origin !== "https://fixture-auth.invalid")
        throw new Error("Fixture destination denied");
      calls.push((init.method ?? "GET") + " " + target.pathname);
      const token = cookie(
        new Request(url, { headers: init.headers }),
        "zr_xyz_session",
      );
      const session = sessions.get(token);
      if (target.pathname === "/api/auth/logout" && init.method === "POST") {
        sessions.delete(token);
        return Response.json(
          { success: true, data: {} },
          {
            headers: {
              "set-cookie":
                "zr_xyz_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
            },
          },
        );
      }
      if (target.pathname !== "/api/auth/session" || init.method !== "GET")
        throw new Error("Fixture operation denied");
      const data =
        session && session.expires > now()
          ? {
              authenticated: true,
              sessionId: token,
              userId: session.userId,
              displayName: "本地学习用户",
              expiresAt: new Date(session.expires).toISOString(),
              isAdmin: true,
              role: "admin",
            }
          : { authenticated: false, userId: null };
      return Response.json({ success: true, requestId: "fixture-auth", data });
    }) satisfies Transport,
  };
}
