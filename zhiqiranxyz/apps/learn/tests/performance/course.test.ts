import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-COURSE verifies course observations from the admitted target", async () => {
  await checkTargetGroup("P", "course");
});
