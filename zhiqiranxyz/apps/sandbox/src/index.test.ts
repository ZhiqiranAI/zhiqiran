import { describe, expect, it } from "vitest";

import { createSandboxSummary } from "./index";

describe("createSandboxSummary", () => {
  it("consumes the workspace package through the app entry", () => {
    expect(createSandboxSummary()).toBe(
      "zhiqiranxyz: packages/core -> apps/sandbox",
    );
  });
});
