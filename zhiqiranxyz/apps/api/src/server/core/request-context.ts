import { createHash } from "node:crypto";

function hashValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function getFirstForwardedValue(value: string | null) {
  if (!value) {
    return null;
  }

  const normalized = value
    .split(",")
    .map((item) => item.trim())
    .find(Boolean);

  return normalized ?? null;
}

function normalizeIpPrefix(ip: string | null) {
  if (!ip) {
    return null;
  }

  if (ip.includes(".")) {
    const segments = ip.split(".");
    if (segments.length === 4) {
      return `${segments[0]}.${segments[1]}.${segments[2]}.0/24`;
    }
  }

  if (ip.includes(":")) {
    return ip
      .split(":")
      .slice(0, 4)
      .join(":");
  }

  return ip;
}

function maskIp(ip: string | null) {
  if (!ip) {
    return null;
  }

  if (ip.includes(".")) {
    const segments = ip.split(".");
    if (segments.length === 4) {
      return `${segments[0]}.${segments[1]}.${segments[2]}.***`;
    }
  }

  if (ip.includes(":")) {
    return `${ip.split(":").slice(0, 4).join(":")}::*`;
  }

  return ip;
}

export interface RequestSecurityContext {
  readonly requestIp: string | null;
  readonly maskedIp: string | null;
  readonly requestIpHash: string | null;
  readonly requestIpPrefix: string | null;
  readonly userAgent: string | null;
  readonly userAgentHash: string | null;
  readonly acceptLanguage: string | null;
  readonly deviceId: string | null;
}

export function buildRequestSecurityContext(
  request: Request,
): RequestSecurityContext {
  const requestIp =
    getFirstForwardedValue(request.headers.get("x-forwarded-for")) ??
    getFirstForwardedValue(request.headers.get("x-real-ip")) ??
    null;
  const userAgent = request.headers.get("user-agent");
  const acceptLanguage = request.headers.get("accept-language");
  const deviceSeed = [userAgent?.trim(), acceptLanguage?.trim()]
    .filter(Boolean)
    .join("|");

  return {
    requestIp,
    maskedIp: maskIp(requestIp),
    requestIpHash: requestIp ? hashValue(requestIp) : null,
    requestIpPrefix: normalizeIpPrefix(requestIp),
    userAgent,
    userAgentHash: userAgent ? hashValue(userAgent) : null,
    acceptLanguage,
    deviceId: deviceSeed ? hashValue(deviceSeed) : null,
  };
}
