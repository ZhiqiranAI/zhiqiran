import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-REHEARSAL verifies rehearsal observations from the admitted target", async () => {
  await checkTargetGroup("P", "rehearsal");
});
