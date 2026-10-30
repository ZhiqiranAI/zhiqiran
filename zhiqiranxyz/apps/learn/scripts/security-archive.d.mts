import type { SecurityArchive } from "../src/server/platform/database.server";
export function createFileSecurityArchive(
  directory: string,
): SecurityArchive & {
  latest(): Promise<import("../src/server/recovery.server").AuthoritySeal>;
};
