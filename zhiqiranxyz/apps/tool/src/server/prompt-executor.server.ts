import { comparisonAssemblyVersion } from "../../../../packages/prompt-optimizer-adapter/src/comparison-contract";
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
  type RequestRow,
} from "@zhiqiranxyz/ai-execution";
export type FrozenTestPair = {
  contract: "frozen-test-pair-v1";
  A: Extract<PromptInput, { operation: "test" }>;
  B: Extract<PromptInput, { operation: "test" }>;
};
// F10-03 freezes this engine-level pair contract. F11 owns real A/B assembly and UI/assets.
export function createPromptExecutor(
  store: ToolPersistence,
  resolveTransport: (snapshot: PromptConfiguration) => EngineTransport,
  options: {
    afterStep?: (step: string, row: RequestRow) => Promise<void>;
  } = {},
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
        !["optimize", "iterate", "compare"].includes(initial.operation)
      )
        fail("PROMPT_EXECUTOR_OPERATION_UNSUPPORTED");
      if (
        !["queued", "running", "dispatching"].includes(initial.state) ||
        signal.aborted
      )
        return initial;
      const cfg = initial.snapshot as unknown as PromptConfiguration;
      assertSnapshot(cfg);
      const engine = createRequestEngine(cfg, resolveTransport(cfg));
      const lease = await store.execution.claim(
        id,
        worker,
        cfg.engineBuild,
        cfg.adapterVersion,
      );
      let inputs: Record<string, PromptInput>;
      try {
        const input = await store.driver.transaction(async (c) => {
          const r = await store.own(c, initial.owner_id, initial.entity_id, id);
          if (digest(r.snapshot) !== digest(asJson(engine.snapshot)))
            fail("ENGINE_SNAPSHOT_CHANGED");
          const row = (
            await c.query<{ input: Json }>(
              "SELECT input FROM tool_runs WHERE id=$1",
              [id],
            )
          ).rows[0];
          if (
            !row ||
            digest({ input: row.input, operation: r.operation }) !==
              r.input_digest
          )
            fail("FROZEN_INPUT_CHANGED");
          return row.input;
        });
        if (
          initial.operation === "compare" &&
          cfg.messageAssemblyVersion === comparisonAssemblyVersion
        ) {
          const spec = await store.workshop.comparisonSpec(
            initial.owner_id,
            id,
          );
          inputs = { A: spec.A, B: spec.B };
        } else if (initial.operation === "compare") {
          const pair = input as unknown as FrozenTestPair;
          if (
            !pair ||
            pair.contract !== "frozen-test-pair-v1" ||
            Object.keys(pair).sort().join() !== "A,B,contract" ||
            pair.A?.operation !== "test" ||
            pair.B?.operation !== "test"
          )
            fail("INVALID_FROZEN_TEST_PAIR");
          inputs = { A: pair.A, B: pair.B };
        } else {
          const one = input as unknown as PromptInput;
          if (one.operation !== initial.operation)
            fail("PROMPT_OPERATION_MISMATCH");
          inputs = { main: one };
        }
        for (const value of Object.values(inputs)) validateInput(value);
      } catch {
        const current = await store.execution.inspect(id);
        if (!["queued", "running", "dispatching"].includes(current.state))
          return current;
        return store.execution.reject(lease, "INVALID_PROMPT_INPUT");
      }
      for (const [step, input] of Object.entries(inputs)) {
        const saved = await store.driver.transaction(
          async (c) =>
            (
              await c.query<{
                state: string;
                output: Json;
                output_digest: string;
              }>(
                "SELECT state,output,output_digest FROM tool_run_steps WHERE run_id=$1 AND step=$2",
                [id, step],
              )
            ).rows[0],
        );
        if (!saved) return store.execution.reject(lease, "STORED_STEP_MISSING");
        if (saved.state === "succeeded") {
          if (
            saved.output === null ||
            digest(saved.output) !== saved.output_digest
          )
            return store.execution.reject(lease, "STORED_STEP_INTEGRITY");
          continue; // Successful A is immutable and is never sent again after restart or rollback.
        }
        let previous = await last(step);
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
            // Validate actual core-assembled messages (including repair) before reserving a physical attempt.
            if (cfg.prompt.model.contextWindowTokens !== undefined)
              await engine.prepare(
                input,
                mode === "repair"
                  ? (previous!.response as { text: string }).text
                  : undefined,
              );
            await sendOnce(
              store,
              lease,
              {
                step,
                mode,
                ...(previous ? { previousDispatchId: previous.id } : {}),
              },
              async (intent, combined) => {
                const result = await engine.attempt(input, intent, combined, {
                  onToken,
                  ...(mode === "repair"
                    ? {
                        repairText: (previous!.response as { text: string })
                          .text,
                      }
                    : {}),
                });
                return result.report;
              },
              signal,
            );
          } catch (error) {
            const code = (error as { code?: string }).code;
            if (
              code === "EXECUTION_DEADLINE" ||
              code === "QUEUE_DEADLINE" ||
              code === "STALE_LEASE"
            ) {
              await store.execution.sweep();
              return store.execution.inspect(id);
            }
            if (code === "WORKER_STOPPED")
              return store.execution.cancel(initial.owner_id, id);
            if (
              [
                "MODEL_CONTEXT_LIMIT",
                "MODEL_CONTEXT_NOT_CONFIGURED",
                "PROMPT_ASSEMBLY_FAILED",
                "DAILY_BUDGET",
                "DISPATCH_QUOTA",
                "EXECUTION_FULL",
                "PRICE_MISMATCH",
                "RETRY_EXHAUSTED",
                "UNSAFE_RETRY",
                "UNSAFE_REPAIR",
                "ENGINE_DISPATCH_PAUSED",
                "ENGINE_EXECUTABLE_RETIRED",
              ].includes(code ?? "")
            )
              return store.execution.reject(lease, code!);
            throw error;
          }
          const current = await store.execution.inspect(id);
          const completed = await store.driver.transaction(
            async (c) =>
              (
                await c.query<{ state: string }>(
                  "SELECT state FROM tool_run_steps WHERE run_id=$1 AND step=$2",
                  [id, step],
                )
              ).rows[0]?.state === "succeeded",
          );
          if (completed) {
            await options.afterStep?.(step, current);
            break;
          }
          if (!["queued", "running", "dispatching"].includes(current.state))
            return current;
          previous = await last(step);
        }
        const current = await store.execution.inspect(id);
        if (!["queued", "running", "dispatching"].includes(current.state))
          return current;
      }
      const current = await store.execution.inspect(id);
      if (["queued", "running", "dispatching"].includes(current.state))
        return store.execution.reject(lease, "RETRY_EXHAUSTED");
      return current;
      async function last(step: string) {
        return store.driver.transaction(
          async (c) =>
            (
              await c.query<DispatchRow>(
                "SELECT * FROM xyz_ai_dispatches WHERE request_id=$1 AND step=$2 ORDER BY created_at DESC,id DESC LIMIT 1",
                [id, step],
              )
            ).rows[0],
        );
      }
    },
  };
}
