import {
  buildServerLoginRedirectUrl,
  buildServerLogoutRedirectUrl,
  readServerAuthSession,
} from "@zhiqiran/auth/server";
import type { NormalizedAuthSession } from "@zhiqiran/auth/types";

type SiteAuthSession = NormalizedAuthSession;

export async function readAppSession(request: Request): Promise<SiteAuthSession> {
  return readServerAuthSession(request);
}

export function buildLoginRedirectUrl(
  request: Request,
  returnTo: string | null | undefined,
) {
  return buildServerLoginRedirectUrl(request, {
    fallbackPath: "/",
    returnTo,
  });
}

export function buildLogoutRedirectUrl(
  request: Request,
  returnTo: string | null | undefined,
) {
  return buildServerLogoutRedirectUrl(request, {
    fallbackPath: "/",
    returnTo,
  });
}
