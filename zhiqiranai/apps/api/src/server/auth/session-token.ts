import { createHmac, timingSafeEqual } from "node:crypto";

import { AppError } from "#/server/core/errors";

interface SessionTokenPayload {
  sid: string;
  exp: string;
}

function base64urlEncode(input: string) {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64urlDecode(input: string) {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(encodedPayload: string, secret: string) {
  return createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(input: {
  sessionId: string;
  expiresAt: string;
  secret: string;
}) {
  const payload: SessionTokenPayload = {
    sid: input.sessionId,
    exp: input.expiresAt,
  };

  const encodedPayload = base64urlEncode(JSON.stringify(payload));
  const signature = signPayload(encodedPayload, input.secret);

  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string, secret: string) {
  const [encodedPayload, providedSignature] = token.split(".");

  if (!encodedPayload || !providedSignature) {
    return null;
  }

  const expectedSignature = signPayload(encodedPayload, secret);
  const providedBuffer = Buffer.from(providedSignature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      base64urlDecode(encodedPayload),
    ) as SessionTokenPayload;
    if (!payload.sid || !payload.exp) {
      return null;
    }

    if (new Date(payload.exp).getTime() <= Date.now()) {
      return null;
    }

    return {
      sessionId: payload.sid,
      expiresAt: payload.exp,
    };
  } catch {
    return null;
  }
}

export function requireSessionSecret(secret: string | undefined) {
  if (!secret) {
    throw new AppError({
      status: 503,
      code: "API_AUTH_CONFIG_MISSING",
      message: "统一认证会话密钥未配置。",
    });
  }

  return secret;
}
