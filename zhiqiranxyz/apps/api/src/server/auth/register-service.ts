import { createHash } from "node:crypto";

import {
  AUTH_ERROR_CODES,
  type AuthSmsScene,
} from "@zhiqiranxyz/core";

import { createSessionCookieHeader } from "@/server/auth/cookies";
import { createPasswordHash, validatePasswordComplexity, verifyPasswordHash } from "@/server/auth/password";
import { createUserProfile } from "@/server/auth/profile-store";
import { resolveSafeReturnTo } from "@/server/auth/redirect";
import {
  assertSmsSendWithinRateLimit,
  buildSessionSecurityMetadata,
} from "@/server/auth/security";
import { createStoredSession, revokeStoredSessionsByUserId } from "@/server/auth/session-store";
import { createSessionToken, requireSessionSecret } from "@/server/auth/session-token";
import { recordAuditEvent } from "@/server/core/audit";
import { getAppEnv } from "@/server/core/env";
import { AppError } from "@/server/core/errors";
import { buildRequestSecurityContext } from "@/server/core/request-context";

async function loadDbRepositories() {
  return import("@zhiqiran/db/repositories");
}

async function loadRelationalServer() {
  return import("@zhiqiran/platform/relational-server");
}

async function loadAuthOAuth() {
  return import("@zhiqiran/auth/oauth");
}

async function loadSmsService() {
  return import("@/server/auth/sms-service");
}

