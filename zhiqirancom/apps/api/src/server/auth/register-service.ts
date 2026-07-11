import { createHash } from "node:crypto";

import {
  createAuthAccount,
  createVerificationChallenge,
  getAuthAccountByUsernameOrPhone,
  getAuthPasswordCredentialByAccountId,
  getLatestPendingVerificationChallenge,
  incrementVerificationChallengeAttempt,
  markVerificationChallengeConsumed,
  markVerificationChallengeVerified,
  upsertAuthPasswordCredential,
} from "@zhiqiran/db/repositories";
import type { getAuthAccountById } from "@zhiqiran/db/repositories";
import {
  generateNumericVerificationCode,
  maskPhoneNumber,
  normalizePhoneNumber,
  normalizeUsername,
} from "@zhiqiran/auth/oauth";

import type { AppUserRole } from "#/lib/contracts/auth";
import { createSessionCookieHeader, readCookie } from "#/server/auth/cookies";
import { resolveSafeReturnTo } from "#/server/auth/redirect";
import { createStoredSession } from "#/server/auth/session-store";
import {
  createSessionToken,
  requireSessionSecret,
} from "#/server/auth/session-token";
import { getAppEnv } from "#/server/core/env";
import { AppError } from "#/server/core/errors";
import { recordAuditEvent } from "#/server/core/audit";

function hashSecret(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

const PASSWORD_ALGO = "sha256-dev-v1";

interface RegisteredAuthUser {
  userId: string;
  username: string;
  phone: string | null;
  passwordHash: string | null;
  displayName: string;
  email: string | null;
  role: AppUserRole;
}

export function validatePasswordComplexity(password: string) {
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  if (password.length < 8 || !hasLetter || !hasDigit) {
    throw new AppError({
      status: 400,
      code: "API_AUTH_PASSWORD_WEAK",
      message: "密码至少 8 位，且必须同时包含字母与数字。",
    });
  }
}

function mapAccountToRegisteredUser(input: {
  account: Awaited<ReturnType<typeof getAuthAccountById>>;
  passwordHash?: string | null;
}): RegisteredAuthUser | null {
  if (!input.account) {
    return null;
  }

  return {
    userId: input.account.id,
    username: input.account.username,
    phone: input.account.phone,
    passwordHash: input.passwordHash ?? null,
    displayName: input.account.displayName,
    email: input.account.email,
    role: "student",
  };
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export async function sendSmsVerificationCode(input: {
  phone: string;
  purpose: "register" | "login";
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const phone = normalizePhoneNumber(input.phone);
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
        code: "API_AUTH_SMS_SEND_COOLDOWN",
        message: "短信发送过于频繁，请稍后重试。",
      });
    }
  }

  const code = generateNumericVerificationCode(6);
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
      provider: "aliyun",
      requestHost: new URL(input.request.url).host,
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
      provider: "aliyun",
      simulated: true,
    },
  });

  return {
    phone,
    expiresAt: challenge.expiresAt,
    provider: "aliyun",
    simulatedCode: getAppEnv().NODE_ENV === "production" ? undefined : code,
  };
}

export async function verifySmsCode(input: {
  phone: string;
  purpose: "register" | "login";
  code: string;
  requestId: string;
}) {
  const env = getAppEnv();
  const phone = normalizePhoneNumber(input.phone);
  const challenge = await getLatestPendingVerificationChallenge({
    channel: "sms",
    target: phone,
    purpose: input.purpose,
  });

  if (!challenge || challenge.consumedAt) {
    throw new AppError({
      status: 400,
      code: "API_AUTH_SMS_CHALLENGE_NOT_FOUND",
      message: "短信验证码不存在或已失效。",
    });
  }

  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    throw new AppError({
      status: 400,
      code: "API_AUTH_SMS_CODE_EXPIRED",
      message: "短信验证码已过期，请重新获取。",
    });
  }

  if (challenge.attempts >= env.AUTH_SMS_MAX_ATTEMPTS) {
    throw new AppError({
      status: 429,
      code: "API_AUTH_SMS_CODE_TOO_MANY_ATTEMPTS",
      message: "短信验证码尝试次数过多，请稍后重试。",
    });
  }

  if (challenge.codeHash !== hashSecret(input.code)) {
    await incrementVerificationChallengeAttempt(challenge.id);
    throw new AppError({
      status: 400,
      code: "API_AUTH_SMS_CODE_INVALID",
      message: "短信验证码不正确。",
    });
  }

  const verifiedChallenge = await markVerificationChallengeVerified(
    challenge.id,
  );

  await recordAuditEvent({
    requestId: input.requestId,
    userId: null,
    bizModule: "auth",
    action: "sms.verify",
    payload: {
      phone: maskPhoneNumber(phone),
      purpose: input.purpose,
    },
  });

  return {
    challengeId: challenge.id,
    phone,
    verifiedAt: verifiedChallenge?.verifiedAt ?? new Date().toISOString(),
  };
}

