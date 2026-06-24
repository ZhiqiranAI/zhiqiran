import "server-only";

import { cookies, headers } from "next/headers";

import type { CloudbaseAuthSessionPayload } from "./auth-client";
import { createCloudbaseAuthClient } from "./auth-client";
import { requireCloudbaseAuthConfig } from "./server-config";

function resolveRequestOrigin(headerStore: Awaited<ReturnType<typeof headers>>) {
  const host =
    headerStore.get("x-forwarded-host") ??
    headerStore.get("host") ??
    headerStore.get("x-real-host");

  if (!host) {
    throw new Error("无法解析当前请求域名，CloudBase 会话读取失败。");
  }

  const protocol = headerStore.get("x-forwarded-proto") ?? "https";
  return `${protocol}://${host}`;
}

function resolveSessionEndpoint(
  endpoint: string,
  headerStore: Awaited<ReturnType<typeof headers>>,
) {
  if (/^https?:\/\//.test(endpoint)) {
    return endpoint;
  }

  return new URL(endpoint, resolveRequestOrigin(headerStore)).toString();
}

function serializeRequestCookies(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  return cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

async function fetchServerAuthSession(
  endpoint: string,
): Promise<CloudbaseAuthSessionPayload> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const response = await fetch(resolveSessionEndpoint(endpoint, headerStore), {
    cache: "no-store",
    headers: {
      cookie: serializeRequestCookies(cookieStore),
    },
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error ?? "读取 CloudBase 服务端登录状态失败。");
  }

  return (await response.json()) as CloudbaseAuthSessionPayload;
}

export async function getCloudbaseServerAuthClient() {
  const config = requireCloudbaseAuthConfig();

  return createCloudbaseAuthClient(config, () =>
    fetchServerAuthSession(config.authSessionEndpoint),
  );
}
