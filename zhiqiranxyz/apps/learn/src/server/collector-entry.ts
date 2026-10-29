import { runtimeDatabase } from "./workspace.server";
import { deliveryObjects } from "./delivery-objects.server";
import { createObjectCollector } from "./object-collector.server";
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
let stopped = false;
process.once("SIGTERM", () => {
  stopped = true;
});
process.once("SIGINT", () => {
  stopped = true;
});
while (!stopped) {
  try {
    if (!(await collector.tick()))
      await new Promise((r) => setTimeout(r, 1000));
  } catch {
    console.error("COLLECTOR_RETRY");
    await new Promise((r) => setTimeout(r, 1000));
  }
}
