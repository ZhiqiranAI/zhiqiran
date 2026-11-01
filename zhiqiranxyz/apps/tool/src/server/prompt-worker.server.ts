import { canonical, fail, type Json } from "@zhiqiranxyz/ai-execution";
import { createPromptExecutor } from "./prompt-executor.server";
import type { ToolPersistence } from "./persistence.server";
import {
  assertSnapshot,
  assertTransport,
  copy,
  freeze,
  validId,
  type PromptConfiguration,
  type EngineTransport,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
// Every worker keeps its fixed profile; switching creation does not stop old queues.
export function createPromptWorker(
  store: ToolPersistence,
  configuration: PromptConfiguration,
  transport: EngineTransport,
  workerId: string,
) {
  assertSnapshot(configuration);
  assertTransport(transport);
  if (!validId(workerId)) fail("INVALID_WORKER_ID");
  const cfg = freeze(copy(configuration));
  const executor = createPromptExecutor(store, (snapshot) => {
    if (
      canonical(snapshot as unknown as Json) !==
      canonical(cfg as unknown as Json)
    )
      fail("WORKER_PROFILE_MISMATCH");
    return transport;
  });
  return {
    async tick(signal = new AbortController().signal) {
      if (signal.aborted) return "STOPPED";
      await store.execution.sweep();
      const id = await store.driver.transaction(
        async (c) =>
          (
            await c.query<{ id: string }>(
              "SELECT id FROM xyz_ai_requests WHERE category='tool' AND entity_id='prompt-optimizer' AND operation IN ('optimize','iterate','compare') AND state IN ('queued','running','dispatching') AND snapshot=$1::jsonb AND (lease_until IS NULL OR lease_until<=$2) ORDER BY created_at,id LIMIT 1",
              [JSON.stringify(cfg), store.now()],
            )
          ).rows[0]?.id,
      );
      if (!id) return "IDLE";
      try {
        return (await executor.execute(id, workerId, signal)).state;
      } catch (e) {
        if ((e as { code?: string }).code === "LEASE_BUSY") return "BUSY";
        if ((e as { code?: string }).code === "ENGINE_DISPATCH_PAUSED")
          return "PAUSED";
        if ((e as { code?: string }).code === "ENGINE_EXECUTABLE_RETIRED")
          return "RETIRED";
        throw e;
      }
    },
  };
}
