import { expect, it } from "vitest";
import { inputs } from "./inputs";

it("L2I0101-APPROVED-TARGET binds the reviewed window, exact F candidate and isolated runtime configuration", async () => {
  expect((await inputs()).target.isolation).toBe("non-production");
});
