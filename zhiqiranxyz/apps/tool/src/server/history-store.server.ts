import type { Connection, RequestRow, Json } from "@zhiqiranxyz/ai-execution";
export async function runEnvelope(
  c: Connection,
  r: RequestRow,
  info: { read_schema: string; sample: boolean },
) {
  const steps = (
    await c.query<{
      step: string;
      state: "pending" | "succeeded";
      output: Json;
      output_digest: string | null;
      dispatch_id: string | null;
    }>("SELECT * FROM tool_run_steps WHERE run_id=$1 ORDER BY ordinal", [r.id])
  ).rows;
  return {
    schema: info.read_schema,
    id: r.id,
    ownerId: r.owner_id,
    toolId: r.entity_id,
    operation: r.operation,
    state: r.state,
    status: r.state,
    sample: info.sample,
    snapshot: r.snapshot,
    configuration: r.snapshot,
    inputDigest: r.input_digest,
    createdAt: Number(r.created_at),
    queueDeadline: Number(r.queue_deadline),
    executionDeadline:
      r.execution_deadline === null ? null : Number(r.execution_deadline),
    steps: steps.map((s) => ({
      step: s.step,
      state: s.state,
      output: s.output,
      outputDigest: s.output_digest,
      dispatchId: s.dispatch_id,
    })),
  };
}
