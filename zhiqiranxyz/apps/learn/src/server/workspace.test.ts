import { it, expect, vi } from "vitest";
import { workspaceSummary } from "./workspace.server";
import { createDatabase } from "./platform/database.server";
it("rejects an expired central principal before starting a workspace database transaction", async () => {
  const transaction = vi.fn();
  const db = createDatabase({ transaction });
  await expect(
    workspaceSummary(db, {
      userId: "u",
      displayName: "u",
      sessionId: "expired",
      expiresAt: "2020-01-01T00:00:00Z",
    }),
  ).rejects.toMatchObject({ code: "AUTH_REQUIRED" });
  expect(transaction).not.toHaveBeenCalled();
});
