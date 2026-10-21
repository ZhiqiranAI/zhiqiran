import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@zhiqiran/platform/database", () => {
  throw new Error("planning must not load a connection factory");
});
import { initializeSqlFiles, listSqlFiles } from "../scripts/initialize";

let directory: string | undefined;
afterEach(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
});
describe("fresh schema planning", () => {
  it("only lists SQL in dependency order and does not connect even with configured URLs", async () => {
    directory = await mkdtemp(path.join(tmpdir(), "rds-plan-"));
    await writeFile(path.join(directory, "002.sql"), "select 2;");
    await writeFile(path.join(directory, "001.sql"), "select 1;");
    await writeFile(path.join(directory, "README.md"), "documentation");
    expect(await listSqlFiles(directory)).toEqual(["001.sql", "002.sql"]);
    const report = await initializeSqlFiles([path.join(directory, "001.sql")]);
    expect(report.mode).toBe("plan-only");
    expect(report.databaseVerified).toBe(false);
  });
  it("fails explicitly for missing SQL directories", async () => {
    await expect(
      listSqlFiles("/nonexistent-rds-sql-directory"),
    ).rejects.toThrow();
  });
});
