import { randomUUID } from "node:crypto";

export function createRequestId(prefix = "req") {
  return `${prefix}_${randomUUID().replace(/-/g, "")}`;
}
