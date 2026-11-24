import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-LOAD verifies load observations from the admitted target", async () => {
  await checkTargetGroup("P", "load");
});
