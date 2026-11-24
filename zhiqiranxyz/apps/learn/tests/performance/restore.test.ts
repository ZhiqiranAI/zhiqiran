import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-RESTORE verifies restore observations from the admitted target", async () => {
  await checkTargetGroup("P", "restore");
});
