import { hashOpaqueToken } from "@zhiqiran/auth/oauth";

import { getAppEnv } from "#/server/core/env";

export interface OAuthClientSeedInput {
  clientId: string;
  displayName: string;
  redirectUris: string[];
  allowedScopes: string[];
  firstParty: boolean;
  clientSecret: string | null;
}

export function hashOAuthClientSecret(clientSecret: string | null | undefined) {
  return clientSecret ? hashOpaqueToken(clientSecret) : null;
}

export function getDefaultOAuthClientSeedInputs(): OAuthClientSeedInput[] {
  const env = getAppEnv();
  return [
    {
      clientId: "zr-ai-gateway",
      displayName: "Zhiqiran AI Gateway",
      redirectUris: [
        "https://auth.zhiqiran.ai/callback",
        "http://localhost:3010/callback",
      ],
      allowedScopes: ["openid", "profile", "email", "offline_access"],
      firstParty: true,
      clientSecret: env.AUTH_SESSION_SECRET,
    },
    {
      clientId: "zr-www-com",
      displayName: "Zhiqiran COM WWW",
      redirectUris: [
        "https://www.zhiqiranai.com/callback",
        "http://localhost:3011/callback",
      ],
      allowedScopes: ["openid", "profile", "email", "offline_access"],
      firstParty: true,
      clientSecret: env.AUTH_SESSION_SECRET,
    },
  ];
}

export function parseOAuthClientSeedInputs() {
  const env = getAppEnv();
  const defaults = getDefaultOAuthClientSeedInputs();
  if (!env.AUTH_OAUTH_CLIENTS_JSON) {
    return defaults;
  }

  try {
    const parsed = JSON.parse(
      env.AUTH_OAUTH_CLIENTS_JSON,
    ) as OAuthClientSeedInput[];
    return parsed.length > 0 ? parsed : defaults;
  } catch {
    return defaults;
  }
}
