import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-RECOVERY verifies recovery observations from the admitted target", async () => {
  await checkTargetGroup("I", "recovery");
});
