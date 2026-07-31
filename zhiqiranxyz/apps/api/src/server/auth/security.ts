import {
  AUTH_ERROR_CODES,
  type AuthSmsScene,
} from "@zhiqiranxyz/core";

import type { StoredAuthSession } from "@/server/auth/session-store";
import type { RequestSecurityContext } from "@/server/core/request-context";
import { getAppEnv, isSessionDeviceBindingEnabled } from "@/server/core/env";
import { AppError } from "@/server/core/errors";

async function loadRelationalServer() {
  return import("@zhiqiran/platform/relational-server");
}

interface VerificationChallengeRow {
  id: string;
  channel: string;
  target: string;
  purpose: AuthSmsScene;
  created_at: string;
  metadata: Record<string, unknown> | null;
}

function getMetadataValue(
  metadata: Record<string, unknown>,
  key: string,
): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value : null;
}

export function buildSessionSecurityMetadata(context: RequestSecurityContext) {
  return {
    deviceId: context.deviceId,
    requestIpHash: context.requestIpHash,
    requestIpPrefix: context.requestIpPrefix,
    maskedIp: context.maskedIp,
    userAgentHash: context.userAgentHash,
  };
}

export async function assertSmsSendWithinRateLimit(input: {
  phone: string;
  purpose: AuthSmsScene;
  context: RequestSecurityContext;
}) {
  const env = getAppEnv();
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const since = new Date(
    Date.now() - env.AUTH_SMS_RATE_LIMIT_WINDOW_SECONDS * 1000,
  ).toISOString();

  const result = await client
    .from<VerificationChallengeRow>("auth_verification_challenges")
    .select("*")
    .eq("channel", "sms")
    .limit(200);

  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_verification_challenges",
  });

  const rows: VerificationChallengeRow[] = Array.isArray(result.data)
    ? (result.data as VerificationChallengeRow[])
    : [];
  const recentRows = rows.filter(
    (row: VerificationChallengeRow) => row.created_at >= since,
  );
  const phoneCount = recentRows.filter(
    (row: VerificationChallengeRow) =>
      row.target === input.phone && row.purpose === input.purpose,
  ).length;
  const ipCount = input.context.requestIpHash
    ? recentRows.filter((row: VerificationChallengeRow) => {
        const metadata = row.metadata ?? {};
        return (
          getMetadataValue(metadata, "requestIpHash") ===
          input.context.requestIpHash
        );
      }).length
    : 0;
  const deviceCount = input.context.deviceId
    ? recentRows.filter((row: VerificationChallengeRow) => {
        const metadata = row.metadata ?? {};
        return getMetadataValue(metadata, "deviceId") === input.context.deviceId;
      }).length
    : 0;

  if (
    phoneCount >= env.AUTH_SMS_MAX_SENDS_PER_PHONE_PER_WINDOW ||
    ipCount >= env.AUTH_SMS_MAX_SENDS_PER_IP_PER_WINDOW ||
    deviceCount >= env.AUTH_SMS_MAX_SENDS_PER_DEVICE_PER_WINDOW
  ) {
    throw new AppError({
      status: 429,
      code: AUTH_ERROR_CODES.smsRateLimited,
      message: "短信发送已触发安全限流，请稍后重试。",
      details: {
        phoneCount,
        ipCount,
        deviceCount,
      },
    });
  }
}

export function getSessionAnomalyDetails(
  session: StoredAuthSession,
  context: RequestSecurityContext,
) {
  const metadata = session.metadata ?? {};
  const expectedDeviceId = getMetadataValue(metadata, "deviceId");
  const expectedUserAgentHash = getMetadataValue(metadata, "userAgentHash");
  const expectedIpPrefix = getMetadataValue(metadata, "requestIpPrefix");

  const deviceMismatch =
    isSessionDeviceBindingEnabled() &&
    Boolean(
      expectedDeviceId &&
        context.deviceId &&
        expectedDeviceId !== context.deviceId,
    );
  const userAgentMismatch =
    isSessionDeviceBindingEnabled() &&
    Boolean(
      expectedUserAgentHash &&
        context.userAgentHash &&
        expectedUserAgentHash !== context.userAgentHash,
    );
  const ipPrefixChanged = Boolean(
    expectedIpPrefix &&
      context.requestIpPrefix &&
      expectedIpPrefix !== context.requestIpPrefix,
  );

  return {
    anomalous: deviceMismatch || userAgentMismatch,
    deviceMismatch,
    userAgentMismatch,
    ipPrefixChanged,
    expectedIpPrefix,
    currentIpPrefix: context.requestIpPrefix,
    maskedIp: context.maskedIp,
    deviceId: context.deviceId,
  };
}
