import { describe, expect, it } from "vitest";

import { createZhiqiranxyzBlueprint } from "./index";

describe("createZhiqiranxyzBlueprint", () => {
  it("returns the default app and package layout", () => {
    expect(createZhiqiranxyzBlueprint(" zhiqiranxyz ")).toEqual({
      name: "zhiqiranxyz",
      appDirs: ["apps/api", "apps/www"],
      packageDirs: ["packages/core", "packages/skill-template"],
    });
  });
});
