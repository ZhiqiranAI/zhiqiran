import { describe, expect, it } from "vitest";

import { generationAttemptContractSchema } from "../jobs";

describe("@zhiqiran/validation jobs", () => {
  it("validates generation attempt payload", () => {
    const parsed = generationAttemptContractSchema.parse({
      bizModule: "notebook",
      ownerType: "project",
      ownerId: "11111111-1111-4111-8111-111111111111",
      attemptNumber: 1,
      modelKind: "text",
      provider: "platform",
      modelName: "deepseek-v4-pro",
      status: "pending",
    });

    expect(parsed.provider).toBe("platform");
  });
});
