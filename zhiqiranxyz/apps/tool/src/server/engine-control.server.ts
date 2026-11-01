import { randomUUID } from "node:crypto";
import {
  digest,
  fail,
  type Json,
  type Connection,
  type RequestRow,
} from "@zhiqiranxyz/ai-execution";
import {
  assertSnapshot,
  asJson,
  validId,
  type PromptConfiguration,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
import {
  supportsReadSchema,
  readSchemas,
  decodeRun,
} from "../../../../packages/prompt-optimizer-adapter/src/history.server";
import { runEnvelope } from "./history-store.server";
import {
  loadCore,
  resolveEngine,
} from "../../../../packages/prompt-optimizer-adapter/src/core.server.mjs";
type Transaction = <T>(work: (c: Connection) => Promise<T>) => Promise<T>;
export async function assertEngineDispatch(c: Connection, snapshot?: Json) {
  const policy = (
    await c.query<{ dispatch_enabled: boolean }>(
      "SELECT dispatch_enabled FROM tool_engine_policy WHERE tool_id=$1",
      ["prompt-optimizer"],
    )
  ).rows[0];
  if (!policy?.dispatch_enabled) fail("ENGINE_DISPATCH_PAUSED");
  if (snapshot) {
    const identity = snapshot as {
      engineBuild: string;
      adapterVersion: string;
    };
    const prior = (
      await c.query<{ execution_retired: boolean }>(
        "SELECT execution_retired FROM tool_engine_profiles WHERE engine_build=$1 AND adapter_version=$2 AND execution_retired LIMIT 1",
        [identity.engineBuild, identity.adapterVersion],
      )
    ).rows[0];
    if (prior?.execution_retired) fail("ENGINE_EXECUTABLE_RETIRED");
  }
}
// Trusted server-only control port. No HTTP management, binary download or deployment.
export function createEngineControl(
  transaction: Transaction,
  now: () => number,
  readerAuthority?: (
    schema: string,
  ) => Promise<{ complete: boolean; references: number }>,
  assets: {
    issues: (c: Connection) => Promise<string[]>;
    references: (c: Connection, schema: string) => Promise<number>;
  } = { issues: async () => [], references: async () => 0 },
) {
  const one = async <T>(c: Connection, sql: string, args: unknown[] = []) =>
    (await c.query<T>(sql, args)).rows[0];
  async function issues(c: Connection) {
    const rows = await c.query<{ schema: string }>(
      "SELECT DISTINCT t.read_schema AS schema FROM tool_runs t LEFT JOIN tool_lifecycle_resources l ON l.id=t.id WHERE NOT COALESCE(l.purged,false) UNION SELECT reader_schema AS schema FROM tool_history_references WHERE NOT released AND (retain_until IS NULL OR retain_until>$1)",
      [now()],
    );
    const errors = rows.rows
      .map((r) => r.schema)
      .filter((schema) => !supportsReadSchema(schema));
    const history = (
      await c.query<RequestRow & { read_schema: string; sample: boolean }>(
        "SELECT q.*,t.read_schema,t.sample FROM tool_runs t JOIN xyz_ai_requests q ON q.id=t.id LEFT JOIN tool_lifecycle_resources l ON l.id=t.id WHERE NOT COALESCE(l.purged,false) ORDER BY t.id",
      )
    ).rows;
    for (const r of history) {
      if (!supportsReadSchema(r.read_schema)) continue;
      try {
        decodeRun(await runEnvelope(c, r, r), r.owner_id, r.entity_id);
      } catch {
        errors.push("UNREADABLE_RUN:" + r.id);
      }
    }
    errors.push(...(await assets.issues(c)));
    return errors.sort();
  }
  async function register(c: Connection, cfg: PromptConfiguration) {
    assertSnapshot(cfg);
    const id = digest(asJson(cfg));
    if (
      (
        await c.query(
          "SELECT id FROM tool_engine_profiles WHERE engine_build=$1 AND adapter_version=$2 AND execution_retired LIMIT 1",
          [cfg.engineBuild, cfg.adapterVersion],
        )
      ).rows.length
    )
      fail("ENGINE_EXECUTABLE_RETIRED");
    const previous = await one<{
      configuration: Json;
      execution_retired: boolean;
    }>(
      c,
      "SELECT configuration,execution_retired FROM tool_engine_profiles WHERE id=$1",
      [id],
    );
    if (previous) {
      if (digest(previous.configuration) !== id)
        fail("ENGINE_PROFILE_TAMPERED");
      if (previous.execution_retired) fail("ENGINE_EXECUTABLE_RETIRED");
      return id;
    }
    await c.query(
      "INSERT INTO tool_engine_profiles(id,engine_build,adapter_version,configuration,created_at) VALUES($1,$2,$3,$4,$5)",
      [id, cfg.engineBuild, cfg.adapterVersion, JSON.stringify(cfg), now()],
    );
    return id;
  }
  async function state(c: Connection) {
    const d = await one<{
      configuration: PromptConfiguration;
      revision: number;
    }>(c, "SELECT configuration,revision FROM tool_definitions WHERE id=$1", [
      "prompt-optimizer",
    ]);
    const p = await one<{
      revision: number;
      dispatch_enabled: boolean;
      reason: string;
    }>(c, "SELECT * FROM tool_engine_policy WHERE tool_id=$1", [
      "prompt-optimizer",
    ]);
    if (!d || !p) fail("ENGINE_CONTROL_NOT_CONFIGURED");
    return {
      configuration: d.configuration,
      definitionRevision: d.revision,
      policyRevision: p.revision,
      dispatchEnabled: p.dispatch_enabled,
      reason: p.reason,
    };
  }
  return {
    inspect: () => transaction(state),
    register: (cfg: PromptConfiguration) =>
      transaction((c) => register(c, cfg)),
    async switchProfile(
      next: PromptConfiguration,
      expected: { definitionRevision: number; policyRevision: number },
    ) {
      assertSnapshot(next);
      return transaction(async (c) => {
        const current = await state(c);
        if (
          current.definitionRevision !== expected.definitionRevision ||
          current.policyRevision !== expected.policyRevision
        )
          fail("ENGINE_CONTROL_REVISION_CONFLICT");
        const incompatible = await issues(c),
          from = digest(asJson(current.configuration)),
          to = digest(asJson(next));
        if (incompatible.length) {
          await c.query(
            "UPDATE tool_engine_policy SET dispatch_enabled=false,reason='UNREADABLE_HISTORY',revision=revision+1 WHERE tool_id=$1",
            ["prompt-optimizer"],
          );
          await c.query(
            "INSERT INTO tool_engine_switch_audit VALUES($1,$2,$3,$4,$5,$6,$7)",
            [
              randomUUID(),
              "prompt-optimizer",
              from,
              to,
              "BLOCKED_UNREADABLE_HISTORY",
              JSON.stringify(incompatible),
              now(),
            ],
          );
          return {
            result: "BLOCKED_UNREADABLE_HISTORY" as const,
            issues: incompatible,
            ...(await state(c)),
          };
        }
        // Preserve old profile/worker eligibility; switching creation never rewrites existing runs.
        await register(c, current.configuration);
        await register(c, next);
        await c.query(
          "UPDATE tool_definitions SET configuration=$2,revision=revision+1 WHERE id=$1",
          ["prompt-optimizer", JSON.stringify(next)],
        );
        await c.query(
          "UPDATE tool_engine_policy SET dispatch_enabled=true,reason='COMPATIBLE_FIXED_PROFILE',revision=revision+1 WHERE tool_id=$1",
          ["prompt-optimizer"],
        );
        await c.query(
          "INSERT INTO tool_engine_switch_audit VALUES($1,$2,$3,$4,$5,$6,$7)",
          [
            randomUUID(),
            "prompt-optimizer",
            from,
            to,
            "SWITCHED_FIXED_PROFILE",
            "[]",
            now(),
          ],
        );
        return {
          result: "SWITCHED_FIXED_PROFILE" as const,
          issues: [],
          ...(await state(c)),
        };
      });
    },
    async pause() {
      return transaction(async (c) => {
        await c.query(
          "UPDATE tool_engine_policy SET dispatch_enabled=false,reason='EXPLICIT_COMPATIBILITY_PAUSE',revision=revision+1 WHERE tool_id=$1",
          ["prompt-optimizer"],
        );
        return state(c);
      });
    },
    async retainReference(ref: {
      id: string;
      schema: string;
      kind: "asset" | "history" | "backup";
      retainUntil: number | null;
    }) {
      if (
        !validId(ref.id) ||
        !ref.schema ||
        ref.schema.length > 100 ||
        !["asset", "history", "backup"].includes(ref.kind) ||
        (ref.retainUntil !== null &&
          (!Number.isSafeInteger(ref.retainUntil) || ref.retainUntil <= now()))
      )
        fail("INVALID_HISTORY_REFERENCE");
      return transaction(async (c) => {
        const prior = await one<{
          reader_schema: string;
          kind: string;
          retain_until: number | null;
        }>(c, "SELECT * FROM tool_history_references WHERE id=$1", [ref.id]);
        if (prior) {
          if (
            prior.reader_schema !== ref.schema ||
            prior.kind !== ref.kind ||
            String(prior.retain_until) !== String(ref.retainUntil)
          )
            fail("HISTORY_REFERENCE_CONFLICT");
          return;
        }
        await c.query(
          "INSERT INTO tool_history_references(id,reader_schema,kind,retain_until) VALUES($1,$2,$3,$4)",
          [ref.id, ref.schema, ref.kind, ref.retainUntil],
        );
      });
    },
    async releaseExpiredReference(id: string) {
      return transaction(async (c) => {
        const row = await one<{ retain_until: number | null }>(
          c,
          "SELECT retain_until FROM tool_history_references WHERE id=$1",
          [id],
        );
        if (
          !row ||
          row.retain_until === null ||
          Number(row.retain_until) > now()
        )
          fail("HISTORY_REFERENCE_STILL_RETAINED");
        await c.query(
          "UPDATE tool_history_references SET released=true WHERE id=$1",
          [id],
        );
      });
    },
    async retireExecution(cfg: PromptConfiguration) {
      assertSnapshot(cfg);
      return transaction(async (c) => {
        const current = await state(c);
        const row = await one<{ n: number }>(
          c,
          "SELECT count(*) n FROM xyz_ai_requests WHERE snapshot->>'engineBuild'=$1 AND snapshot->>'adapterVersion'=$2 AND state IN ('queued','running','dispatching')",
          [cfg.engineBuild, cfg.adapterVersion],
        );
        const pending = await one<{ n: number }>(
          c,
          "SELECT count(*) n FROM xyz_ai_dispatch_attempts a JOIN xyz_ai_requests r ON r.id=a.request_id WHERE a.seat_held AND r.snapshot->>'engineBuild'=$1 AND r.snapshot->>'adapterVersion'=$2",
          [cfg.engineBuild, cfg.adapterVersion],
        );
        const blockers = {
          selectedForCreation:
            current.configuration.engineBuild === cfg.engineBuild &&
            current.configuration.adapterVersion === cfg.adapterVersion,
          activeRequests: Number(row.n),
          providerSeats: Number(pending.n),
        };
        if (
          blockers.selectedForCreation ||
          blockers.activeRequests ||
          blockers.providerSeats
        )
          return {
            result: "BLOCKED_EXECUTION_STILL_REQUIRED" as const,
            ...blockers,
          };
        await register(c, cfg);
        await c.query(
          "UPDATE tool_engine_profiles SET execution_retired=true WHERE engine_build=$1 AND adapter_version=$2",
          [cfg.engineBuild, cfg.adapterVersion],
        );
        return {
          result: "EXECUTION_RETIRED_READERS_RETAINED" as const,
          ...blockers,
          readers: readSchemas,
        };
      });
    },
    async restoreExecution(cfg: PromptConfiguration) {
      assertSnapshot(cfg);
      loadCore(cfg.engineBuild);
      return transaction(async (c) => {
        resolveEngine(cfg.engineBuild);
        const id = digest(asJson(cfg));
        await c.query(
          "UPDATE tool_engine_profiles SET execution_retired=false WHERE engine_build=$1 AND adapter_version=$2",
          [cfg.engineBuild, cfg.adapterVersion],
        );
        await register(c, cfg);
        return { result: "FIXED_EXECUTABLE_RESTORED", profileId: id };
      });
    },
    async readerRetirementPlan(schema: string) {
      if (!supportsReadSchema(schema)) fail("HISTORY_SCHEMA_UNSUPPORTED");
      return transaction(async (c) => {
        const stored = await one<{ n: number }>(
          c,
          "SELECT count(*) n FROM tool_runs t LEFT JOIN tool_lifecycle_resources l ON l.id=t.id WHERE t.read_schema=$1 AND NOT COALESCE(l.purged,false)",
          [schema],
        );
        const references = await one<{ n: number }>(
          c,
          "SELECT count(*) n FROM tool_history_references WHERE reader_schema=$1 AND NOT released AND (retain_until IS NULL OR retain_until>$2)",
          [schema, now()],
        );
        const external = readerAuthority
          ? await readerAuthority(schema)
          : { complete: false, references: 0 };
        const assetVersions = await assets.references(c, schema);
        const safe =
          assetVersions === 0 &&
          external.complete &&
          external.references === 0 &&
          Number(stored.n) === 0 &&
          Number(references.n) === 0;
        return {
          result: safe
            ? "ELIGIBLE_FOR_REVIEWED_READER_REMOVAL"
            : "READER_RETAINED",
          storedHistory: Number(stored.n),
          storedAssetVersions: assetVersions,
          retainedReferences: Number(references.n),
          externalComplete: external.complete,
          externalReferences: external.references,
          readerRemoved: false,
        };
      });
    },
  };
}
