import { afterEach, describe, expect, it } from "vitest";

import {
  clearPlatformMetrics,
  createPlatformLogger,
  getPlatformMetrics,
  incrementPlatformCounter,
  resetPlatformLogSink,
  setPlatformLogSink,
} from "../index";

describe("@zhiqiran/observability", () => {
  afterEach(() => {
    resetPlatformLogSink();
    clearPlatformMetrics();
  });

  it("collects metrics", () => {
    incrementPlatformCounter("platform.test.counter", 2, {
      feature: "shared",
    });

    expect(getPlatformMetrics()).toHaveLength(1);
    expect(getPlatformMetrics()[0]?.name).toBe("platform.test.counter");
  });

  it("writes logs through the configured sink", () => {
    const records: Array<Record<string, unknown>> = [];

    setPlatformLogSink((record) => {
      records.push(record as unknown as Record<string, unknown>);
    });

    createPlatformLogger({ scope: "shared-test" }).info("hello", { ok: true });

    expect(records).toHaveLength(1);
    expect(records[0]?.scope).toBe("shared-test");
  });
});
