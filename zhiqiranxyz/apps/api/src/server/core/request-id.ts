import { randomUUID } from "node:crypto";

export function getRequestId(request: Request) {
  const fromHeaders =
    request.headers.get("x-request-id") ??
    request.headers.get("x-client-request-id");

  return fromHeaders?.trim() || `req_${randomUUID()}`;
}
