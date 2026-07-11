import {
  consumeSsoAuthorizationCode,
  createSsoAuthorizationCode,
  createSsoRefreshToken,
  getAuthAccountById,
  getSsoAuthorizationCodeByCodeHash,
  getSsoOAuthClientByClientId,
  getSsoRefreshTokenByTokenHash,
  revokeSsoRefreshTokenByTokenHash,
} from "@zhiqiran/db/repositories";
import {
  createPrivateKey,
  createPublicKey,
  createSign,
  createVerify,
  generateKeyPairSync,
  randomBytes,
} from "node:crypto";

import { buildPkceCodeChallenge, hashOpaqueToken } from "@zhiqiran/auth/oauth";

import type { AppAuthSession } from "#/lib/contracts/auth";
import { readLocalAppSession } from "#/server/auth/identity";
import {
  hashOAuthClientSecret,
  parseOAuthClientSeedInputs,
} from "#/server/auth/oauth-clients";
import type { OAuthClientSeedInput } from "#/server/auth/oauth-clients";
import { resolveSafeReturnTo } from "#/server/auth/redirect";
import { logoutCurrentSession } from "#/server/auth/service";
import { recordAuditEvent } from "#/server/core/audit";
import {
  getAppEnv,
  getOAuthAuthorizeEndpoint,
  getOAuthEndSessionEndpoint,
  getOAuthIssuer,
  getOAuthJwksEndpoint,
  getOAuthTokenEndpoint,
  getOAuthUserInfoEndpoint,
  getPlatformLoginUrl,
} from "#/server/core/env";
import { AppError } from "#/server/core/errors";

interface OAuthResolvedClient {
  clientId: string;
  displayName: string;
  redirectUris: string[];
  allowedScopes: string[];
  firstParty: boolean;
  clientSecretHash: string | null;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
}

interface OAuthAccessTokenClaims {
  iss: string;
  sub: string;
  aud: string;
  exp: number;
  iat: number;
  scope: string;
  sid: string | null;
  preferred_username: string | null;
  email?: string | null;
  name: string;
  role: string | null;
}

const rsaKeyPair = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const privateKey = createPrivateKey(
  rsaKeyPair.privateKey.export({
    format: "pem",
    type: "pkcs1",
  }),
);
const publicKey = createPublicKey(
  rsaKeyPair.publicKey.export({
    format: "pem",
    type: "pkcs1",
  }),
);

