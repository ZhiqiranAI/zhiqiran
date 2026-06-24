import { describe, expect, it } from "vitest";

import {
  createRequestId,
  formatChinaDate,
  formatInteger,
  safeJsonParse,
} from "../index";

describe("@zhiqiran/utils", () => {
  it("creates prefixed request ids", () => {
    const requestId = createRequestId("test");
    expect(requestId.startsWith("test_")).toBe(true);
  });

  it("formats values and parses json safely", () => {
    expect(formatChinaDate("2024-01-02T00:00:00.000Z")).toBe("2024/01/02");
    expect(formatInteger(1234567)).toBe("1,234,567");
    expect(safeJsonParse('{"ok":true}', { ok: false })).toEqual({ ok: true });
  });
});
