import { createHash } from "node:crypto";

function toBase64Url(input: Buffer) {
  return input.toString("base64url");
}

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export function normalizePhoneNumber(value: string) {
  const digits = value.replace(/\D+/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    return digits;
  }

  if (digits.length === 13 && digits.startsWith("86")) {
    return digits.slice(2);
  }

  throw new Error("手机号格式不正确，仅支持中国大陆 11 位手机号。");
}

export function maskPhoneNumber(phone: string) {
  if (phone.length !== 11) {
    return phone;
  }

  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

export function buildPkceCodeChallenge(codeVerifier: string) {
  return toBase64Url(createHash("sha256").update(codeVerifier).digest());
}

export function hashOpaqueToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function generateNumericVerificationCode(length = 6) {
  const digits = Array.from({ length }, () =>
    Math.floor(Math.random() * 10).toString(),
  );
  return digits.join("");
}