function base64UrlEncode(value: Buffer | string) {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signJwt(payload: Record<string, unknown>) {
  const env = getAppEnv();
  const header = {
    alg: "RS256",
    typ: "JWT",
    kid: env.AUTH_OAUTH_JWT_KID,
  };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = createSign("RSA-SHA256")
    .update(signingInput)
    .end()
    .sign(privateKey, "base64url");
  return `${signingInput}.${signature}`;
}

function verifyJwt(token: string) {
  const [encodedHeader, encodedPayload, signature] = token.split(".");
  if (!encodedHeader || !encodedPayload || !signature) {
    return null;
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const isValid = createVerify("RSA-SHA256")
    .update(signingInput)
    .end()
    .verify(publicKey, signature, "base64url");

  if (!isValid) {
    return null;
  }

  try {
    const payload = JSON.parse(
      base64UrlDecode(encodedPayload),
    ) as OAuthAccessTokenClaims;
    if (payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function mapClientSeed(seed: OAuthClientSeedInput): OAuthResolvedClient {
  const env = getAppEnv();
  return {
    clientId: seed.clientId,
    displayName: seed.displayName,
    redirectUris: seed.redirectUris,
    allowedScopes: seed.allowedScopes,
    firstParty: seed.firstParty,
    clientSecretHash: hashOAuthClientSecret(seed.clientSecret),
    accessTokenTtlSeconds: env.AUTH_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
    refreshTokenTtlSeconds: env.AUTH_OAUTH_REFRESH_TOKEN_TTL_SECONDS,
  };
}

async function getOAuthClient(clientId: string) {
  const storedClient = await getSsoOAuthClientByClientId(clientId);
  if (storedClient) {
    return {
      clientId: storedClient.clientId,
      displayName: storedClient.displayName,
      redirectUris: storedClient.redirectUris,
      allowedScopes: storedClient.allowedScopes,
      firstParty: storedClient.firstParty,
      clientSecretHash: storedClient.clientSecretHash,
      accessTokenTtlSeconds: storedClient.accessTokenTtlSeconds,
      refreshTokenTtlSeconds: storedClient.refreshTokenTtlSeconds,
    } satisfies OAuthResolvedClient;
  }

  return (
    parseOAuthClientSeedInputs()
      .map(mapClientSeed)
      .find((client) => client.clientId === clientId) ?? null
  );
}

function validateScope(client: OAuthResolvedClient, scope: string) {
  const requested = scope
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (requested.length === 0) {
    return "openid profile";
  }

  const invalid = requested.find(
    (item) => !client.allowedScopes.includes(item),
  );
  if (invalid) {
    throw new AppError({
      status: 400,
      code: "API_OAUTH_SCOPE_INVALID",
      message: `客户端未注册 scope: ${invalid}`,
    });
  }

  return requested.join(" ");
}

function assertRedirectUri(client: OAuthResolvedClient, redirectUri: string) {
  if (!client.redirectUris.includes(redirectUri)) {
    throw new AppError({
      status: 400,
      code: "API_OAUTH_REDIRECT_URI_INVALID",
      message: "回调地址未注册。",
    });
  }
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function buildAccountSessionFromRecord(input: {
  account: Awaited<ReturnType<typeof getAuthAccountById>>;
  sessionId?: string | null;
  displayName?: string | null;
  email?: string | null;
  role?: string | null;
}): AppAuthSession {
  if (!input.account) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_ACCOUNT_NOT_FOUND",
      message: "统一认证账号不存在或已失效。",
    });
  }

  const normalizedRole =
    input.role === "student" ||
    input.role === "parent" ||
    input.role === "teacher" ||
    input.role === "admin"
      ? input.role
      : "student";

  return {
    sessionId: input.sessionId ?? null,
    authenticated: true,
    userId: input.account.id,
    username: input.account.username,
    email: input.email ?? input.account.email ?? null,
    role: normalizedRole,
    displayName: input.displayName ?? input.account.displayName,
    expiresAt: null,
    authProvider: getAppEnv().AUTH_PROVIDER,
    isAdmin: normalizedRole === "admin",
  };
}

async function createOAuthCodeRecord(input: {
  client: OAuthResolvedClient;
  redirectUri: string;
  scope: string;
  account: AppAuthSession;
  codeChallenge?: string | null;
  codeChallengeMethod?: string | null;
  nonce?: string | null;
}) {
  const env = getAppEnv();
  if (!input.account.userId || !isUuid(input.account.userId)) {
    throw new AppError({
      status: 400,
      code: "API_OAUTH_ACCOUNT_UNSUPPORTED",
      message: "当前会话尚未绑定可落库的统一认证账号。",
    });
  }

  const rawCode = randomBytes(32).toString("base64url");
  const codeHash = hashOpaqueToken(rawCode);
  const record = await createSsoAuthorizationCode({
    codeHash,
    clientId: input.client.clientId,
    accountId: input.account.userId,
    redirectUri: input.redirectUri,
    scope: input.scope,
    nonce: input.nonce ?? null,
    codeChallenge: input.codeChallenge ?? null,
    codeChallengeMethod: input.codeChallengeMethod ?? null,
    expiresAt: new Date(
      Date.now() + env.AUTH_OAUTH_CODE_TTL_SECONDS * 1000,
    ).toISOString(),
    metadata: {
      sessionId: input.account.sessionId,
      username: input.account.username,
      email: input.account.email,
      displayName: input.account.displayName,
      role: input.account.role,
    },
  });

  return {
    rawCode,
    record,
  };
}

async function issueOAuthTokens(input: {
  client: OAuthResolvedClient;
  scope: string;
  sessionId: string | null;
  account: AppAuthSession;
  nonce?: string | null;
  rotatedFromTokenId?: string | null;
}) {
  if (!input.account.userId) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_REQUIRED",
      message: "当前会话无有效用户标识。",
    });
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const accessExpiresAt = issuedAt + input.client.accessTokenTtlSeconds;
  const idTokenExpiresAt = accessExpiresAt;
  const issuer = getOAuthIssuer();
  const accessClaims: OAuthAccessTokenClaims = {
    iss: issuer,
    sub: input.account.userId,
    aud: input.client.clientId,
    exp: accessExpiresAt,
    iat: issuedAt,
    scope: input.scope,
    sid: input.sessionId,
    preferred_username: input.account.username,
    email: input.account.email ?? null,
    name: input.account.displayName,
    role: input.account.role,
  };
  const accessToken = signJwt(
    accessClaims as unknown as Record<string, unknown>,
  );
  const idToken = signJwt({
    ...accessClaims,
    aud: input.client.clientId,
    exp: idTokenExpiresAt,
    nonce: input.nonce ?? null,
  });

  const refreshRaw = randomBytes(48).toString("base64url");
  await createSsoRefreshToken({
    tokenHash: hashOpaqueToken(refreshRaw),
    clientId: input.client.clientId,
    accountId: input.account.userId,
    sessionId: input.sessionId,
    scope: input.scope,
    expiresAt: new Date(
      Date.now() + input.client.refreshTokenTtlSeconds * 1000,
    ).toISOString(),
    rotatedFromTokenId: input.rotatedFromTokenId ?? null,
    metadata: {
      username: input.account.username,
      email: input.account.email,
      displayName: input.account.displayName,
      role: input.account.role,
    },
  });

  return {
    accessToken,
    idToken,
    refreshToken: refreshRaw,
    expiresIn: input.client.accessTokenTtlSeconds,
    tokenType: "Bearer",
    scope: input.scope,
  };
}

export function getOAuthDiscoveryMetadata() {
  const issuer = getOAuthIssuer();
  return {
    issuer,
    authorization_endpoint: getOAuthAuthorizeEndpoint(),
    token_endpoint: getOAuthTokenEndpoint(),
    userinfo_endpoint: getOAuthUserInfoEndpoint(),
    jwks_uri: getOAuthJwksEndpoint(),
    end_session_endpoint: getOAuthEndSessionEndpoint(),
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    scopes_supported: ["openid", "profile", "email", "offline_access"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256"],
    token_endpoint_auth_methods_supported: [
      "client_secret_post",
      "client_secret_basic",
      "none",
    ],
    code_challenge_methods_supported: ["S256"],
  };
}

export function getOAuthJwks() {
  const env = getAppEnv();
  const jwk = publicKey.export({ format: "jwk" }) as JsonWebKey;
  return {
    keys: [
      {
        ...jwk,
        alg: "RS256",
        use: "sig",
        kid: env.AUTH_OAUTH_JWT_KID,
      },
    ],
  };
}

export async function beginOAuthAuthorize(input: {
  request: Request;
  requestId: string;
  clientId: string;
  redirectUri: string;
  scope?: string;
  state?: string;
  nonce?: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
}) {
  const session = await readLocalAppSession(input.request);
  const client = await getOAuthClient(input.clientId);
  if (!client) {
    throw new AppError({
      status: 400,
      code: "API_OAUTH_CLIENT_INVALID",
      message: "未识别的 OAuth 客户端。",
    });
  }

  assertRedirectUri(client, input.redirectUri);
  const scope = validateScope(client, input.scope ?? "openid profile");

  if (!session?.authenticated || !session.userId) {
    const loginUrl = new URL(getPlatformLoginUrl());
    loginUrl.searchParams.set("returnTo", input.request.url);
    return {
      type: "login_redirect" as const,
      redirectTo: loginUrl.toString(),
    };
  }

  const { rawCode, record } = await createOAuthCodeRecord({
    client,
    redirectUri: input.redirectUri,
    scope,
    account: session,
    codeChallenge: input.codeChallenge,
    codeChallengeMethod: input.codeChallengeMethod,
    nonce: input.nonce,
  });
  const redirect = new URL(input.redirectUri);
  redirect.searchParams.set("code", rawCode);
  if (input.state) {
    redirect.searchParams.set("state", input.state);
  }

  await recordAuditEvent({
    requestId: input.requestId,
    userId: session.userId,
    bizModule: "oauth",
    action: "authorize",
    payload: {
      clientId: client.clientId,
      authorizationCodeId: record.id,
      originHost: new URL(input.request.url).host,
    },
  });

  return {
    type: "authorization_code" as const,
    redirectTo: redirect.toString(),
  };
}

function assertClientSecret(
  client: OAuthResolvedClient,
  clientSecret?: string,
) {
  if (!client.clientSecretHash) {
    return;
  }

  if (hashOAuthClientSecret(clientSecret) !== client.clientSecretHash) {
    throw new AppError({
      status: 401,
      code: "API_OAUTH_CLIENT_SECRET_INVALID",
      message: "客户端密钥不正确。",
    });
  }
}

export async function exchangeOAuthToken(input: {
  requestId: string;
  grantType: string;
  code?: string;
  codeVerifier?: string;
  redirectUri?: string;
  refreshToken?: string;
  clientId: string;
  clientSecret?: string;
}) {
  const client = await getOAuthClient(input.clientId);
  if (!client) {
    throw new AppError({
      status: 400,
      code: "API_OAUTH_CLIENT_INVALID",
      message: "未识别的 OAuth 客户端。",
    });
  }

  assertClientSecret(client, input.clientSecret);

  if (input.grantType === "authorization_code") {
    if (!input.code || !input.redirectUri) {
      throw new AppError({
        status: 400,
        code: "API_OAUTH_CODE_REQUIRED",
        message: "授权码交换缺少必要参数。",
      });
    }

    const codeHash = hashOpaqueToken(input.code);
    const record = await getSsoAuthorizationCodeByCodeHash(codeHash);
    if (
      !record ||
      record.consumedAt ||
      new Date(record.expiresAt).getTime() <= Date.now()
    ) {
      throw new AppError({
        status: 401,
        code: "API_OAUTH_CODE_INVALID",
        message: "授权码不存在、已使用或已过期。",
      });
    }

    if (
      record.clientId !== client.clientId ||
      record.redirectUri !== input.redirectUri
    ) {
      throw new AppError({
        status: 401,
        code: "API_OAUTH_CODE_BINDING_INVALID",
        message: "授权码绑定的客户端或回调地址不匹配。",
      });
    }

    if (record.codeChallenge) {
      const calculated = buildPkceCodeChallenge(input.codeVerifier ?? "");
      if (calculated !== record.codeChallenge) {
        throw new AppError({
          status: 401,
          code: "API_OAUTH_PKCE_INVALID",
          message: "PKCE 校验失败。",
        });
      }
    }

    const consumedRecord = await consumeSsoAuthorizationCode(codeHash);
    if (!consumedRecord) {
      throw new AppError({
        status: 401,
        code: "API_OAUTH_CODE_INVALID",
        message: "授权码不存在、已使用或已过期。",
      });
    }

    const account = await getAuthAccountById(record.accountId);
    const accountSession = buildAccountSessionFromRecord({
      account,
      sessionId:
        typeof record.metadata.sessionId === "string"
          ? record.metadata.sessionId
          : null,
      displayName:
        typeof record.metadata.displayName === "string"
          ? record.metadata.displayName
          : null,
      email:
        typeof record.metadata.email === "string"
          ? record.metadata.email
          : null,
      role:
        typeof record.metadata.role === "string" ? record.metadata.role : null,
    });

    await recordAuditEvent({
      requestId: input.requestId,
      userId: accountSession.userId,
      bizModule: "oauth",
      action: "token.exchange",
      payload: {
        clientId: client.clientId,
        grantType: input.grantType,
      },
    });

    return issueOAuthTokens({
      client,
      scope: record.scope,
      sessionId: accountSession.sessionId,
      account: accountSession,
      nonce: consumedRecord.nonce,
    });
  }

  if (input.grantType === "refresh_token") {
    if (!input.refreshToken) {
      throw new AppError({
        status: 400,
        code: "API_OAUTH_REFRESH_TOKEN_REQUIRED",
        message: "刷新令牌不能为空。",
      });
    }

    const tokenHash = hashOpaqueToken(input.refreshToken);
    const record = await getSsoRefreshTokenByTokenHash(tokenHash);
    if (
      !record ||
      record.revokedAt ||
      new Date(record.expiresAt).getTime() <= Date.now()
    ) {
      throw new AppError({
        status: 401,
        code: "API_OAUTH_REFRESH_TOKEN_INVALID",
        message: "刷新令牌不存在、已吊销或已过期。",
      });
    }

    if (record.clientId !== client.clientId) {
      throw new AppError({
        status: 401,
        code: "API_OAUTH_REFRESH_TOKEN_BINDING_INVALID",
        message: "刷新令牌不属于当前客户端。",
      });
    }

    await revokeSsoRefreshTokenByTokenHash(tokenHash);
    const account = await getAuthAccountById(record.accountId);
    const accountSession = buildAccountSessionFromRecord({
      account,
      sessionId: record.sessionId,
      displayName:
        typeof record.metadata.displayName === "string"
          ? record.metadata.displayName
          : null,
      email:
        typeof record.metadata.email === "string"
          ? record.metadata.email
          : null,
      role:
        typeof record.metadata.role === "string" ? record.metadata.role : null,
    });

    await recordAuditEvent({
      requestId: input.requestId,
      userId: accountSession.userId,
      bizModule: "oauth",
      action: "token.refresh",
      payload: {
        clientId: client.clientId,
        grantType: input.grantType,
      },
    });

    return issueOAuthTokens({
      client,
      scope: record.scope,
      sessionId: accountSession.sessionId,
      account: accountSession,
      rotatedFromTokenId: record.id,
    });
  }

  throw new AppError({
    status: 400,
    code: "API_OAUTH_GRANT_UNSUPPORTED",
    message: "当前仅支持 authorization_code 与 refresh_token。",
  });
}

export function resolveOAuthUserInfo(authorizationHeader: string | null) {
  const token = authorizationHeader?.replace(/^Bearer\s+/i, "");
  if (!token) {
    throw new AppError({
      status: 401,
      code: "API_OAUTH_BEARER_REQUIRED",
      message: "缺少 Bearer access token。",
    });
  }

  const claims = verifyJwt(token);
  if (!claims) {
    throw new AppError({
      status: 401,
      code: "API_OAUTH_ACCESS_TOKEN_INVALID",
      message: "access token 无效或已过期。",
    });
  }

  return {
    sub: claims.sub,
    preferred_username: claims.preferred_username,
    email: claims.email ?? null,
    name: claims.name,
    role: claims.role,
    sid: claims.sid,
    scope: claims.scope,
  };
}

export async function introspectOAuthToken(token: string) {
  const claims = verifyJwt(token);
  if (claims) {
    return {
      active: true,
      iss: claims.iss,
      sub: claims.sub,
      aud: claims.aud,
      exp: claims.exp,
      iat: claims.iat,
      scope: claims.scope,
      sid: claims.sid,
      preferred_username: claims.preferred_username,
    };
  }

  const refresh = await getSsoRefreshTokenByTokenHash(hashOpaqueToken(token));
  if (
    !refresh ||
    refresh.revokedAt ||
    new Date(refresh.expiresAt).getTime() <= Date.now()
  ) {
    return { active: false };
  }

  return {
    active: true,
    token_type: "refresh_token",
    client_id: refresh.clientId,
    sub: refresh.accountId,
    exp: Math.floor(new Date(refresh.expiresAt).getTime() / 1000),
    scope: refresh.scope,
    sid: refresh.sessionId,
  };
}

export async function revokeOAuthToken(input: {
  token: string;
  requestId: string;
}) {
  const refresh = await revokeSsoRefreshTokenByTokenHash(
    hashOpaqueToken(input.token),
  );

  await recordAuditEvent({
    requestId: input.requestId,
    userId: refresh?.accountId ?? null,
    bizModule: "oauth",
    action: "token.revoke",
    payload: {
      tokenType: refresh ? "refresh_token" : "access_token",
    },
  });

  return { revoked: true };
}

export async function endOAuthSession(input: {
  request: Request;
  requestId: string;
  returnTo?: string;
}) {
  const result = await logoutCurrentSession({
    request: input.request,
    requestId: input.requestId,
    returnTo: input.returnTo,
  });

  return {
    ...result,
    redirectTo: resolveSafeReturnTo(
      input.request,
      input.returnTo,
      result.redirectTo,
    ),
  };
}
