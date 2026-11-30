import { runtimeDatabase } from "./workspace.server";
import { deliveryObjects } from "./delivery-objects.server";
import { createObjectCollector } from "./object-collector.server";
import { createRetestWorker } from "./retest-worker.server";
if (
  process.env.LEARN_ADAPTER_MODE !== "real" ||
  process.env.LEARN_LOCAL_FIXTURE ||
  process.env.LEARN_COLLECTOR_ENABLED !== "true"
)
  throw new Error("COLLECTOR_REQUIRES_EXPLICIT_REAL");
const objects = deliveryObjects("real");
const collector = createObjectCollector(
  () => runtimeDatabase("real"),
  async (key) => {
    const store = await objects();
    if (!store.deleteObject) throw Error("DELETE_PORT_UNAVAILABLE");
    await store.deleteObject(key);
  },
);
const retestEnabled = process.env.LEARN_P01_RETEST_ENABLED === "true";
if (retestEnabled) {
  const database = URL.parse(process.env.DATABASE_URL ?? "");
  if (
    database?.pathname !== "/zhiqiranxyztest" ||
    decodeURIComponent(database.username) !== "zrdev_learn_collector"
  )
    throw new Error("P01_RETEST_REQUIRES_DEVELOPMENT_COLLECTOR");
}
const retests = retestEnabled
  ? createRetestWorker(() => runtimeDatabase("real"))
  : undefined;
let nextRetest = 0;
let stopped = false;
process.once("SIGTERM", () => {
  stopped = true;
});
process.once("SIGINT", () => {
  stopped = true;
});
while (!stopped) {
  if (retests && Date.now() >= nextRetest) {
    nextRetest = Date.now() + 10_000;
    try {
      await retests.tick();
    } catch {
      console.error("P01_RETEST_RETRY");
    }
  }
  if (stopped) break;
  try {
    if (!(await collector.tick()))
      await new Promise((r) => setTimeout(r, 1000));
  } catch {
    console.error("COLLECTOR_RETRY");
    await new Promise((r) => setTimeout(r, 1000));
  }
}
