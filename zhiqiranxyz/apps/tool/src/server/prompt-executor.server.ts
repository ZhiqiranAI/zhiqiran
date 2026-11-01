import { createRequestEngine } from "../../../../packages/prompt-optimizer-adapter/src/request.server";
import {
  assertSnapshot,
  validateInput,
  asJson,
  type PromptConfiguration,
  type PromptInput,
  type EngineTransport,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { sendOnce, type ToolPersistence } from "./persistence.server";
import {
  fail,
  digest,
  type Json,
  type DispatchRow,
} from "@zhiqiranxyz/ai-execution";
export function createPromptExecutor(
  store: ToolPersistence,
  resolveTransport: (snapshot: PromptConfiguration) => EngineTransport,
) {
  return {
    async execute(
      id: string,
      worker: string,
      signal = new AbortController().signal,
      onToken?: (text: string) => void,
    ) {
      const initial = await store.execution.inspect(id);
      if (
        initial.category !== "tool" ||
        initial.entity_id !== "prompt-optimizer" ||
        !["optimize", "iterate"].includes(initial.operation)
      )
        fail("PROMPT_EXECUTOR_OPERATION_UNSUPPORTED");
      if (!["queued", "running", "dispatching"].includes(initial.state))
        return initial;
      if (signal.aborted) return initial;
      const cfg = initial.snapshot as unknown as PromptConfiguration;
      assertSnapshot(cfg);
      const engine = createRequestEngine(cfg, resolveTransport(cfg));
      const lease = await store.execution.claim(id, worker, cfg.engineBuild);
      let input: PromptInput;
      try {
        input = await store.driver.transaction(async (c) => {
          const r = await store.own(c, initial.owner_id, initial.entity_id, id);
          if (digest(r.snapshot) !== digest(asJson(engine.snapshot)))
            fail("ENGINE_SNAPSHOT_CHANGED");
          const row = (
            await c.query<{ input: Json }>(
              "SELECT input FROM tool_runs WHERE id=$1",
              [id],
            )
          ).rows[0];
          if (!row) fail("NOT_FOUND", 404);
          return row.input as unknown as PromptInput;
        });
        validateInput(input);
        if (input.operation !== initial.operation)
          fail("PROMPT_OPERATION_MISMATCH", 400);
      } catch {
        return store.execution.reject(lease, "INVALID_PROMPT_INPUT");
      }
      let previous = await store.driver.transaction(
        async (c) =>
          (
            await c.query<DispatchRow>(
              "SELECT * FROM xyz_ai_dispatches WHERE request_id=$1 AND step='main' ORDER BY created_at DESC,id DESC LIMIT 1",
              [id],
            )
          ).rows[0],
      );
      for (let i = 0; i < 2; i++) {
        const state = await store.execution.inspect(id);
        if (!["queued", "running", "dispatching"].includes(state.state))
          return state;
        const mode =
          previous?.last_outcome === "invalid_structure"
            ? "repair"
            : previous
              ? "resume"
              : "normal";
        if (previous && state.retry_used)
          return store.execution.reject(lease, "RETRY_EXHAUSTED");
        if (
          previous &&
          ![
            "invalid_structure",
            "not_accepted_temporary",
            "recoverable_transport",
          ].includes(previous.last_outcome)
        )
          return store.execution.reject(
            lease,
            "PROMPT_ATTEMPT_NOT_RECOVERABLE",
          );
        try {
          await sendOnce(
            store,
            lease,
            {
              step: "main",
              mode,
              ...(previous ? { previousDispatchId: previous.id } : {}),
            },
            async (intent, combined) => {
              const result = await engine.attempt(input, intent, combined, {
                onToken,
                ...(mode === "repair"
                  ? { repairText: (previous.response as { text: string }).text }
                  : {}),
              });
              return result.report;
            },
            signal,
          );
        } catch (error) {
          const code = (error as { code?: string }).code;
          if (code === "WORKER_STOPPED")
            return store.execution.cancel(initial.owner_id, id);
          if (
            [
              "DAILY_BUDGET",
              "DISPATCH_QUOTA",
              "EXECUTION_FULL",
              "PRICE_MISMATCH",
              "RETRY_EXHAUSTED",
              "UNSAFE_RETRY",
              "UNSAFE_REPAIR",
            ].includes(code ?? "")
          )
            return store.execution.reject(lease, code!);
          throw error;
        }
        const current = await store.execution.inspect(id);
        if (!["queued", "running", "dispatching"].includes(current.state))
          return current;
        previous = await store.driver.transaction(
          async (c) =>
            (
              await c.query<DispatchRow>(
                "SELECT * FROM xyz_ai_dispatches WHERE request_id=$1 AND step='main' ORDER BY created_at DESC,id DESC LIMIT 1",
                [id],
              )
            ).rows[0],
        );
      }
      return store.execution.reject(lease, "RETRY_EXHAUSTED");
    },
  };
}
