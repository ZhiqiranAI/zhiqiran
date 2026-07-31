import type {
  ApiSuccessEnvelope,
  SharedAuthSessionSummary,
} from "./contracts";
import {
  AUTH_DEFAULT_FORGOT_PASSWORD_PATH,
  AUTH_DEFAULT_FRONTCHANNEL_FANOUT_PATH,
  AUTH_DEFAULT_LOGIN_PATH,
  AUTH_DEFAULT_REGISTER_PATH,
  AUTH_DEFAULT_SESSION_ENDPOINT,
  AUTH_FRONTCHANNEL_LOGOUT_PATH,
} from "./constants";

function getFallbackOrigin(returnTo: string) {
  try {
    return new URL(returnTo).origin;
  } catch {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }

    return "https://www.zhiqiran.xyz";
  }
}

export function resolveAuthEntryUrl(
  explicitUrl: string | undefined,
  authBaseUrl: string | undefined | null,
  fallbackPath: string,
) {
  const normalizedExplicitUrl = explicitUrl?.trim();
  if (normalizedExplicitUrl) {
    return normalizedExplicitUrl;
  }

  const normalizedBaseUrl = authBaseUrl?.trim();
  if (normalizedBaseUrl) {
    return new URL(fallbackPath, normalizedBaseUrl).toString();
  }

  return fallbackPath;
}

export function buildAuthEntryRedirectUrl(
  returnTo: string,
  entryUrl: string,
) {
  const targetUrl = new URL(entryUrl, getFallbackOrigin(returnTo));
  targetUrl.searchParams.set("returnTo", returnTo);
  return targetUrl.toString();
}

export function buildLoginRedirectUrl(
  returnTo: string,
  authLoginUrl = AUTH_DEFAULT_LOGIN_PATH,
) {
  return buildAuthEntryRedirectUrl(returnTo, authLoginUrl);
}

export function buildRegisterRedirectUrl(
  returnTo: string,
  authRegisterUrl = AUTH_DEFAULT_REGISTER_PATH,
) {
  return buildAuthEntryRedirectUrl(returnTo, authRegisterUrl);
}

export function buildForgotPasswordRedirectUrl(
  returnTo: string,
  authForgotPasswordUrl = AUTH_DEFAULT_FORGOT_PASSWORD_PATH,
) {
  return buildAuthEntryRedirectUrl(returnTo, authForgotPasswordUrl);
}

export async function fetchAuthSessionWithRequestForwarding(
  request: Request,
  input: {
    authApiBaseUrl: string | null;
    authSessionEndpoint?: string;
  },
): Promise<SharedAuthSessionSummary | null> {
  if (!input.authApiBaseUrl) {
    return null;
  }

  const sessionUrl = new URL(
    input.authSessionEndpoint ?? AUTH_DEFAULT_SESSION_ENDPOINT,
    input.authApiBaseUrl,
  ).toString();

  const headers = new Headers();
  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    headers.set("cookie", cookieHeader);
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    headers.set("x-forwarded-for", forwardedFor);
  }

  const userAgent = request.headers.get("user-agent");
  if (userAgent) {
    headers.set("user-agent", userAgent);
  }

  const response = await fetch(sessionUrl, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("读取统一认证中心会话失败。");
  }

  const envelope =
    (await response.json()) as ApiSuccessEnvelope<SharedAuthSessionSummary>;
  return envelope.data;
}

export function buildFrontchannelLogoutRelayUrl(
  targetOrigin: string,
  path = AUTH_FRONTCHANNEL_LOGOUT_PATH,
) {
  return new URL(path, targetOrigin).toString();
}

export function buildFrontchannelFanoutRedirectUrl(input: {
  authBaseUrl?: string | null;
  returnTo: string;
  relayUrls: readonly string[];
  fanoutPath?: string;
}) {
  const fanoutUrl = new URL(
    input.fanoutPath ?? AUTH_DEFAULT_FRONTCHANNEL_FANOUT_PATH,
    input.authBaseUrl ?? getFallbackOrigin(input.returnTo),
  );
  fanoutUrl.searchParams.set("returnTo", input.returnTo);
  for (const relayUrl of input.relayUrls) {
    fanoutUrl.searchParams.append("relay", relayUrl);
  }
  return fanoutUrl.toString();
}
