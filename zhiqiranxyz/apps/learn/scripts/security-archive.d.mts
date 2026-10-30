import type { SecurityArchive } from "../src/server/platform/database.server";
export function createFileSecurityArchive(
  directory: string,
): SecurityArchive & {
  latest(): Promise<import("../src/server/recovery.server").AuthoritySeal>;
};
export function createProductionSecurityArchive(
  directory: string,
  options?: { allowQuarantine?: boolean; identity?: string },
): Promise<
  SecurityArchive & {
    directory: string;
    latest(): Promise<import("../src/server/recovery.server").AuthoritySeal>;
    exclusive<T>(work: () => Promise<T>): Promise<T>;
  }
>;
