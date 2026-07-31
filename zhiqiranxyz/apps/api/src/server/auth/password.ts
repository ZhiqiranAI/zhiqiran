import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import { AUTH_ERROR_CODES, hasStrongPasswordComplexity } from "@zhiqiranxyz/core";

import { AppError } from "@/server/core/errors";

const PASSWORD_ALGO = "scrypt-v1";

function toHex(buffer: Uint8Array) {
  return Buffer.from(buffer).toString("hex");
}

export function validatePasswordComplexity(password: string) {
  if (!hasStrongPasswordComplexity(password)) {
    throw new AppError({
      status: 400,
      code: AUTH_ERROR_CODES.passwordWeak,
      message: "密码需为 8 到 32 位，并至少包含大小写字母、数字、特殊字符中的 3 类。",
    });
  }
}

export function createPasswordHash(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return {
    passwordHash: `${toHex(salt)}:${toHex(hash)}`,
    passwordAlgo: PASSWORD_ALGO,
  };
}

export function verifyPasswordHash(password: string, passwordHash: string) {
  const [saltHex, hashHex] = passwordHash.split(":");
  if (!saltHex || !hashHex) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedHash = Buffer.from(hashHex, "hex");
  const actualHash = Buffer.from(scryptSync(password, salt, expectedHash.length));

  if (expectedHash.length !== actualHash.length) {
    return false;
  }

  return timingSafeEqual(expectedHash, actualHash);
}

export function getPasswordAlgorithm() {
  return PASSWORD_ALGO;
}
