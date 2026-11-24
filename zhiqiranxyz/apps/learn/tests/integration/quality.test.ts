import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-QUALITY verifies quality observations from the admitted target", async () => {
  await checkTargetGroup("I", "quality");
});
