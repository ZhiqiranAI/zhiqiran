import { createHmac, timingSafeEqual } from "node:crypto";

export const courseSourcePath = "/api/internal/document-qa/source";
export function documentQaSignature(secret: string, payload: string) {
  return createHmac("sha256", secret)
    .update("POST " + courseSourcePath + "\n" + payload)
    .digest("hex");
}
export function verifyDocumentQaSignature(
  secret: string,
  payload: string,
  signature: string,
) {
  return (
    secret.length >= 32 &&
    /^[a-f0-9]{64}$/.test(signature) &&
    timingSafeEqual(
      Buffer.from(documentQaSignature(secret, payload)),
      Buffer.from(signature),
    )
  );
}
export function documentQaBridgeSecret(
  mode: "fixture" | "real",
  value?: string,
) {
  const fixtureSecret = "document-qa-loopback-fixture-bridge-v1";
  return mode === "fixture"
    ? fixtureSecret
    : value === fixtureSecret
      ? ""
      : (value ?? "");
}
export function documentQaOrigin(
  value: string | undefined,
  mode: "fixture" | "real",
  port: number,
) {
  if (mode === "fixture") return "http://127.0.0.1:" + port;
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.href === url.origin + "/"
      ? url.origin
      : null;
  } catch {
    return null;
  }
}