function hashSecret(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function buildInternalUsername(phone: string) {
  return `u_${phone}`;
}

function buildDefaultDisplayName(phone: string) {
  return `知其然用户${phone.slice(-4)}`;
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

async function bindAccountProfile(accountId: string, profileId: string) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const result = await client
    .from("auth_accounts")
    .update({
      profile_id: profileId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", accountId)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "auth_accounts",
  });
}

async function ensureAccountProfile(input: {
  accountId: string;
  profileId: string | null;
  username: string;
  email: string | null;
  phone: string | null;
  displayName: string;
}) {
  if (input.profileId) {
    return input.profileId;
  }

  const profile = await createUserProfile({
    username: input.username,
    email: input.email,
    phone: input.phone,
    displayName: input.displayName,
  });
  await bindAccountProfile(input.accountId, profile.id);
  return profile.id;
}

export interface RegisteredAuthUser {
  accountId: string;
  userId: string;
  username: string;
  phone: string | null;
  passwordHash: string | null;
  displayName: string;
  email: string | null;
  role: "student";
}

interface AuthAccountRecord {
  id: string;
  username: string;
  phone: string | null;
  displayName: string;
  email: string | null;
  profileId: string | null;
}

function mapAccountToRegisteredUser(input: {
  account: AuthAccountRecord | null;
  profileId: string;
  passwordHash?: string | null;
}): RegisteredAuthUser | null {
  if (!input.account) {
    return null;
  }

  return {
    accountId: input.account.id,
    userId: input.profileId,
    username: input.account.username,
    phone: input.account.phone,
    passwordHash: input.passwordHash ?? null,
    displayName: input.account.displayName,
    email: input.account.email,
    role: "student",
  };
}

export async function sendSmsVerificationCode(input: {
  phone: string;
  purpose: AuthSmsScene;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const {
    createVerificationChallenge,
    getAuthAccountByUsernameOrPhone,
    getLatestPendingVerificationChallenge,
  } = await loadDbRepositories();
  const { generateNumericVerificationCode, maskPhoneNumber, normalizePhoneNumber } =
    await loadAuthOAuth();
  const { sendVerificationCodeBySms } = await loadSmsService();
  const phone = normalizePhoneNumber(input.phone);
  const requestContext = buildRequestSecurityContext(input.request);

  if (input.purpose === "reset_password") {
    const account = await getAuthAccountByUsernameOrPhone({ phone });
    if (!account) {
      throw new AppError({
        status: 404,
        code: AUTH_ERROR_CODES.phoneNotFound,
        message: "当前手机号尚未注册。",
      });
    }
  }

  await assertSmsSendWithinRateLimit({
    phone,
    purpose: input.purpose,
    context: requestContext,
  });

  const existingChallenge = await getLatestPendingVerificationChallenge({
    channel: "sms",
    target: phone,
    purpose: input.purpose,
  });

  if (existingChallenge) {
    const sentAt = new Date(existingChallenge.createdAt).getTime();
    const cooldownUntil = sentAt + env.AUTH_SMS_SEND_COOLDOWN_SECONDS * 1000;
    if (cooldownUntil > Date.now()) {
      throw new AppError({
        status: 429,
        code: AUTH_ERROR_CODES.smsSendCooldown,
        message: "短信发送过于频繁，请稍后重试。",
      });
    }
  }

  const code = generateNumericVerificationCode(6);
  const smsResult = await sendVerificationCodeBySms({
    scene: input.purpose,
    phone,
    code,
  });

  const challenge = await createVerificationChallenge({
    channel: "sms",
    target: phone,
    purpose: input.purpose,
    codeHash: hashSecret(code),
    expiresAt: new Date(
      Date.now() + env.AUTH_SMS_CODE_TTL_SECONDS * 1000,
    ).toISOString(),
    maxAttempts: env.AUTH_SMS_MAX_ATTEMPTS,
    metadata: {
      provider: smsResult.provider,
      providerRequestId: smsResult.providerRequestId,
      simulated: smsResult.simulated,
      requestHost: new URL(input.request.url).host,
      requestIpHash: requestContext.requestIpHash,
      requestIpPrefix: requestContext.requestIpPrefix,
      deviceId: requestContext.deviceId,
      userAgentHash: requestContext.userAgentHash,
    },
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: null,
    bizModule: "auth",
    action: "sms.send",
    payload: {
      phone: maskPhoneNumber(phone),
      purpose: input.purpose,
      provider: smsResult.provider,
      providerRequestId: smsResult.providerRequestId,
      simulated: smsResult.simulated,
      challengeId: challenge.id,
      requestIp: requestContext.maskedIp,
      deviceId: requestContext.deviceId,
    },
  });

  return {
    phone,
    expiresAt: challenge.expiresAt,
    provider: smsResult.provider,
    providerRequestId: smsResult.providerRequestId,
    simulated: smsResult.simulated,
    simulatedCode: env.NODE_ENV === "production" ? undefined : code,
  };
}

export async function verifySmsCode(input: {
  phone: string;
  purpose: AuthSmsScene;
  code: string;
  requestId: string;
}) {
  const env = getAppEnv();
  const {
    getLatestPendingVerificationChallenge,
    incrementVerificationChallengeAttempt,
    markVerificationChallengeVerified,
  } = await loadDbRepositories();
  const { maskPhoneNumber, normalizePhoneNumber } = await loadAuthOAuth();
  const phone = normalizePhoneNumber(input.phone);
  const challenge = await getLatestPendingVerificationChallenge({
    channel: "sms",
    target: phone,
    purpose: input.purpose,
  });

  if (!challenge || challenge.consumedAt) {
    throw new AppError({
      status: 400,
      code: AUTH_ERROR_CODES.smsChallengeNotFound,
      message: "短信验证码不存在或已失效。",
    });
  }

  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    throw new AppError({
      status: 400,
      code: AUTH_ERROR_CODES.smsCodeExpired,
      message: "短信验证码已过期，请重新获取。",
    });
  }

  if (challenge.attempts >= env.AUTH_SMS_MAX_ATTEMPTS) {
    throw new AppError({
      status: 429,
      code: AUTH_ERROR_CODES.smsCodeTooManyAttempts,
      message: "短信验证码尝试次数过多，请稍后重试。",
    });
  }

  if (challenge.codeHash !== hashSecret(input.code)) {
    await incrementVerificationChallengeAttempt(challenge.id);
    throw new AppError({
      status: 400,
      code: AUTH_ERROR_CODES.smsCodeInvalid,
      message: "短信验证码不正确。",
    });
  }

  const verifiedChallenge = await markVerificationChallengeVerified(challenge.id);
  await recordAuditEvent({
    requestId: input.requestId,
    userId: null,
    bizModule: "auth",
    action: "sms.verify",
    payload: {
      phone: maskPhoneNumber(phone),
      purpose: input.purpose,
      challengeId: challenge.id,
    },
  });

  return {
    challengeId: challenge.id,
    phone,
    verifiedAt: verifiedChallenge?.verifiedAt ?? new Date().toISOString(),
  };
}

export async function registerManualUser(input: {
  phone: string;
  password: string;
  smsCode: string;
  displayName?: string;
  returnTo?: string;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const {
    createAuthAccount,
    getAuthAccountByUsernameOrPhone,
    markVerificationChallengeConsumed,
    upsertAuthPasswordCredential,
  } = await loadDbRepositories();
  const { maskPhoneNumber, normalizePhoneNumber } = await loadAuthOAuth();
  const phone = normalizePhoneNumber(input.phone);
  validatePasswordComplexity(input.password);
  const requestContext = buildRequestSecurityContext(input.request);

  const verification = await verifySmsCode({
    phone,
    purpose: "register",
    code: input.smsCode,
    requestId: input.requestId,
  });

  const duplicatedPhone = await getAuthAccountByUsernameOrPhone({ phone });
  if (duplicatedPhone) {
    throw new AppError({
      status: 409,
      code: AUTH_ERROR_CODES.phoneTaken,
      message: "手机号已绑定其他账号。",
    });
  }

  const username = buildInternalUsername(phone);
  const displayName = input.displayName?.trim() || buildDefaultDisplayName(phone);
  const profile = await createUserProfile({
    username,
    phone,
    displayName,
  });

  let account: AuthAccountRecord & {
    email: string | null;
    registerSource: string | null;
  };
  try {
    account = await createAuthAccount({
      username,
      phone,
      displayName,
      registerSource: "manual",
      status: "active",
      profileId: profile.id,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError({
        status: 409,
        code: AUTH_ERROR_CODES.accountConflict,
        message: "手机号已被注册。",
      });
    }

    throw error;
  }

  const passwordRecord = createPasswordHash(input.password);
  await upsertAuthPasswordCredential({
    accountId: account.id,
    passwordHash: passwordRecord.passwordHash,
    passwordAlgo: passwordRecord.passwordAlgo,
  });
  await markVerificationChallengeConsumed(verification.challengeId);

  const storedSession = await createStoredSession({
    userId: profile.id,
    username: account.username,
    email: account.email,
    role: "student",
    displayName: account.displayName,
    authProvider: env.AUTH_PROVIDER,
    metadata: {
      accountId: account.id,
      registerSource: account.registerSource,
      ...buildSessionSecurityMetadata(requestContext),
    },
  });
  const token = createSessionToken({
    sessionId: storedSession.sessionId!,
    expiresAt: storedSession.expiresAt!,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: profile.id,
    bizModule: "auth",
    action: "register.manual",
    payload: {
      accountId: account.id,
      phone: maskPhoneNumber(phone),
      originHost: new URL(input.request.url).host,
      requestIp: requestContext.maskedIp,
      deviceId: requestContext.deviceId,
    },
  });

  return {
    session: storedSession,
    redirectTo: resolveSafeReturnTo(input.request, input.returnTo),
    setCookieHeader: createSessionCookieHeader(
      input.request,
      token,
      storedSession.expiresAt!,
    ),
  };
}

export async function findRegisteredUserByPhone(phoneInput: string) {
  const { getAuthAccountByUsernameOrPhone, getAuthPasswordCredentialByAccountId } =
    await loadDbRepositories();
  const { normalizePhoneNumber } = await loadAuthOAuth();
  const phone = normalizePhoneNumber(phoneInput);
  const account = await getAuthAccountByUsernameOrPhone({ phone });
  if (!account) {
    return null;
  }

  const profileId = await ensureAccountProfile({
    accountId: account.id,
    profileId: account.profileId,
    username: account.username,
    email: account.email,
    phone: account.phone,
    displayName: account.displayName,
  });
  const credential = await getAuthPasswordCredentialByAccountId(account.id);

  return mapAccountToRegisteredUser({
    account,
    profileId,
    passwordHash: credential?.passwordHash ?? null,
  });
}

export async function verifyRegisteredPassword(input: {
  phone: string;
  password: string;
}) {
  const user = await findRegisteredUserByPhone(input.phone);
  if (!user || !user.passwordHash) {
    return null;
  }

  if (!verifyPasswordHash(input.password, user.passwordHash)) {
    return null;
  }

  return user;
}

export async function resetPasswordWithSmsCode(input: {
  phone: string;
  smsCode: string;
  newPassword: string;
  request: Request;
  requestId: string;
}) {
  const { markVerificationChallengeConsumed, upsertAuthPasswordCredential } =
    await loadDbRepositories();
  const { maskPhoneNumber, normalizePhoneNumber } = await loadAuthOAuth();
  const phone = normalizePhoneNumber(input.phone);
  validatePasswordComplexity(input.newPassword);
  const requestContext = buildRequestSecurityContext(input.request);

  const user = await findRegisteredUserByPhone(phone);
  if (!user) {
    throw new AppError({
      status: 404,
      code: AUTH_ERROR_CODES.phoneNotFound,
      message: "当前手机号尚未注册。",
    });
  }

  const verification = await verifySmsCode({
    phone,
    purpose: "reset_password",
    code: input.smsCode,
    requestId: input.requestId,
  });

  if (user.passwordHash && verifyPasswordHash(input.newPassword, user.passwordHash)) {
    throw new AppError({
      status: 400,
      code: AUTH_ERROR_CODES.passwordReused,
      message: "新密码不能与当前密码相同。",
    });
  }

  const passwordRecord = createPasswordHash(input.newPassword);
  await upsertAuthPasswordCredential({
    accountId: user.accountId,
    passwordHash: passwordRecord.passwordHash,
    passwordAlgo: passwordRecord.passwordAlgo,
  });

  await markVerificationChallengeConsumed(verification.challengeId);

  await revokeStoredSessionsByUserId(user.userId);

  await recordAuditEvent({
    requestId: input.requestId,
    userId: user.userId,
    bizModule: "auth",
    action: "password.reset",
    payload: {
      accountId: user.accountId,
      phone: maskPhoneNumber(phone),
      originHost: new URL(input.request.url).host,
      requestIp: requestContext.maskedIp,
      deviceId: requestContext.deviceId,
    },
  });

  return {
    ok: true as const,
    redirectTo: resolveSafeReturnTo(input.request, undefined, "/login"),
  };
}
