import { runtimeDatabase } from "./workspace.server";
import { deliveryObjects } from "./delivery-objects.server";
import { createPreviewWorker } from "./preview-worker.server";
if (
  process.env.LEARN_ADAPTER_MODE !== "real" ||
  process.env.LEARN_LOCAL_FIXTURE
)
  throw new Error("PREVIEW_WORKER_REQUIRES_EXPLICIT_REAL");
if (process.env.LEARN_FILE_PREVIEW_DISABLED === "true")
  throw new Error("FILE_PREVIEW_DISABLED");
const worker = createPreviewWorker(
  () => runtimeDatabase("real"),
  deliveryObjects("real"),
  undefined,
  (failure) => console.warn(JSON.stringify({ event: "preview_failed", ...failure })),
);
let stopped = false;
process.once("SIGTERM", () => {
  stopped = true;
});
process.once("SIGINT", () => {
  stopped = true;
});
while (!stopped) {
  try {
    if (!(await worker.tick(process.env.LEARN_WORKER_ID ?? "preview-worker")))
      await new Promise((r) => setTimeout(r, 1000));
  } catch {
    console.error("PREVIEW_WORKER_RETRY");
    await new Promise((r) => setTimeout(r, 1000));
  }
}