export async function registerManualUser(input: {
  username: string;
  phone: string;
  password: string;
  smsCode: string;
  displayName?: string;
  returnTo?: string;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const username = normalizeUsername(input.username);
  const phone = normalizePhoneNumber(input.phone);
  validatePasswordComplexity(input.password);

  const verification = await verifySmsCode({
    phone,
    purpose: "register",
    code: input.smsCode,
    requestId: input.requestId,
  });

  const duplicatedUsername = await getAuthAccountByUsernameOrPhone({
    username,
  });
  if (duplicatedUsername) {
    throw new AppError({
      status: 409,
      code: "API_AUTH_USERNAME_TAKEN",
      message: "用户名已被占用。",
    });
  }

  const duplicatedPhone = await getAuthAccountByUsernameOrPhone({ phone });
  if (duplicatedPhone) {
    throw new AppError({
      status: 409,
      code: "API_AUTH_PHONE_TAKEN",
      message: "手机号已绑定其他账号。",
    });
  }

  let account: Awaited<ReturnType<typeof createAuthAccount>>;
  try {
    account = await createAuthAccount({
      username,
      phone,
      displayName: input.displayName?.trim() || username,
      registerSource: "manual",
      status: "active",
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError({
        status: 409,
        code: "API_AUTH_ACCOUNT_CONFLICT",
        message: "用户名或手机号已被占用。",
      });
    }

    throw error;
  }

  await upsertAuthPasswordCredential({
    accountId: account.id,
    passwordHash: hashSecret(input.password),
    passwordAlgo: PASSWORD_ALGO,
  });
  await markVerificationChallengeConsumed(verification.challengeId);

  const user = mapAccountToRegisteredUser({
    account,
    passwordHash: hashSecret(input.password),
  });
  if (!user) {
    throw new AppError({
      status: 500,
      code: "API_AUTH_ACCOUNT_CREATE_FAILED",
      message: "统一认证账号创建失败。",
    });
  }

  const storedSession = createStoredSession({
    userId: user.userId,
    username: user.username,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    authProvider: env.AUTH_PROVIDER,
  });
  const token = createSessionToken({
    sessionId: storedSession.sessionId,
    expiresAt: storedSession.expiresAt!,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: user.userId,
    bizModule: "auth",
    action: "register.manual",
    payload: {
      username: user.username,
      phone: user.phone ? maskPhoneNumber(user.phone) : null,
      originHost: new URL(input.request.url).host,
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

export async function findRegisteredUserByCredential(input: {
  credentialType: "username" | "phone";
  credential: string;
}) {
  const account =
    input.credentialType === "phone"
      ? await getAuthAccountByUsernameOrPhone({
          phone: normalizePhoneNumber(input.credential),
        })
      : await getAuthAccountByUsernameOrPhone({
          username: normalizeUsername(input.credential),
        });

  if (!account) {
    return null;
  }

  const credential = await getAuthPasswordCredentialByAccountId(account.id);
  return mapAccountToRegisteredUser({
    account,
    passwordHash: credential?.passwordHash ?? null,
  });
}

export async function verifyRegisteredPassword(input: {
  username: string;
  password: string;
}) {
  const user = await findRegisteredUserByCredential({
    credentialType: "username",
    credential: input.username,
  });
  if (!user) {
    return null;
  }

  if (user.passwordHash !== hashSecret(input.password)) {
    return null;
  }

  return user;
}

export function getCurrentSessionToken(request: Request) {
  return readCookie(request, getAppEnv().AUTH_COOKIE_NAME);
}
