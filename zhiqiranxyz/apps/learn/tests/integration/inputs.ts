// Check the same reviewed admission on direct Vitest invocation before a transport is used.
export async function inputs() {
  const task = process.env.LEARN_REAL_TEST_TASK;
  const file = process.env.LEARN_REAL_TEST_ADMISSION_FILE;
  if (process.env.LEARN_ADAPTER_MODE !== "real" || process.env.LEARN_VERIFICATION_STAGE !== "I" ||
      !task || !file)
    throw new Error("L2_I01_REAL_ADMISSION_REQUIRED");
  const load = (name: string) =>
    import(/* @vite-ignore */ new URL("../../scripts/" + name, import.meta.url).href);
  const [{ readRealAdmission }, { isL2I01, loadI01Inputs, validateI01Runtime }] =
    await Promise.all(["real-admission.mjs", "i01-policy.mjs"].map(load));
  if (!isL2I01(task)) throw new Error("L2_I01_REAL_ADMISSION_REQUIRED");
  const { receipt, root } = readRealAdmission("I", task, file, false, undefined);
  const loaded = loadI01Inputs(receipt, root);
  validateI01Runtime(loaded.target, process.env);
  if (!loaded.delivery || !loaded.sample) throw new Error("L2_I01_EXECUTION_REQUIRED");
  return { target: loaded.target, delivery: loaded.delivery, sample: loaded.sample };
}
