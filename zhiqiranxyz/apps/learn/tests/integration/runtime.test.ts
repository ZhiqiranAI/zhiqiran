import { it } from "vitest";
import { inputs } from "./inputs";
import { checkHttps, checkOriginal, checkSso } from "./probes";

it("L2I0103-HTTPS probes deployed Learn and Tool real endpoints, SSO origins and public SSR", async () => {
  await checkHttps((await inputs()).target.origins);
}, 100_000);
it("L2I0103-ORIGINAL verifies approved private original GET, HEAD and Range plus cross-account denial", async () => {
  const { target, sample } = await inputs();
  await checkOriginal(target.origins.learn, sample, process.env.LEARN_I01_SAMPLE_SESSION, process.env.LEARN_I01_LOGOUT_SESSION);
}, 100_000);
it("L2I0103-SSO-LOGOUT rejects a foreign origin and invalidates the approved test session on Learn and Tool", async () => {
  const { target, sample } = await inputs();
  await checkSso(target.origins, sample.userId, sample.logoutUserId,
    process.env.LEARN_I01_SAMPLE_SESSION, process.env.LEARN_I01_LOGOUT_SESSION);
}, 170_000);
