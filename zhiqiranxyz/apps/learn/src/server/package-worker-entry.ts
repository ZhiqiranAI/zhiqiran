import { sweepMockDelivery } from "./mock-delivery-worker.server";
import { createRetestWorker } from "./retest-worker.server";
import { createReviews } from "./reviews.server";
import { runtimeDatabase } from "./workspace.server";
import { deliveryObjects } from "./delivery-objects.server";
import { createPackageWorker } from "./package-worker.server";
if (
  process.env.LEARN_ADAPTER_MODE !== "real" ||
  process.env.LEARN_LOCAL_FIXTURE
)
  throw new Error("WORKER_REQUIRES_EXPLICIT_REAL");
const worker = createPackageWorker(
  () => runtimeDatabase("real"),
  deliveryObjects("real"),
);
const reviews = createReviews(
  () => runtimeDatabase("real"),
  deliveryObjects("real"),
);
const retests = createRetestWorker(() => runtimeDatabase("real"));
let stopped = false;
process.once("SIGTERM", () => {
  stopped = true;
});
process.once("SIGINT", () => {
  stopped = true;
});
while (!stopped) {
  try {
    await reviews.sweep();
    await retests.tick();
    await sweepMockDelivery(await runtimeDatabase("real"));
    const result = await worker.tick(
      process.env.LEARN_WORKER_ID ?? "package-worker",
    );
    if (!result) await new Promise((r) => setTimeout(r, 1000));
  } catch {
    console.error("PACKAGE_WORKER_RETRY");
    await new Promise((r) => setTimeout(r, 1000));
  }
}
