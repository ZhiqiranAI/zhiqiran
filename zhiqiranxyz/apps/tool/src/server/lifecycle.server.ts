import {
  fail,
  digest,
  type Connection,
  type Driver,
  type Json,
} from "@zhiqiranxyz/ai-execution";
import {
  identifier,
  type ResourceKind,
  type Resource,
} from "@zhiqiranxyz/tool-contracts";
export type LifecycleNode = {
  id: string;
  owner_id: string;
  tool_id: string;
  kind: ResourceKind;
  revision: number;
  label: string;
  content_digest: string;
  sample: boolean;
  deleted_at: number | null;
  restore_until: number | null;
  purged: boolean;
};
export function createLifecycle(
  driver: Driver,
  transaction: <T>(work: (c: Connection) => Promise<T>) => Promise<T>,
  retire: (work: (c: Connection) => Promise<void>) => Promise<void>,
  authorize: (c: Connection, owner: string, tool: string) => Promise<void>,
  now: () => number,
  externalReferencesClear: (
    c: Connection,
    id: string,
    revision?: number,
  ) => Promise<boolean> = async () => false,
  purgeRunContent: (
    c: Connection,
    id: string,
  ) => Promise<void> = async () => {},
  domainHooks: {
    changed?: (
      c: Connection,
      id: string,
      action: "remove" | "restore",
    ) => Promise<void>;
    beforePurge?: (c: Connection, id: string) => Promise<void>;
  } = {},
) {
  const node = async (c: Connection, id: string) =>
    (
      await c.query<LifecycleNode>(
        "SELECT * FROM tool_lifecycle_resources WHERE id=$1",
        [id],
      )
    ).rows[0];
  async function live(
    c: Connection,
    id: string,
    seen = new Set<string>(),
  ): Promise<LifecycleNode> {
    if (seen.has(id)) return fail("RESOURCE_DEPENDENCY_CYCLE", 503);
    seen.add(id);
    const r = await node(c, id);
    if (!r || r.deleted_at !== null || r.purged) fail("NOT_FOUND", 404);
    if (r.kind === "run") {
      const stored = (
        await c.query<{ deleted: boolean; revision: number }>(
          "SELECT deleted,revision FROM tool_runs WHERE id=$1",
          [id],
        )
      ).rows[0];
      if (!stored || stored.deleted) fail("NOT_FOUND", 404);
      if (stored.revision !== r.revision) fail("RESOURCE_INDEX_CONFLICT", 503);
    }
    const deps = (
      await c.query<{ parent_id: string; parent_revision: number }>(
        "SELECT * FROM tool_resource_dependencies WHERE child_id=$1",
        [id],
      )
    ).rows;
    for (const d of deps) {
      const p = await live(c, d.parent_id, new Set(seen));
      if (
        p.revision !== d.parent_revision ||
        p.owner_id !== r.owner_id ||
        p.tool_id !== r.tool_id
      )
        fail("NOT_FOUND", 404);
    }
    return r;
  }
  async function owned(
    c: Connection,
    owner: string,
    tool: string,
    id: string,
    allowDeleted = false,
  ) {
    await authorize(c, owner, tool);
    const r = await node(c, id);
    if (!r || r.owner_id !== owner || r.tool_id !== tool || r.purged)
      fail("NOT_FOUND", 404);
    if (!allowDeleted) await live(c, id);
    return r;
  }
  const dto = (r: LifecycleNode): Resource => ({
    id: r.id,
    ownerId: r.owner_id,
    toolId: r.tool_id,
    kind: r.kind,
    revision: r.revision,
    label: r.label,
    deleted: r.deleted_at !== null || r.purged,
    sample: r.sample,
  });
  return {
    live,
    owned,
    node,
    dto,
    async register(
      owner: string,
      tool: string,
      input: {
        id: string;
        kind: ResourceKind;
        label: string;
        contentDigest: string;
        sources?: string[];
        sample: boolean;
      },
    ) {
      if (
        !identifier(input.id) ||
        !["prompt", "asset"].includes(input.kind) ||
        input.sample !== true ||
        typeof input.label !== "string" ||
        input.label.length > 160 ||
        !/^[a-f0-9]{64}$/.test(input.contentDigest) ||
        !Array.isArray(input.sources ?? []) ||
        (input.sources ?? []).length > 32 ||
        new Set(input.sources ?? []).size !== (input.sources ?? []).length
      )
        fail("INVALID_RESOURCE_CONTRACT", 400);
      return transaction(async (c) => {
        await authorize(c, owner, tool);
        if (await node(c, input.id)) fail("RESOURCE_ALREADY_EXISTS");
        const parents = [];
        for (const id of input.sources ?? []) {
          const p = await owned(c, owner, tool, id);
          parents.push(p);
        }
        await c.query(
          "INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest,sample) VALUES($1,$2,$3,$4,1,$5,$6,true)",
          [input.id, owner, tool, input.kind, input.label, input.contentDigest],
        );
        for (const p of parents)
          await c.query(
            "INSERT INTO tool_resource_dependencies VALUES($1,$2,$3)",
            [input.id, p.id, p.revision],
          );
        return dto((await node(c, input.id))!);
      });
    },
    bind: (
      owner: string,
      tool: string,
      id: string,
      sources: string[],
      revision: number,
    ) =>
      transaction(async (c) => {
        if (
          !Array.isArray(sources) ||
          sources.length > 32 ||
          new Set(sources).size !== sources.length
        )
          fail("INVALID_RESOURCE_CONTRACT", 400);
        const r = await owned(c, owner, tool, id);
        if (r.revision !== revision) fail("RESOURCE_REVISION_CONFLICT");
        if (
          r.kind === "run" &&
          (
            await c.query(
              "SELECT id FROM xyz_ai_dispatches WHERE request_id=$1",
              [id],
            )
          ).rows.length
        )
          fail("RESOURCE_ALREADY_IN_USE");
        const parents = [];
        for (const p of sources) {
          if (p === id) fail("RESOURCE_DEPENDENCY_CYCLE");
          const n = await owned(c, owner, tool, p);
          const cycle = await c.query(
            "WITH RECURSIVE ancestors(id) AS (SELECT parent_id FROM tool_resource_dependencies WHERE child_id=$1 UNION SELECT d.parent_id FROM tool_resource_dependencies d JOIN ancestors a ON d.child_id=a.id) SELECT id FROM ancestors WHERE id=$2",
            [p, id],
          );
          if (cycle.rows.length) fail("RESOURCE_DEPENDENCY_CYCLE");
          parents.push(n);
        }
        await c.query(
          "DELETE FROM tool_resource_dependencies WHERE child_id=$1",
          [id],
        );
        for (const p of parents)
          await c.query(
            "INSERT INTO tool_resource_dependencies VALUES($1,$2,$3)",
            [id, p.id, p.revision],
          );
        await c.query(
          "UPDATE tool_lifecycle_resources SET revision=revision+1 WHERE id=$1",
          [id],
        );
        if (r.kind === "run")
          await c.query(
            "UPDATE tool_runs SET revision=revision+1 WHERE id=$1",
            [id],
          );
        return dto((await node(c, id))!);
      }),
    read: (owner: string, tool: string, id: string) =>
      driver.transaction(async (c) => dto(await owned(c, owner, tool, id))),
    async remove(owner: string, tool: string, id: string, revision: number) {
      let nextRevision = revision;
      await retire(async (c) => {
        const r = await owned(c, owner, tool, id, true);
        if (r.revision !== revision) fail("RESOURCE_REVISION_CONFLICT");
        if (r.deleted_at !== null) return;
        nextRevision = r.revision + 1;
        await c.query(
          "UPDATE tool_lifecycle_resources SET revision=revision+1,deleted_at=$2,restore_until=$3 WHERE id=$1",
          [id, now(), now() + 30 * 86400000],
        );
        await domainHooks.changed?.(c, id, "remove");
        if (r.kind === "run")
          await c.query(
            "UPDATE tool_runs SET deleted=true,revision=revision+1 WHERE id=$1",
            [id],
          );
      });
      return { id, deleted: true, revision: nextRevision };
    },
    async restore(owner: string, tool: string, id: string, revision: number) {
      return transaction(async (c) => {
        const r = await owned(c, owner, tool, id, true);
        if (r.revision !== revision) fail("RESOURCE_REVISION_CONFLICT");
        if (r.deleted_at === null) fail("RESOURCE_NOT_DELETED");
        if (Number(r.restore_until) <= now()) fail("RESTORE_WINDOW_EXPIRED");
        await c.query(
          "UPDATE tool_lifecycle_resources SET revision=revision+1,deleted_at=NULL,restore_until=NULL WHERE id=$1",
          [id],
        );
        if (r.kind === "run")
          await c.query(
            "UPDATE tool_runs SET deleted=false,revision=revision+1 WHERE id=$1",
            [id],
          );
        await domainHooks.changed?.(c, id, "restore");
        await live(c, id);
        return dto((await node(c, id))!);
      });
    },
    async purge(id: string, revision: number) {
      return transaction(async (c) => {
        const r = await node(c, id);
        if (!r || r.revision !== revision) fail("RESOURCE_REVISION_CONFLICT");
        if (r.deleted_at === null || Number(r.restore_until) > now())
          fail("RETENTION_WINDOW_ACTIVE");
        if (r.kind === "run" && (await c.query(
          "SELECT 1 FROM xyz_ai_dispatch_attempts WHERE request_id=$1 AND seat_held LIMIT 1",[id],
        )).rows.length) fail("RESOURCE_PROVIDER_UNCONFIRMED");
        await domainHooks.beforePurge?.(c, id);
        if (
          (
            await c.query(
              "SELECT child_id FROM tool_resource_dependencies d JOIN tool_lifecycle_resources r ON r.id=d.child_id WHERE parent_id=$1 AND NOT r.purged",
              [id],
            )
          ).rows.length ||
          !(await externalReferencesClear(c, id, r.revision))
        )
          fail("RESOURCE_REFERENCES_UNCONFIRMED");
        if (r.kind === "run") {
          await purgeRunContent(c, id);
          await c.query(
            "UPDATE tool_runs SET input='{}',label='已清理记录' WHERE id=$1",
            [id],
          );
          await c.query(
            "UPDATE tool_run_steps SET output=NULL,output_digest=NULL WHERE run_id=$1",
            [id],
          );
          await c.query("UPDATE xyz_ai_requests SET result=NULL WHERE id=$1", [
            id,
          ]);
          await c.query(
            "UPDATE xyz_ai_dispatches SET response=NULL,result_digest=NULL WHERE request_id=$1",
            [id],
          );
        }
        await c.query(
          "UPDATE tool_lifecycle_resources SET purged=true,revision=revision+1,label=$2,content_digest=$3 WHERE id=$1",
          [id, "已清理记录", digest(null as Json)],
        );
        return { id, purged: true };
      });
    },
  };
}
