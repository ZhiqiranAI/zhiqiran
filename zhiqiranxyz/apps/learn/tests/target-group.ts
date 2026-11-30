export async function checkTargetGroup(stage: "I" | "P" | "RELEASE", group: string) {
  const env = process.env;
  if (env.LEARN_VERIFICATION_STAGE !== stage) throw Error("WRONG_STAGE");
  const load = (file: string) =>
    import(
      /* @vite-ignore */ new URL("../scripts/" + file, import.meta.url).href
    );
  const { requireMode } = await load("stage-policy.mjs");
  requireMode(stage, env, env.LEARN_REAL_TEST_TASK);
  const { readRealAdmission } = await load("real-admission.mjs");
  const { receipt, root } = readRealAdmission(
    stage,
    env.LEARN_REAL_TEST_TASK,
    env.LEARN_REAL_TEST_ADMISSION_FILE,
  );
  const { verifyGroup } = await load("online-stage-evidence.mjs");
  const measurements = verifyGroup(receipt, root, group);
  if (measurements) console.log(JSON.stringify({ group, measurements }));
}
