import { decodeCursor, encodeCursor } from "./list-cursor.server";
import { randomUUID } from "node:crypto";
import {
  digest,
  fail,
  type Connection,
  type Driver,
} from "@zhiqiranxyz/ai-execution";
import {
  decodePromptAsset,
  supportsReadSchema,
} from "../../../../packages/prompt-optimizer-adapter/src/history.server";
import {
  asJson,
  validateInput,
  variableNames,
  validId,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { textIssue } from "../../../../packages/prompt-optimizer-adapter/src/input-policy";
import type {
  PromptReference,
  PromptSave,
  PromptRevisionSave,
  PromptAsset,
} from "../../../../packages/prompt-optimizer-adapter/src/asset-contract";
import type { createLifecycle } from "./lifecycle.server";
type AssetRow = {
  id: string;
  owner_id: string;
  name: string;
  tags: string[];
  revision: number;
  current_version_id: string;
  purged: boolean;
  create_digest: string;
};
type Body = {
  parentId: string | null;
  mode: "system" | "user";
  text: string;
  variables: Record<string, string>;
  origin: { type: "manual" | "run" | "version"; id?: string };
};
type VersionRow = {
  id: string;
  asset_id: string;
  parent_id: string | null;
  ordinal: number;
  asset_revision: number;
  snapshot: Body;
  content_hash: string;
  record_hash: string;
  created_at: number;
  request_digest: string;
  read_schema: string;
  purged: boolean;
};
type Transaction = <T>(work: (c: Connection) => Promise<T>) => Promise<T>;
export function createPromptAssets(
  driver: Driver,
  transaction: Transaction,
  authorize: (c: Connection, owner: string, tool: string) => Promise<void>,
  life: ReturnType<typeof createLifecycle>,
  now: () => number,
  runSource: (
    c: Connection,
    owner: string,
    id: string,
  ) => Promise<{
    revision: number;
    mode: "system" | "user";
    optimizedPrompt: string;
  }>,
  externalClear: (c: Connection, id: string) => Promise<boolean>,
) {
  const one = async <T>(c: Connection, s: string, a: unknown[] = []) =>
    (await c.query<T>(s, a)).rows[0];
  const exists = async (c: Connection) =>
    !!(
      await one<{ name: string | null }>(
        c,
        "SELECT to_regclass('public.tool_prompt_assets') name",
      )
    ).name;
  const reference = (
    asset: AssetRow,
    v: VersionRow,
    revision: number,
  ): PromptReference => ({
    kind: "prompt-version",
    assetId: asset.id,
    versionId: v.id,
    resourceRevision: revision,
    contentDigest: v.record_hash,
  });
  async function asset(c: Connection, owner: string, id: string) {
    await authorize(c, owner, "prompt-optimizer");
    const a = await one<AssetRow>(
      c,
      "SELECT * FROM tool_prompt_assets WHERE id=$1 AND owner_id=$2 AND NOT purged",
      [id, owner],
    );
    if (!a) return fail("NOT_FOUND", 404);
    const node = await life.owned(c, owner, "prompt-optimizer", id);
    if (node.kind !== "prompt" || node.sample) fail("NOT_FOUND", 404);
    return { a, node };
  }
  async function checked(
    c: Connection,
    owner: string,
    a: AssetRow,
    id: string,
  ) {
    const v = await one<VersionRow>(
      c,
      "SELECT * FROM tool_prompt_versions WHERE id=$1 AND asset_id=$2 AND NOT purged",
      [id, a.id],
    );
    if (!v) return fail("NOT_FOUND", 404);
    await life.owned(c, owner, "prompt-optimizer", v.id);
    const body = v.snapshot;
    if (
      !body ||
      !["system", "user"].includes(body.mode) ||
      body.parentId !== v.parent_id ||
      digest(asJson(body)) !== v.record_hash
    )
      fail("STORED_ASSET_INTEGRITY");
    validateInput({
      operation: "optimize",
      mode: body.mode,
      prompt: body.text,
      variables: body.variables,
    });
    if (v.parent_id) {
      const p = await one<{ asset_id: string; ordinal: number }>(
        c,
        "SELECT asset_id,ordinal FROM tool_prompt_versions WHERE id=$1",
        [v.parent_id],
      );
      if (!p || p.asset_id !== a.id || p.ordinal >= v.ordinal)
        fail("STORED_ASSET_INTEGRITY");
    }
    // One immutable version is a read-contract frame; parent lineage is independently hashed/checked above.
    await decodePromptAsset(
      {
        schema: v.read_schema,
        id: a.id,
        ownerId: owner,
        toolId: "prompt-optimizer",
        deleted: false,
        sourceRevoked: false,
        sources: [],
        currentVersionId: v.id,
        versions: [
          {
            id: v.id,
            parentId: null,
            text: body.text,
            variables: variableNames(body.text),
            contentHash: v.content_hash,
          },
        ],
      },
      {
        ownerId: owner,
        toolId: "prompt-optimizer",
        currentSourceAccess: async () => true,
      },
    );
    return v;
  }
  async function readRef(c: Connection, owner: string, ref: PromptReference) {
    if (
      !ref ||
      Object.keys(ref).sort().join() !==
        "assetId,contentDigest,kind,resourceRevision,versionId" ||
      ref.kind !== "prompt-version" ||
      !validId(ref.assetId) ||
      !validId(ref.versionId) ||
      !Number.isSafeInteger(ref.resourceRevision) ||
      !/^[a-f0-9]{64}$/.test(ref.contentDigest)
    )
      return fail("INVALID_PROMPT_REFERENCE", 400);
    const { a, node } = await asset(c, owner, ref.assetId),
      v = await checked(c, owner, a, ref.versionId);
    if (
      node.revision !== ref.resourceRevision ||
      v.record_hash !== ref.contentDigest
    )
      fail("PROMPT_REFERENCE_CHANGED", 404);
    return { a, v, node };
  }
  function validSave(value: PromptSave, version = false) {
    const keys = [
      "idempotencyKey",
      "name",
      "tags",
      "mode",
      "text",
      "variables",
      "sourceRunId",
      "baseAssetRef",
      ...(version ? ["baseRevision", "baseVersionId"] : []),
    ];
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.keys(value).some((k) => !keys.includes(k)) ||
      !validId(value.idempotencyKey) ||
      textIssue(value.name, 80) ||
      !Array.isArray(value.tags) ||
      value.tags.length > 10 ||
      new Set(value.tags).size !== value.tags.length ||
      value.tags.some((t) => textIssue(t, 30)) ||
      !["system", "user"].includes(value.mode)
    )
      fail("INVALID_PROMPT_ASSET", 400);
    validateInput({
      operation: "optimize",
      mode: value.mode,
      prompt: value.text,
      variables: value.variables,
    });
    if (
      !value.variables ||
      typeof value.variables !== "object" ||
      Array.isArray(value.variables)
    )
      fail("INVALID_VARIABLES", 400);
    if (value.sourceRunId !== undefined && !validId(value.sourceRunId))
      fail("INVALID_PROMPT_ASSET", 400);
  }
  async function writable(c: Connection, owner: string) {
    await authorize(c, owner, "prompt-optimizer");
    if (
      (
        await one<{ status: string }>(
          c,
          "SELECT status FROM tool_definitions WHERE id='prompt-optimizer'",
        )
      ).status !== "enabled"
    )
      fail("TOOL_OPERATION_NOT_AVAILABLE", 501);
  }
  async function save(
    c: Connection,
    owner: string,
    a: AssetRow,
    value: PromptSave,
    parent: VersionRow | null,
    ordinal: number,
  ) {
    if (ordinal > 100) fail("PROMPT_VERSION_LIMIT", 400);
    const root = await life.owned(c, owner, "prompt-optimizer", a.id),
      parents = [{ id: a.id, revision: root.revision }];
    let origin: Body["origin"] = parent
      ? { type: "version", id: parent.id }
      : { type: "manual" };
    if (parent) {
      await checked(c, owner, a, parent.id);
      const p = await life.owned(c, owner, "prompt-optimizer", parent.id);
      parents.push({ id: p.id, revision: p.revision });
    }
    if (value.sourceRunId) {
      const source = await runSource(c, owner, value.sourceRunId);
      if (source.mode !== value.mode || source.optimizedPrompt !== value.text)
        fail("PROMPT_SOURCE_MISMATCH", 400);
      parents.push({ id: value.sourceRunId, revision: source.revision });
      origin = { type: "run", id: value.sourceRunId };
    }
    if (value.baseAssetRef) {
      const prior = await readRef(c, owner, value.baseAssetRef);
      parents.push({
        id: prior.v.id,
        revision: (await life.live(c, prior.v.id)).revision,
      });
      if (!value.sourceRunId) origin = { type: "version", id: prior.v.id };
    }
    const id = randomUUID(),
      body: Body = {
        parentId: parent?.id ?? null,
        mode: value.mode,
        text: value.text,
        variables: value.variables,
        origin,
      },
      recordHash = digest(asJson(body)),
      contentHash = digest({
        text: body.text,
        variables: variableNames(body.text),
      });
    await c.query(
      "INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest,sample) VALUES($1,$2,'prompt-optimizer','asset',1,$3,$4,false)",
      [id, owner, a.name + " · v" + ordinal, recordHash],
    );
    for (const p of new Map(parents.map((p) => [p.id, p])).values())
      await c.query("INSERT INTO tool_resource_dependencies VALUES($1,$2,$3)", [
        id,
        p.id,
        p.revision,
      ]);
    await c.query(
      "INSERT INTO tool_prompt_versions(id,asset_id,parent_id,ordinal,asset_revision,snapshot,content_hash,record_hash,request_key,request_digest,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
      [
        id,
        a.id,
        parent?.id ?? null,
        ordinal,
        a.revision,
        JSON.stringify(body),
        contentHash,
        recordHash,
        value.idempotencyKey,
        digest(asJson(value)),
        now(),
      ],
    );
    await c.query(
      "UPDATE tool_prompt_assets SET current_version_id=$2,name=$3,tags=$4,revision=$5,updated_at=$6 WHERE id=$1",
      [a.id, id, value.name, JSON.stringify(value.tags), a.revision, now()],
    );
    await c.query(
      "UPDATE tool_lifecycle_resources SET label=$2,content_digest=$3 WHERE id=$1",
      [a.id, value.name, recordHash],
    );
    return { id: a.id, versionId: id, revision: a.revision };
  }
  async function detail(
    c: Connection,
    owner: string,
    id: string,
    versionId?: string,
  ): Promise<PromptAsset> {
    const { a, node } = await asset(c, owner, id),
      v = await checked(c, owner, a, versionId ?? a.current_version_id);
    const all = (
      await c.query<VersionRow>(
        "SELECT * FROM tool_prompt_versions WHERE asset_id=$1 AND NOT purged ORDER BY ordinal",
        [id],
      )
    ).rows;
    const versions = [];
    for (const row of all) {
      let accessible = true;
      try {
        await checked(c, owner, a, row.id);
      } catch (e) {
        if (
          (e as { status?: number }).status === 404 ||
          String((e as { code?: string }).code) === "NOT_FOUND"
        )
          accessible = false;
        else throw e;
      }
      versions.push({
        id: row.id,
        parentId: row.parent_id,
        ordinal: row.ordinal,
        createdAt: Number(row.created_at),
        accessible,
      });
    }
    return {
      id: a.id,
      name: a.name,
      tags: a.tags,
      revision: a.revision,
      resourceRevision: node.revision,
      currentVersionId: a.current_version_id,
      selected: {
        id: v.id,
        parentId: v.parent_id,
        ordinal: v.ordinal,
        mode: v.snapshot.mode,
        text: v.snapshot.text,
        variables: v.snapshot.variables,
        contentHash: v.content_hash,
        recordHash: v.record_hash,
        createdAt: Number(v.created_at),
        reference: reference(a, v, node.revision),
        origin: v.snapshot.origin,
      },
      versions,
    };
  }
  return {
    readRef,
    root: (owner: string, id: string) =>
      driver.transaction(async (c) => {
        await authorize(c, owner, "prompt-optimizer");
        const a = await one<AssetRow>(
          c,
          "SELECT * FROM tool_prompt_assets WHERE id=$1 AND owner_id=$2 AND NOT purged",
          [id, owner],
        );
        if (!a) fail("NOT_FOUND", 404);
        const node = await life.owned(c, owner, "prompt-optimizer", id, true);
        return {
          id,
          resourceRevision: node.revision,
          deleted: node.deleted_at !== null,
        };
      }),
    describe: (owner: string) =>
      driver.transaction(async (c) => {
        await authorize(c, owner, "prompt-optimizer");
        return {
          assetsReady:
            (
              await one<{ status: string }>(
                c,
                "SELECT status FROM tool_definitions WHERE id='prompt-optimizer'",
              )
            ).status === "enabled",
        };
      }),
    async create(owner: string, value: PromptSave) {
      validSave(value);
      return transaction(async (c) => {
        await writable(c, owner);
        const prior = await one<AssetRow>(
          c,
          "SELECT * FROM tool_prompt_assets WHERE owner_id=$1 AND create_key=$2",
          [owner, value.idempotencyKey],
        );
        if (prior) {
          if (prior.create_digest !== digest(asJson(value)))
            fail("IDEMPOTENCY_CONFLICT");
          await asset(c, owner, prior.id);
          const first = await one<VersionRow>(
            c,
            "SELECT * FROM tool_prompt_versions WHERE asset_id=$1 AND ordinal=1",
            [prior.id],
          );
          await checked(c, owner, prior, first.id);
          return { id: prior.id, versionId: first.id, revision: 1 };
        }
        const id = randomUUID();
        await c.query(
          "INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest,sample) VALUES($1,$2,'prompt-optimizer','prompt',1,$3,$4,false)",
          [id, owner, value.name, digest(null)],
        );
        await c.query(
          "INSERT INTO tool_prompt_assets(id,owner_id,tool_id,name,tags,revision,create_key,create_digest,created_at,updated_at) VALUES($1,$2,'prompt-optimizer',$3,$4,1,$5,$6,$7,$7)",
          [
            id,
            owner,
            value.name,
            JSON.stringify(value.tags),
            value.idempotencyKey,
            digest(asJson(value)),
            now(),
          ],
        );
        const a = await one<AssetRow>(
          c,
          "SELECT * FROM tool_prompt_assets WHERE id=$1",
          [id],
        );
        return save(c, owner, a, value, null, 1);
      });
    },
    async version(owner: string, id: string, value: PromptRevisionSave) {
      validSave(value, true);
      if (
        !Number.isSafeInteger(value.baseRevision) ||
        !validId(value.baseVersionId)
      )
        fail("INVALID_PROMPT_ASSET", 400);
      return transaction(async (c) => {
        await writable(c, owner);
        const { a } = await asset(c, owner, id);
        const prior = await one<VersionRow>(
          c,
          "SELECT * FROM tool_prompt_versions WHERE asset_id=$1 AND request_key=$2",
          [id, value.idempotencyKey],
        );
        if (prior) {
          if (prior.request_digest !== digest(asJson(value)))
            fail("IDEMPOTENCY_CONFLICT");
          await checked(c, owner, a, prior.id);
          return { id, versionId: prior.id, revision: prior.asset_revision };
        }
        if (a.revision !== value.baseRevision) fail("ASSET_REVISION_CONFLICT");
        const parent = await checked(c, owner, a, value.baseVersionId);
        const count = Number(
          (
            await one<{ n: number }>(
              c,
              "SELECT count(*) n FROM tool_prompt_versions WHERE asset_id=$1",
              [id],
            )
          ).n,
        );
        return save(
          c,
          owner,
          { ...a, revision: a.revision + 1 },
          value,
          parent,
          count + 1,
        );
      });
    },
    read: (owner: string, id: string, versionId?: string) =>
      driver.transaction((c) => detail(c, owner, id, versionId)),
    reference: (owner: string, ref: PromptReference) =>
      driver.transaction(async (c) => {
        const { a, v } = await readRef(c, owner, ref);
        return detail(c, owner, a.id, v.id);
      }),
    async list(owner: string, deleted = false, cursor?: string) {
      return driver.transaction(async (c) => {
        await authorize(c, owner, "prompt-optimizer");
        const rows = (
          await c.query<
            AssetRow & {
              resource_revision: number;
              restore_until: number | null;
              deleted_at: number | null;
            }
          >(
            "SELECT a.*,l.revision resource_revision,l.restore_until,l.deleted_at FROM tool_prompt_assets a JOIN tool_lifecycle_resources l ON l.id=a.id WHERE a.owner_id=$1 AND NOT a.purged AND NOT l.purged AND (l.deleted_at IS NOT NULL)=$2 AND (a.updated_at<$3 OR (a.updated_at=$3 AND a.id<$4)) ORDER BY a.updated_at DESC,a.id DESC LIMIT 51",
            [
              owner,
              deleted,
              decodeCursor(cursor).time,
              decodeCursor(cursor).id,
            ],
          )
        ).rows;
        const items = [];
        for (const a of rows.slice(0, 50)) {
          let accessible = true;
          if (!deleted)
            try {
              await checked(c, owner, a, a.current_version_id);
            } catch (e) {
              if ((e as { status?: number }).status === 404) accessible = false;
              else throw e;
            }
          items.push({
            id: a.id,
            name: a.name,
            tags: a.tags,
            revision: a.revision,
            resourceRevision: a.resource_revision,
            currentVersionId: a.current_version_id,
            accessible,
            restoreUntil:
              a.restore_until === null ? null : Number(a.restore_until),
          });
        }
        return {
          items,
          nextCursor:
            rows.length > 50
              ? encodeCursor(
                  Number(
                    (rows[49] as unknown as { updated_at: number }).updated_at,
                  ),
                  rows[49].id,
                )
              : null,
          limit: 50,
        };
      });
    },
    async lifecycleChanged(
      c: Connection,
      id: string,
      action: "remove" | "restore",
    ) {
      if (
        !(await exists(c)) ||
        !(await one(c, "SELECT id FROM tool_prompt_assets WHERE id=$1", [id]))
      )
        return;
      if (action === "remove") {
        await c.query(
          "UPDATE tool_prompt_versions SET deleted_with_asset=true WHERE asset_id=$1 AND NOT purged AND id IN(SELECT id FROM tool_lifecycle_resources WHERE deleted_at IS NULL)",
          [id],
        );
        await c.query(
          "UPDATE tool_lifecycle_resources SET deleted_at=$2,restore_until=$3,revision=revision+1 WHERE id IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$1 AND deleted_with_asset AND NOT purged)",
          [id, now(), now() + 30 * 86400000],
        );
      } else {
        const root = await life.node(c, id);
        await c.query(
          "UPDATE tool_lifecycle_resources SET deleted_at=NULL,restore_until=NULL,revision=revision+1 WHERE id IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$1 AND deleted_with_asset AND NOT purged)",
          [id],
        );
        await c.query(
          "UPDATE tool_resource_dependencies SET parent_revision=$2 WHERE parent_id=$1 AND child_id IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$1 AND deleted_with_asset AND NOT purged)",
          [id, root!.revision],
        );
        await c.query(
          "UPDATE tool_resource_dependencies d SET parent_revision=p.revision FROM tool_lifecycle_resources p WHERE p.id=d.parent_id AND d.child_id IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$1 AND deleted_with_asset AND NOT purged) AND d.parent_id IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$1 AND deleted_with_asset AND NOT purged)",
          [id],
        );
        await c.query(
          "UPDATE tool_prompt_versions SET deleted_with_asset=false WHERE asset_id=$1",
          [id],
        );
      }
    },
    async preparePurge(c: Connection, id: string) {
      if (!(await exists(c))) return;
      if (
        !(await one(c, "SELECT id FROM tool_prompt_assets WHERE id=$1", [id]))
      ) {
        await c.query(
          "UPDATE tool_prompt_versions SET snapshot='{}',purged=true WHERE id=$1",
          [id],
        );
        return;
      }
      const versions = (
        await c.query<{ id: string }>(
          "SELECT id FROM tool_prompt_versions WHERE asset_id=$1 AND NOT purged",
          [id],
        )
      ).rows;
      for (const v of versions) {
        if (
          (
            await c.query(
              "SELECT d.child_id FROM tool_resource_dependencies d JOIN tool_lifecycle_resources l ON l.id=d.child_id WHERE d.parent_id=$1 AND NOT l.purged AND d.child_id NOT IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$2)",
              [v.id, id],
            )
          ).rows.length ||
          !(await externalClear(c, v.id))
        )
          fail("RESOURCE_REFERENCES_UNCONFIRMED");
      }
      await c.query(
        "UPDATE tool_prompt_versions SET snapshot='{}',purged=true WHERE asset_id=$1",
        [id],
      );
      await c.query(
        "UPDATE tool_lifecycle_resources SET purged=true,revision=revision+1,label='已清理版本',content_digest=$2 WHERE id IN(SELECT id FROM tool_prompt_versions WHERE asset_id=$1)",
        [id, digest(null)],
      );
      await c.query(
        "UPDATE tool_prompt_assets SET name='已清理提示词',tags='[]',current_version_id=NULL,purged=true WHERE id=$1",
        [id],
      );
    },
    async compatibilityIssues(c: Connection) {
      if (!(await exists(c))) return [];
      const rows = (
        await c.query<VersionRow & { owner_id: string }>(
          "SELECT v.*,a.owner_id FROM tool_prompt_versions v JOIN tool_prompt_assets a ON a.id=v.asset_id WHERE NOT v.purged AND NOT a.purged",
        )
      ).rows;
      const issues = [];
      for (const v of rows)
        try {
          if (
            !supportsReadSchema(v.read_schema) ||
            digest(asJson(v.snapshot)) !== v.record_hash ||
            v.snapshot.parentId !== v.parent_id
          )
            throw Error();
          await decodePromptAsset(
            {
              schema: v.read_schema,
              id: v.asset_id,
              ownerId: v.owner_id,
              toolId: "prompt-optimizer",
              deleted: false,
              sourceRevoked: false,
              sources: [],
              currentVersionId: v.id,
              versions: [
                {
                  id: v.id,
                  parentId: null,
                  text: v.snapshot.text,
                  variables: variableNames(v.snapshot.text),
                  contentHash: v.content_hash,
                },
              ],
            },
            {
              ownerId: v.owner_id,
              toolId: "prompt-optimizer",
              currentSourceAccess: async () => true,
            },
          );
        } catch {
          issues.push("UNREADABLE_ASSET_VERSION:" + v.id);
        }
      return issues;
    },
    async readerReferences(c: Connection, schema: string) {
      if (!(await exists(c))) return 0;
      return Number(
        (
          await one<{ n: number }>(
            c,
            "SELECT count(*) n FROM tool_prompt_versions WHERE read_schema=$1 AND NOT purged",
            [schema],
          )
        ).n,
      );
    },
  };
}
