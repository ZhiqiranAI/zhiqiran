import { invalidateToolRights, recordToolIdentity } from "./identity-lifecycle.server";
import { createDocumentQa } from "./document-qa.server";
import { documentQaExecution, documentQaIntake, documentQaTool } from "../../../../packages/tool-contracts/src/document-qa";
import { decodeCursor, encodeCursor } from "./list-cursor.server";
import { createPromptAssets } from "./prompt-assets.server";
import {
  comparisonAssemblyVersion,
  type CompareInput,
  type ComparisonView,
} from "../../../../packages/prompt-optimizer-adapter/src/comparison-contract";
import {
  assembleComparison,
  assertComparisonSpec,
  comparisonRecord,
  validateCompareInput,
  type ComparisonSpec,
} from "../../../../packages/prompt-optimizer-adapter/src/comparison.server";
import {
  assertWorkshopConfiguration,
  validateWorkshopInput,
} from "./workshop.server";
import {
  asJson,
  validateInput,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
import type {
  PromptConfiguration,
  PromptInput,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { createLifecycle } from "./lifecycle.server";
import {
  createEngineControl,
  assertEngineDispatch,
} from "./engine-control.server";
import { decodeRun } from "../../../../packages/prompt-optimizer-adapter/src/history.server";
import { runEnvelope } from "./history-store.server";
import { createManagement, assertConfiguration } from "./management.server";
import { randomUUID } from "node:crypto";
import {
  createExecution,
  fail,
  canonical,
  digest,
  type Driver,
  type Connection,
  type RequestRow,
  type Json,
  type Lease,
  type Report,
} from "@zhiqiranxyz/ai-execution";
import {
  validateRegistry,
  type ToolDefinition,
  type ToolPorts,
  type Resource,
  ToolError,
} from "@zhiqiranxyz/tool-contracts";
import type { GrantStore, Grant } from "./delegation.server";
export type ToolConfig = {
  engineBuild: string;
  adapterVersion: string;
  upstreamCommit: string;
  templateVersion: string;
  modelConfigDigest: string;
  messageAssemblyVersion: string;
  schemaVersion: string;
  provider: string;
  safeIdempotency: boolean;
  priceVersion: string;
  maxCost: number;
};
type DefinitionRow = {
  id: string;
  route_base: string;
  title: string;
  display_order: number;
  status: ToolDefinition["status"];
  sections: ToolDefinition["sections"];
  operations: string[];
  configuration: ToolConfig;
  revision: number;
};
const def = (d: DefinitionRow): ToolDefinition => ({
  id: d.id,
  routeBase: d.route_base,
  title: d.title,
  order: d.display_order,
  status: d.status,
  sections: d.sections,
});
async function event(
  c: Connection,
  r: RequestRow,
  type: string,
  payload: Json,
  at: number,
) {
  await c.query(
    "INSERT INTO tool_run_events(run_id,seq,event_type,payload,created_at) SELECT $1,COALESCE(max(seq),0)+1,$2,$3,$4 FROM tool_run_events WHERE run_id=$1",
    [r.id, type, JSON.stringify(payload), at],
  );
}
export function createToolPersistence(
  driver: Driver,
  now = () => Date.now(),
  options: {
    requireDocumentQa?: boolean;
    documentQaWorker?: boolean;
    adapterAvailable?: (tool: string, cfg: ToolConfig) => Promise<boolean>;
    externalReferencesClear?: (c: Connection, id: string, revision?: number) => Promise<boolean>;
    readerReferences?: (
      schema: string,
    ) => Promise<{ complete: boolean; references: number }>;
  } = {},
) {
  let lifecycle: ReturnType<typeof createLifecycle>;
  let assets: ReturnType<typeof createPromptAssets>;
  async function authorizeTool(c: Connection, owner: string, tool: string) {
    const ok = (
      await c.query(
        "SELECT p.id FROM tool_principals p JOIN tool_entitlements e ON e.owner_id=p.id JOIN tool_definitions d ON d.id=e.tool_id WHERE p.id=$1 AND e.tool_id=$2 AND p.active AND p.expires_at>$3 AND e.active AND e.expires_at>$3 AND d.status<>'disabled' AND d.published",
        [owner, tool, now()],
      )
    ).rows[0];
    if (!ok) fail("NOT_FOUND", 404);
  }
  const one = async <T>(c: Connection, sql: string, args: unknown[] = []) =>
    (await c.query<T>(sql, args)).rows[0];
  async function authorize(
    c: Connection,
    r: Pick<RequestRow, "owner_id" | "entity_id" | "id" | "state">,
  ) {
    await authorizeTool(c, r.owner_id, r.entity_id);
    const prior = await one(c, "SELECT id FROM tool_runs WHERE id=$1", [r.id]);
    if (prior) {
      await lifecycle.live(c, r.id);
      const value = (
        await c.query<{ input: Json }>(
          "SELECT input FROM tool_runs WHERE id=$1",
          [r.id],
        )
      ).rows[0]?.input as unknown as {
        assetRef?: import("../../../../packages/prompt-optimizer-adapter/src/asset-contract").PromptReference;
      };
      if (value?.assetRef) await assets.readRef(c, r.owner_id, value.assetRef);
    }
  }
  const businessComparison = (
    r: Pick<RequestRow, "operation" | "snapshot" | "entity_id">,
  ) =>
    r.entity_id === "prompt-optimizer" &&
    r.operation === "compare" &&
    (r.snapshot as unknown as PromptConfiguration).messageAssemblyVersion ===
      comparisonAssemblyVersion;
  async function comparisonSource(c: Connection, owner: string, id: string) {
    const r = await own(c, owner, "prompt-optimizer", id),
      node = await lifecycle.live(c, id);
    const row = await one<{
      input: Json;
      read_schema: string;
      sample: boolean;
    }>(c, "SELECT input,read_schema,sample FROM tool_runs WHERE id=$1", [id]);
    if (
      !["optimize", "iterate"].includes(r.operation) ||
      r.state !== "succeeded" ||
      row.sample ||
      digest({ input: row.input, operation: r.operation }) !== r.input_digest
    )
      fail("INVALID_COMPARISON_SOURCE", 400);
    const view = decodeRun(
      await runEnvelope(c, r, row),
      owner,
      "prompt-optimizer",
    );
    const input = row.input as unknown as Extract<
      PromptInput,
      { operation: "optimize" | "iterate" }
    >;
    validateInput(input);
    const output = view.steps[0]?.output as { text?: string };
    if (!output?.text) fail("INVALID_COMPARISON_SOURCE", 400);
    return {
      id,
      revision: node.revision,
      mode: input.mode,
      originalPrompt: input.prompt,
      optimizedPrompt: output.text!,
    };
  }
  async function loadComparison(c: Connection, r: RequestRow) {
    const row = await one<{
      spec: ComparisonSpec;
      spec_digest: string;
      comparison: Json | null;
      comparison_digest: string | null;
    }>(c, "SELECT * FROM tool_prompt_comparisons WHERE run_id=$1", [r.id]);
    if (!row) return fail("STORED_COMPARISON_INTEGRITY");
    assertComparisonSpec(row.spec, row.spec_digest);
    const stored = await one<{ input: Json }>(
      c,
      "SELECT input FROM tool_runs WHERE id=$1",
      [r.id],
    );
    if (
      digest({ input: stored.input, operation: r.operation }) !== r.input_digest
    )
      fail("STORED_INPUT_INTEGRITY");
    validateCompareInput(stored.input);
    const expected = await assembleComparison(
      r.snapshot as unknown as PromptConfiguration,
      stored.input,
      await comparisonSource(c, r.owner_id, stored.input.sourceRunId),
    );
    if (digest(expected as unknown as Json) !== row.spec_digest)
      fail("STORED_COMPARISON_INTEGRITY");
    return row;
  }
  const execution = createExecution(
    driver,
    {
      authorize,
      async beforeClaim(c, r) {
        const version = (r.snapshot as unknown as ToolConfig).adapterVersion;
        if (r.entity_id === documentQaTool &&
            (version === documentQaIntake ||
             (version === documentQaExecution && !options.documentQaWorker) ||
             (options.requireDocumentQa && version !== documentQaExecution)))
          fail("DOCUMENT_QA_WORKER_PENDING", 501);
        if (r.entity_id === "prompt-optimizer")
          await assertEngineDispatch(c, r.snapshot);
      },
      async create(c, r, input) {
        if (r.category !== "tool") fail("WRONG_EXECUTION_DOMAIN");
        const d = await one<DefinitionRow>(
          c,
          "SELECT * FROM tool_definitions WHERE id=$1",
          [r.entity_id],
        );
        if (d.status !== "enabled" || !d.operations.includes(r.operation))
          fail("TOOL_OPERATION_NOT_AVAILABLE", 501);
        if (r.entity_id === documentQaTool && options.requireDocumentQa &&
            (r.operation !== "qa" || ![documentQaIntake, documentQaExecution].includes(d.configuration.adapterVersion)))
          fail("DOCUMENT_QA_INTAKE_NOT_CONFIGURED", 501);
        if (digest(r.snapshot) !== digest(d.configuration as unknown as Json))
          fail("ENGINE_CONFIGURATION_CHANGED");
        if (r.entity_id === "prompt-optimizer")
          await assertEngineDispatch(c, r.snapshot);
        const qaIntake = r.entity_id === documentQaTool && [documentQaIntake, documentQaExecution].includes(d.configuration.adapterVersion);
        const label = qaIntake ? "资料问答" : "工具运行";
        await c.query(
          "INSERT INTO tool_runs(id,owner_id,tool_id,input,label,read_schema) VALUES($1,$2,$3,$4,$5,'tool-run-v1')",
          [r.id, r.owner_id, r.entity_id, JSON.stringify(input), label],
        );
        await c.query(
          "INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest) VALUES($1,$2,$3,'run',1,$4,$5)",
          [r.id, r.owner_id, r.entity_id, label, r.input_digest],
        );
        if (qaIntake) await documentQa.bind(c, r.owner_id, r.id, input);
        if (
          r.entity_id === "prompt-optimizer" &&
          r.operation === "iterate" &&
          (r.snapshot as unknown as PromptConfiguration).prompt?.model
            ?.contextWindowTokens !== undefined
        ) {
          const value = input as unknown as Extract<
            PromptInput,
            { operation: "optimize" | "iterate" }
          >;
          if (!value.sourceRunId) fail("ITERATION_SOURCE_REQUIRED", 400);
          const source = await own(
            c,
            r.owner_id,
            r.entity_id,
            value.sourceRunId!,
          );
          const sourceNode = await lifecycle.live(c, source.id);
          const prior = await one<{ input: Json }>(
            c,
            "SELECT input FROM tool_runs WHERE id=$1",
            [source.id],
          );
          const result = await one<{ output: Json; output_digest: string }>(
            c,
            "SELECT output,output_digest FROM tool_run_steps WHERE run_id=$1 AND step='main' AND state='succeeded'",
            [source.id],
          );
          const original = prior.input as unknown as Extract<
            PromptInput,
            { operation: "optimize" | "iterate" }
          >;
          if (
            source.state !== "succeeded" ||
            !["optimize", "iterate"].includes(source.operation) ||
            !result ||
            digest(result.output) !== result.output_digest ||
            (result.output as { text?: string }).text !== value.lastPrompt ||
            original.mode !== value.mode ||
            original.prompt !== value.prompt ||
            digest(asJson(original.assetRef ?? null)) !==
              digest(asJson(value.assetRef ?? null)) ||
            digest((original.variables ?? {}) as Json) !==
              digest((value.variables ?? {}) as Json)
          )
            fail("ITERATION_SOURCE_MISMATCH", 400);
          await c.query(
            "INSERT INTO tool_resource_dependencies VALUES($1,$2,$3)",
            [r.id, source.id, sourceNode.revision],
          );
        }
        const fromAsset = (
          input as unknown as {
            assetRef?: import("../../../../packages/prompt-optimizer-adapter/src/asset-contract").PromptReference;
          }
        ).assetRef;
        if (fromAsset) {
          if (r.entity_id !== "prompt-optimizer") fail("NOT_FOUND", 404);
          const origin = await assets.readRef(c, r.owner_id, fromAsset);
          const node = await lifecycle.live(c, origin.v.id);
          await c.query(
            "INSERT INTO tool_resource_dependencies VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            [r.id, origin.v.id, node.revision],
          );
        }
        if (businessComparison(r)) {
          validateCompareInput(input);
          const spec = await assembleComparison(
            r.snapshot as unknown as PromptConfiguration,
            input,
            await comparisonSource(c, r.owner_id, input.sourceRunId),
          );
          await c.query(
            "INSERT INTO tool_prompt_comparisons(run_id,assembly_version,spec,spec_digest,created_at) VALUES($1,$2,$3,$4,$5)",
            [
              r.id,
              spec.contract,
              JSON.stringify(spec),
              digest(spec as unknown as Json),
              now(),
            ],
          );
          await c.query(
            "INSERT INTO tool_resource_dependencies VALUES($1,$2,$3)",
            [r.id, spec.source.id, spec.source.revision],
          );
        }
        for (const [i, s] of (r.operation === "compare"
          ? ["A", "B"]
          : ["main"]
        ).entries())
          await c.query(
            "INSERT INTO tool_run_steps(run_id,step,ordinal,state) VALUES($1,$2,$3,'pending')",
            [r.id, s, i],
          );
      },
      async beforeStep(c, r, step) {
        if (businessComparison(r)) await loadComparison(c, r);
        if (r.entity_id === "prompt-optimizer")
          await assertEngineDispatch(c, r.snapshot);
        const d = await one<DefinitionRow>(
          c,
          "SELECT * FROM tool_definitions WHERE id=$1",
          [r.entity_id],
        );
        if (d.status !== "enabled" || !d.operations.includes(r.operation))
          fail("TOOL_OPERATION_NOT_AVAILABLE", 501);
        const s = await one<{ state: string; ordinal: number }>(
          c,
          "SELECT * FROM tool_run_steps WHERE run_id=$1 AND step=$2",
          [r.id, step],
        );
        if (!s || s.state !== "pending") fail("STEP_NOT_PENDING");
        if (
          (
            await c.query(
              "SELECT step FROM tool_run_steps WHERE run_id=$1 AND ordinal<$2 AND state<>'succeeded'",
              [r.id, s.ordinal],
            )
          ).rows.length
        )
          fail("STEP_ORDER");
      },
      async saveStep(c, r, d, output, evidence) {
        const comparison = businessComparison(r)
          ? await loadComparison(c, r)
          : null;
        if (comparison) {
          const spec = comparison.spec,
            proof = evidence as {
              messagesDigest?: string;
              modelConfigDigest?: string;
              engineBuild?: string;
              adapterVersion?: string;
              messageAssemblyVersion?: string;
            };
          if (
            !["A", "B"].includes(d.step) ||
            !proof ||
            proof.messagesDigest !== spec.messagesDigest[d.step as "A" | "B"] ||
            proof.modelConfigDigest !== spec.conditions.modelConfigDigest ||
            proof.engineBuild !== spec.conditions.engineBuild ||
            proof.adapterVersion !== spec.conditions.adapterVersion ||
            proof.messageAssemblyVersion !== spec.contract
          )
            fail("COMPARISON_CONDITIONS_MISMATCH");
        }
        // This port receives server-validated output from a trusted adapter (F10/F11), never browser JSON.
        if (output === null || canonical(output) === '""') fail("EMPTY_OUTPUT");
        await c.query(
          "UPDATE tool_run_steps SET state='succeeded',output=$3,output_digest=$4,dispatch_id=$5 WHERE run_id=$1 AND step=$2 AND state='pending'",
          [r.id, d.step, JSON.stringify(output), digest(output), d.id],
        );
        const steps = (
          await c.query<{
            step: string;
            state: string;
            output: Json;
            output_digest: string | null;
          }>(
            "SELECT step,state,output,output_digest FROM tool_run_steps WHERE run_id=$1 ORDER BY ordinal",
            [r.id],
          )
        ).rows;
        if (comparison && steps.every((s) => s.state === "succeeded")) {
          const record = comparisonRecord(r.id, comparison.spec, steps),
            recordDigest = digest(record as unknown as Json);
          if (comparison.comparison !== null)
            fail("COMPARISON_ALREADY_FINALIZED");
          await c.query(
            "UPDATE tool_prompt_comparisons SET comparison=$2,comparison_digest=$3 WHERE run_id=$1",
            [r.id, JSON.stringify(record), recordDigest],
          );
          return {
            done: true,
            result: { comparisonId: r.id, comparisonDigest: recordDigest },
          };
        }
        return {
          done: steps.every((s) => s.state === "succeeded"),
          result: steps.map((s) => ({ step: s.step, output: s.output })),
        };
      },
      event: async (c, r, t, p) => {
        await event(c, r, t, p, now());
      },
    },
    now,
  );
  lifecycle = createLifecycle(
    driver,
    execution.transaction,
    (work) => execution.authorizationChange("tool", work),
    authorizeTool,
    now,
    options.externalReferencesClear,
    async (c, id) => {
      if ((await lifecycle.node(c,id))?.tool_id === documentQaTool &&
          (await one<{name:string|null}>(c,"SELECT to_regclass('public.tool_qa_run_sources') name")).name)
        await c.query("DELETE FROM tool_qa_run_sources WHERE run_id=$1",[id]);
      // Older schemas have no comparison content. Schema discovery never runs DDL.
      if (
        (
          await c.query<{ name: string | null }>(
            "SELECT to_regclass('public.tool_prompt_comparisons') name",
          )
        ).rows[0].name
      )
        await c.query(
          "UPDATE tool_prompt_comparisons SET spec='{}',comparison=NULL,purged=true WHERE run_id=$1",
          [id],
        );
    },
    {
      changed: (c, id, action) => assets.lifecycleChanged(c, id, action),
      beforePurge: async (c,id) => {
        await assets.preparePurge(c,id);
        if ((await lifecycle.node(c,id))?.tool_id === documentQaTool)
          await documentQa.reclaim(c,id);
      },
    },
  );
  const documentQa = createDocumentQa(
    execution.transaction, (work) => execution.authorizationChange("tool", work), authorizeTool, now,
  );
  const management = createManagement(
    execution.transaction,
    (work) => execution.authorizationChange("tool", work),
    now,
    options.adapterAvailable,
  );
  async function own(c: Connection, owner: string, tool: string, id: string) {
    const r = await one<RequestRow>(
      c,
      "SELECT q.* FROM xyz_ai_requests q JOIN tool_runs r ON r.id=q.id WHERE q.id=$1 AND r.owner_id=$2 AND r.tool_id=$3 AND NOT r.deleted",
      [id, owner, tool],
    );
    if (!r) fail("NOT_FOUND", 404);
    await authorize(c, r);
    return r;
  }
  async function metadata(c: Connection, id: string): Promise<Resource | null> {
    try {
      return lifecycle.dto(await lifecycle.live(c, id));
    } catch (e) {
      if ((e as { code?: string }).code === "NOT_FOUND") return null;
      throw e;
    }
  }
  const ports: ToolPorts = {
    registry: () =>
      driver.transaction(async (c) =>
        ((list: ToolDefinition[]) =>
          list.length ? validateRegistry(list) : [])(
          (
            await c.query<DefinitionRow>(
              "SELECT * FROM tool_definitions WHERE published ORDER BY display_order,id",
            )
          ).rows.map(def),
        ),
      ),
    identityActive: (id) =>
      driver.transaction(
        async (c) =>
          !!(await one(
            c,
            "SELECT id FROM tool_principals WHERE id=$1 AND active AND expires_at>$2",
            [id, now()],
          )),
      ),
    entitled: (owner, tool) =>
      driver.transaction(
        async (c) =>
          !!(await one(
            c,
            "SELECT owner_id FROM tool_entitlements WHERE owner_id=$1 AND tool_id=$2 AND active AND expires_at>$3",
            [owner, tool, now()],
          )),
      ),
    resources: (owner, tool, kind) =>
      driver.transaction(async (c) => {
        const ids = (
          await c.query<{ id: string }>(
            "SELECT id FROM tool_lifecycle_resources WHERE owner_id=$1 AND tool_id=$2 AND kind=$3 AND deleted_at IS NULL AND NOT purged ORDER BY id",
            [owner, tool, kind],
          )
        ).rows;
        return (
          await Promise.all(ids.map(async (x) => await metadata(c, x.id)))
        ).filter((r): r is Resource => r !== null);
      }),
    resource: (id) => driver.transaction((c) => metadata(c, id)),
  };
  const grants: GrantStore = {
    put: (g, h) =>
      driver.transaction(async (c) => {
        await c.query("INSERT INTO tool_delegation_grants VALUES($1,$2,$3)", [
          g.id,
          h,
          JSON.stringify(g),
        ]);
      }),
    get: (id) =>
      driver.transaction(
        async (c) =>
          (
            await one<{ payload: Grant }>(
              c,
              "SELECT payload FROM tool_delegation_grants WHERE id=$1",
              [id],
            )
          )?.payload ?? null,
      ),
    revokeIssuer: (h) =>
      driver.transaction(async (c) => {
        await c.query(
          "DELETE FROM tool_delegation_grants WHERE issuer_hash=$1",
          [h],
        );
      }),
  };
  async function createRun(
    owner: string,
    tool: string,
    input: { operation: string; idempotencyKey: string; input: Json },
    requireWorkshop = false,
  ) {
    if (
      !input ||
      Object.keys(input).some(
        (k) => !["operation", "idempotencyKey", "input"].includes(k),
      ) ||
      !["optimize", "iterate", "compare", "qa"].includes(input.operation)
    )
      throw new ToolError("INVALID_REQUEST");
    const accepted = await driver.transaction(async (c) => {
      const prior = await one<RequestRow>(
        c,
        "SELECT * FROM xyz_ai_requests WHERE owner_id=$1 AND category='tool' AND entity_id=$2 AND idempotency_key=$3",
        [owner, tool, input.idempotencyKey],
      );
      if (!prior) return null;
      await authorize(c, prior);
      if (
        digest({ input: input.input, operation: input.operation }) !==
        prior.input_digest
      )
        fail("IDEMPOTENCY_CONFLICT");
      return publicRun(prior);
    });
    if (accepted) return accepted; // Ambiguous POST confirmation keeps the original frozen profile even after a switch.
    const configuration = await driver.transaction(async (c) => {
      await authorize(c, {
        owner_id: owner,
        entity_id: tool,
        id: randomUUID(),
        state: "queued",
      });
      const d = await one<DefinitionRow>(
        c,
        "SELECT * FROM tool_definitions WHERE id=$1",
        [tool],
      );
      if (d.status !== "enabled" || !d.operations.includes(input.operation))
        fail("TOOL_OPERATION_NOT_AVAILABLE", 501);
      const cfg = d.configuration;
      assertConfiguration(cfg);
      if (
        requireWorkshop ||
        (cfg as unknown as PromptConfiguration).prompt?.model
          ?.contextWindowTokens !== undefined
      )
        await validateWorkshopInput(
          cfg as unknown as PromptConfiguration,
          input.operation,
          input.input,
        );
      if (
        input.operation === "compare" &&
        (cfg as unknown as PromptConfiguration).messageAssemblyVersion ===
          comparisonAssemblyVersion
      ) {
        validateCompareInput(input.input);
        await assembleComparison(
          cfg as unknown as PromptConfiguration,
          input.input,
          await comparisonSource(c, owner, input.input.sourceRunId),
        );
      }
      return cfg;
    });
    return publicRun(
      await execution.create({
        ownerId: owner,
        category: "tool",
        entityId: tool,
        operation: input.operation,
        idempotencyKey: input.idempotencyKey,
        input: input.input,
        snapshot: configuration as unknown as Json,
      }),
    );
  }
  const runs = {
    create: createRun,
    read: (owner: string, tool: string, id: string) =>
      driver.transaction(async (c) => {
        const r = await own(c, owner, tool, id);
        const steps = (
          await c.query<{ step: string; state: string; output: Json }>(
            "SELECT step,state,output FROM tool_run_steps WHERE run_id=$1 ORDER BY ordinal",
            [id],
          )
        ).rows;
        return {
          ...publicRun(r),
          revision: (await lifecycle.live(c, id)).revision,
          sample: (await lifecycle.live(c, id)).sample,
          steps,
          partial:
            r.state !== "succeeded" &&
            steps.some((s) => s.state === "succeeded"),
        };
      }),
    events: (
      owner: string,
      tool: string,
      id: string,
      after: number,
      guard?: { resourceRevision: number; toolRevision: number },
    ) =>
      driver.transaction(async (c) => {
        if (!Number.isSafeInteger(after) || after < 0)
          fail("INVALID_EVENT_CURSOR", 400);
        const r = await own(c, owner, tool, id),
          n = await lifecycle.live(c, id);
        const d = await one<{ revision: number }>(
          c,
          "SELECT revision FROM tool_definitions WHERE id=$1",
          [tool],
        );
        if (
          guard &&
          (n.revision !== guard.resourceRevision ||
            d.revision !== guard.toolRevision)
        )
          fail("STREAM_ACCESS_CHANGED", 403);
        const max = Number(
          (
            await one<{ seq: number }>(
              c,
              "SELECT COALESCE(max(seq),0) seq FROM tool_run_events WHERE run_id=$1",
              [id],
            )
          ).seq,
        );
        if (after > max) fail("EVENT_CURSOR_AHEAD");
        const rows = (
          await c.query<{
            seq: number;
            event_type: string;
            payload: { step?: string; code?: string };
          }>(
            "SELECT seq,event_type,payload FROM tool_run_events WHERE run_id=$1 AND seq>$2 ORDER BY seq LIMIT 1",
            [id, after],
          )
        ).rows;
        if (rows[0] && rows[0].seq !== after + 1)
          fail("EVENT_SEQUENCE_GAP", 503);
        const events = rows.map((e) => ({
          seq: e.seq,
          type: [
            "queued",
            "claimed",
            "dispatching",
            "step_completed",
            "succeeded",
            "failed",
            "canceled",
            "timed_out",
            "uncertain",
          ].includes(e.event_type)
            ? e.event_type
            : "updated",
          ...(["A", "B", "main"].includes(e.payload?.step ?? "")
            ? { step: e.payload.step }
            : {}),
          ...(/^[A-Z_]{1,80}$/.test(e.payload?.code ?? "")
            ? { code: e.payload.code }
            : {}),
        }));
        return {
          events,
          guard: { resourceRevision: n.revision, toolRevision: d.revision },
          terminal: !["queued", "running", "dispatching"].includes(r.state),
          last: max,
        };
      }),
    cancel: async (owner: string, tool: string, id: string) => {
      await driver.transaction((c) => own(c, owner, tool, id));
      return publicRun(await execution.cancel(owner, id));
    },
  };
  const administration = {
    register: async (
      list: (ToolDefinition & {
        operations: string[];
        configuration: ToolConfig;
      })[],
    ) => {
      validateRegistry(list);
      return execution.authorizationChange("tool", async (c) => {
        for (const d of list) {
          const prior = await one<{ route_base: string }>(
            c,
            "SELECT route_base FROM tool_definitions WHERE id=$1",
            [d.id],
          );
          if (prior && prior.route_base !== d.routeBase)
            fail("STABLE_ROUTE_CONFLICT");
          if (
            !Array.isArray(d.operations) ||
            d.operations.some(
              (o) => !["optimize", "iterate", "compare", "qa"].includes(o),
            )
          )
            fail("INVALID_OPERATIONS");
          await c.query(
            "INSERT INTO tool_definitions(id,route_base,title,display_order,status,sections,operations,configuration,published) VALUES($1,$2,$3,$4,$5,$6,$7,$8,false) ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,display_order=EXCLUDED.display_order,status=EXCLUDED.status,sections=EXCLUDED.sections,operations=EXCLUDED.operations,configuration=EXCLUDED.configuration,revision=tool_definitions.revision+1",
            [
              d.id,
              d.routeBase,
              d.title,
              d.order,
              d.status,
              JSON.stringify(d.sections),
              JSON.stringify(d.operations),
              JSON.stringify(d.configuration),
            ],
          );
        }
      });
    },
    identity: (event: unknown) =>
      execution.authorizationChange("tool",async (c) => { await recordToolIdentity(c,event,now()); }),
    principal: (id: string, enabled: boolean, expiresAt: number) =>
      execution.authorizationChange("tool", async (c) => {
        const prior = await one<{active:boolean;expires_at:number}>(c,
          "SELECT active,expires_at FROM tool_principals WHERE id=$1",[id]);
        if (enabled && (await one<{name:string|null}>(c,"SELECT to_regclass('public.tool_identity_events') name")).name) {
          const event = await one<{status:string}>(c,"SELECT status FROM tool_identity_events WHERE owner_id=$1",[id]);
          if (event && event.status !== "active") fail("IDENTITY_NOT_ACTIVE",403);
        }
        await c.query(
          "INSERT INTO tool_principals VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET active=EXCLUDED.active,expires_at=EXCLUDED.expires_at",
          [id, enabled, expiresAt],
        );
        if (!enabled || (prior?.active && Number(prior.expires_at)<=now())) await invalidateToolRights(c,id,null,now());
      }),
    entitlement: (
      owner: string,
      tool: string,
      enabled: boolean,
      expiresAt: number,
    ) =>
      execution.authorizationChange("tool", async (c) => {
        const prior = await one<{active:boolean;expires_at:number}>(c,
          "SELECT active,expires_at FROM tool_entitlements WHERE owner_id=$1 AND tool_id=$2",[owner,tool]);
        await c.query(
          "INSERT INTO tool_entitlements(owner_id,tool_id,active,expires_at) VALUES($1,$2,$3,$4) ON CONFLICT(owner_id,tool_id) DO UPDATE SET active=EXCLUDED.active,expires_at=EXCLUDED.expires_at,revision=tool_entitlements.revision+1",
          [owner, tool, enabled, expiresAt],
        );
        if (!enabled || (prior?.active && Number(prior.expires_at)<=now())) await invalidateToolRights(c,owner,tool,now());
      }),
  };
  async function readWorkshop(c: Connection, owner: string, id: string) {
    const r = await own(c, owner, "prompt-optimizer", id);
    if (
      !["optimize", "iterate"].includes(r.operation) &&
      !businessComparison(r)
    )
      fail("NOT_FOUND", 404);
    const node = await lifecycle.live(c, id);
    const row = await one<{
      input: Json;
      read_schema: string;
      sample: boolean;
    }>(c, "SELECT input,read_schema,sample FROM tool_runs WHERE id=$1", [id]);
    if (digest({ input: row.input, operation: r.operation }) !== r.input_digest)
      fail("STORED_INPUT_INTEGRITY");
    const input = row.input as unknown as
      | Extract<PromptInput, { operation: "optimize" | "iterate" }>
      | CompareInput;
    if (input.operation === "compare") validateCompareInput(input);
    else validateInput(input);
    const view = decodeRun(
      await runEnvelope(c, r, row),
      owner,
      "prompt-optimizer",
    );
    let comparison: ComparisonView | null = null;
    if (businessComparison(r)) {
      const stored = await loadComparison(c, r),
        spec = stored.spec;
      if (stored.comparison !== null) {
        const rows = (
          await c.query<{
            step: string;
            state: string;
            output: Json;
            output_digest: string | null;
          }>(
            "SELECT step,state,output,output_digest FROM tool_run_steps WHERE run_id=$1 ORDER BY ordinal",
            [id],
          )
        ).rows;
        const expected = comparisonRecord(r.id, spec, rows);
        if (
          digest(stored.comparison) !== stored.comparison_digest ||
          digest(expected as unknown as Json) !== stored.comparison_digest
        )
          fail("STORED_COMPARISON_INTEGRITY");
      }
      if ((r.state === "succeeded") !== (stored.comparison !== null))
        fail("STORED_COMPARISON_INTEGRITY");
      const cfg = r.snapshot as unknown as PromptConfiguration;
      comparison = {
        sourceRunId: spec.source.id,
        mode: spec.source.mode,
        originalPrompt: spec.source.originalPrompt,
        optimizedPrompt: spec.source.optimizedPrompt,
        testInput: spec.testInput,
        variables: spec.variables,
        conditions: {
          modelId: cfg.prompt.model.modelId,
          temperature: cfg.prompt.model.temperature,
          maxOutputTokens: cfg.prompt.model.maxOutputTokens,
          engineBuild: cfg.engineBuild,
          adapterVersion: cfg.adapterVersion,
          messageAssemblyVersion: spec.contract,
          messagesDigest: spec.messagesDigest,
        },
        completed: stored.comparison !== null,
        recordDigest: stored.comparison_digest,
      };
    }
    return {
      comparison,
      run: {
        ...publicRun(r),
        revision: node.revision,
        sample: view.sample,
        partial: view.partial,
        steps: view.steps.map((s) => ({
          step: s.step,
          state: s.state,
          output: s.output,
        })),
      },
      input,
    };
  }
  const workshop = {
    async describe(owner: string) {
      return driver.transaction(async (c) => {
        await authorizeTool(c, owner, "prompt-optimizer");
        const d = await one<DefinitionRow>(
          c,
          "SELECT * FROM tool_definitions WHERE id='prompt-optimizer'",
        );
        try {
          if (d.status !== "enabled") return { ready: false as const };
          const cfg = d.configuration as unknown as PromptConfiguration;
          assertWorkshopConfiguration(cfg);
          await assertEngineDispatch(c, cfg as unknown as Json);
          return {
            ready: true as const,
            compareReady:
              cfg.messageAssemblyVersion === comparisonAssemblyVersion,
            maxOutputTokens: cfg.prompt.model.maxOutputTokens,
            contextWindowTokens: cfg.prompt.model.contextWindowTokens!,
          };
        } catch {
          return { ready: false as const };
        }
      });
    },
    comparisonSpec: (owner: string, id: string) =>
      driver.transaction(async (c) => {
        const r = await own(c, owner, "prompt-optimizer", id);
        if (!businessComparison(r)) fail("NOT_FOUND", 404);
        return (await loadComparison(c, r)).spec;
      }),
    create: (
      owner: string,
      input: { operation: string; idempotencyKey: string; input: Json },
    ) => createRun(owner, "prompt-optimizer", input, true),
    read: (owner: string, id: string) =>
      driver.transaction((c) => readWorkshop(c, owner, id)),
  };
  assets = createPromptAssets(
    driver,
    execution.transaction,
    authorizeTool,
    lifecycle,
    now,
    comparisonSource,
    options.externalReferencesClear ?? (async () => false),
  );
  const engines = createEngineControl(
    execution.transaction,
    now,
    options.readerReferences,
    {
      issues: (c) => assets.compatibilityIssues(c),
      references: (c, schema) => assets.readerReferences(c, schema),
    },
  );
  const history = {
    list: (owner: string, deleted = false, cursor?: string) =>
      driver.transaction(async (c) => {
        await authorizeTool(c, owner, "prompt-optimizer");
        const after = decodeCursor(cursor);
        const rows = (
          await c.query<
            RequestRow & {
              label: string;
              sample: boolean;
              revision: number;
              restore_until: number | null;
            }
          >(
            "SELECT q.*,t.label,t.sample,l.revision,l.restore_until FROM xyz_ai_requests q JOIN tool_runs t ON t.id=q.id JOIN tool_lifecycle_resources l ON l.id=q.id WHERE q.owner_id=$1 AND q.entity_id=$5 AND NOT l.purged AND (l.deleted_at IS NOT NULL)=$2 AND (q.created_at<$3 OR (q.created_at=$3 AND q.id<$4)) ORDER BY q.created_at DESC,q.id DESC LIMIT 51",
            [owner, deleted, after.time, after.id, "prompt-optimizer"],
          )
        ).rows;
        const items = [];
        for (const row of rows.slice(0, 50)) {
          try {
            if (!deleted) await own(c, owner, "prompt-optimizer", row.id);
            items.push({
              id: row.id,
              label: row.label,
              operation: row.operation,
              state: row.state,
              sample: row.sample,
              createdAt: Number(row.created_at),
              resourceRevision: row.revision,
              restoreUntil:
                row.restore_until === null ? null : Number(row.restore_until),
            });
          } catch (e) {
            if ((e as { status?: number }).status !== 404) throw e;
          }
        }
        return {
          items,
          nextCursor:
            rows.length > 50
              ? encodeCursor(Number(rows[49].created_at), rows[49].id)
              : null,
          limit: 50,
        };
      }),
    detail: (owner: string, id: string) =>
      driver.transaction(async (c) => {
        const r = await own(c, owner, "prompt-optimizer", id),
          node = await lifecycle.live(c, id);
        const info = await one<{
          input: Json;
          read_schema: string;
          sample: boolean;
        }>(c, "SELECT input,read_schema,sample FROM tool_runs WHERE id=$1", [
          id,
        ]);
        const view = decodeRun(
          await runEnvelope(c, r, info),
          owner,
          "prompt-optimizer",
        );
        if (
          !info.sample &&
          digest({ input: info.input, operation: r.operation }) !==
            r.input_digest
        )
          fail("STORED_INPUT_INTEGRITY");
        const snapshot = r.snapshot as unknown as PromptConfiguration,
          typed =
            !info.sample &&
            snapshot.schemaVersion === "prompt-result-v1" &&
            (info.input as { operation?: string })?.operation === r.operation;
        const result = typed
          ? await readWorkshop(c, owner, id)
          : {
              comparison: null,
              run: {
                ...publicRun(r),
                revision: node.revision,
                sample: view.sample,
                partial: view.partial,
                steps: view.steps.map((s) => ({
                  step: s.step,
                  state: s.state,
                  output: s.output,
                })),
              },
              input: info.input,
            };
        const fees = await one<{
          known: number;
          reserved: number;
          unknown: number;
        }>(
          c,
          "SELECT COALESCE(sum(cost_actual),0) known,COALESCE(sum(cost_reserved),0) reserved,count(*) FILTER(WHERE cost_actual IS NULL) unknown FROM xyz_ai_dispatches WHERE request_id=$1",
          [id],
        );
        const attempts = await one<{ n: number }>(
          c,
          "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1",
          [id],
        );
        const versions: Record<string, string> = {};
        for (const key of [
          "engineBuild",
          "adapterVersion",
          "upstreamCommit",
          "templateVersion",
          "modelConfigDigest",
          "messageAssemblyVersion",
          "schemaVersion",
        ])
          if (typeof (r.snapshot as Record<string, Json>)[key] === "string")
            versions[key] = String((r.snapshot as Record<string, Json>)[key]);
        return {
          ...result,
          compatibleLegacy: !typed,
          versions,
          createdAt: Number(r.created_at),
          accounting: {
            attempts: Number(attempts.n),
            costActualKnown: Number(fees.known),
            costReserved: Number(fees.reserved),
            costUnknown: Number(fees.unknown) > 0,
            successCharged: r.success_charged,
          },
        };
      }),
    readRun: (owner: string, tool: string, id: string) =>
      driver.transaction(async (c) => {
        const r = await own(c, owner, tool, id);
        const info = await one<{ read_schema: string; sample: boolean }>(
          c,
          "SELECT read_schema,sample FROM tool_runs WHERE id=$1",
          [id],
        );
        return decodeRun(await runEnvelope(c, r, info), owner, tool);
      }),
  };
  return {
    documentQa,
    assets,
    engines,
    workshop,
    history,
    driver,
    ports,
    grants,
    runs,
    execution,
    authorize,
    own,
    now,
    administration,
    lifecycle,
    management,
  };
}
export function publicRun(r: RequestRow) {
  return {
    id: r.id,
    toolId: r.entity_id,
    operation: r.operation,
    state: r.state,
    createdAt: Number(r.created_at),
    queueDeadline: Number(r.queue_deadline),
    executionDeadline:
      r.execution_deadline === null ? null : Number(r.execution_deadline),
    result: r.result,
    errorCode: r.error_code,
  };
}
export type ToolPersistence = ReturnType<typeof createToolPersistence>;
// Outbound execution is injected by the trusted server adapter; no SDK or fetch here.
export async function sendOnce(
  store: ToolPersistence,
  lease: Lease,
  spec: Parameters<ToolPersistence["execution"]["prepare"]>[1],
  transport: (
    intent: Awaited<ReturnType<ToolPersistence["execution"]["prepare"]>>,
    signal: AbortSignal,
  ) => Promise<Report>,
  signal: AbortSignal,
) {
  if (signal.aborted) fail("WORKER_STOPPED");
  const intent = await store.execution.prepare(lease, spec);
  if (signal.aborted) {
    await store.execution.notSent(lease, intent.attemptId);
    return intent;
  }
  const stop = new AbortController(),
    combined = AbortSignal.any([signal, stop.signal]);
  let heartbeatPending = false;
  const heartbeat = setInterval(async () => {
    if (heartbeatPending) return;
    heartbeatPending = true;
    try {
      await store.execution.heartbeat(lease);
    } catch {
      stop.abort();
    } finally {
      heartbeatPending = false;
    }
  }, 5000);
  const deadline = setTimeout(
    () => {
      stop.abort();
      void store.execution
        .sweep()
        .catch(() => console.error("TOOL_DEADLINE_SWEEP_UNCONFIRMED"));
    },
    Math.max(1, intent.deadline - store.now()),
  );
  let report: Report;
  try {
    report = await transport(intent, combined);
  } catch {
    report = {
      completion: "unknown",
      receiptId: "transport-unknown-" + intent.attemptId,
      cost: null,
    };
  } finally {
    clearInterval(heartbeat);
    clearTimeout(deadline);
  }
  if (combined.aborted) {
    await store.execution.sweep();
    const r = await store.execution.inspect(lease.requestId);
    if (
      ["queued", "running", "dispatching"].includes(r.state) &&
      r.lease_epoch === lease.epoch &&
      r.lease_owner === lease.worker
    )
      await store.execution.cancel(r.owner_id, r.id);
    await store.execution.reconcile(intent.attemptId, report);
    return intent;
  }
  try {
    await store.execution.record(lease, intent.attemptId, report);
  } catch (error) {
    // Stale/canceled workers cannot deliver results; verified cost/end can still be reconciled.
    if (
      ["STALE_LEASE", "STALE_ATTEMPT", "EXECUTION_DEADLINE"].includes(
        (error as { code?: string }).code ?? "",
      )
    ) {
      await store.execution.sweep();
      await store.execution.reconcile(intent.attemptId, report);
    } else if (
      [
        "INVALID_PROVIDER_EVIDENCE",
        "END_EVIDENCE_REQUIRED",
        "PROVIDER_OPERATION_CONFLICT",
        "COST_CONFLICT",
        "RECEIPT_CONFLICT",
        "23505",
      ].includes((error as { code?: string }).code ?? "")
    ) {
      // The receipt could not be atomically attributed to this dispatch. Never
      // deliver its output or guess zero cost/termination; preserve an unknown attempt.
      await store.execution.record(lease, intent.attemptId, {
        completion: "unknown",
        receiptId: "unattributed-" + intent.attemptId,
        cost: null,
        evidence: { code: "PROVIDER_EVIDENCE_NOT_ATTRIBUTABLE" },
      });
    } else throw error;
  }
  return intent;
}
