import { it } from "vitest";
import { checkTargetGroup } from "../target-group";

it("L2-TARGET-RELEASE verifies the approved production cutover, smoke and handoff", async () => {
  await checkTargetGroup("RELEASE", "release");
});
