import { describe, expect, it } from "vitest";

import type { ComponentPackageMetadata } from "../types/public-types";

describe("shared-types", () => {
  it("keeps package metadata strongly typed", () => {
    const metadata: ComponentPackageMetadata = {
      packageName: "@zhiqiran/shared-types",
      packageVersion: "0.1.0",
      releaseChannel: "stable",
    };

    expect(metadata.releaseChannel).toBe("stable");
  });
});
