import { randomUUID } from "node:crypto";
import { fail, type Connection } from "@zhiqiranxyz/ai-execution";
import { identifier } from "@zhiqiranxyz/tool-contracts";
import type { ToolConfig } from "./persistence.server";
export type ManagedTool = {
  id: string;
  routeBase: string;
  title: string;
  order: number;
  status: string;
  published: boolean;
  revision: number;
};
export function assertConfiguration(cfg: ToolConfig) {
  if (
    !cfg ||
    ![
      "engineBuild",
      "adapterVersion",
      "upstreamCommit",
      "templateVersion",
      "modelConfigDigest",
      "messageAssemblyVersion",
      "schemaVersion",
      "provider",
      "priceVersion",
    ].every(
      (k) =>
        typeof cfg[k as keyof ToolConfig] === "string" &&
        String(cfg[k as keyof ToolConfig]).trim().length > 0,
    ) ||
    typeof cfg.safeIdempotency !== "boolean" ||
    !Number.isSafeInteger(cfg.maxCost) ||
    cfg.maxCost <= 0
  )
    fail("PROVIDER_NOT_CONFIGURED", 501);
}
export function createManagement(
  transaction: <T>(work: (c: Connection) => Promise<T>) => Promise<T>,
  change: (work: (c: Connection) => Promise<void>) => Promise<void>,
  now: () => number,
  availability: (
    tool: string,
    cfg: ToolConfig,
  ) => Promise<boolean> = async () => false,
) {
  async function allowed(c: Connection, actor: string, cap: string) {
    const ok = (
      await c.query(
        "SELECT p.id FROM tool_principals p JOIN tool_manager_assignments m ON m.actor_id=p.id WHERE p.id=$1 AND p.active AND p.expires_at>$3 AND m.capability=$2 AND m.active AND m.expires_at>$3",
        [actor, cap, now()],
      )
    ).rows[0];
    if (!ok) fail("MANAGEMENT_FORBIDDEN", 403);
  }
  return {
    list: (actor: string) =>
      transaction(async (c) => {
        await allowed(c, actor, "catalog:read");
        return (
          await c.query<ManagedTool>(
            'SELECT id,route_base AS "routeBase",title,display_order AS "order",status,published,revision FROM tool_definitions ORDER BY display_order,id',
          )
        ).rows;
      }),
    async update(
      actor: string,
      id: string,
      input: {
        action: "publish" | "disable" | "reorder";
        expectedRevision: number;
        order?: number;
      },
    ) {
      if (
        !identifier(id) ||
        !input ||
        Object.keys(input).some(
          (k) => !["action", "expectedRevision", "order"].includes(k),
        ) ||
        !["publish", "disable", "reorder"].includes(input.action) ||
        !Number.isSafeInteger(input.expectedRevision) ||
        input.expectedRevision < 1 ||
        (input.action === "reorder" &&
          (!Number.isSafeInteger(input.order) || Number(input.order) < 0)) ||
        (input.action !== "reorder" && input.order !== undefined)
      )
        fail("INVALID_MANAGEMENT_REQUEST", 400);
      let revision = 0;
      await change(async (c) => {
        await allowed(
          c,
          actor,
          {
            publish: "catalog:publish",
            disable: "catalog:disable",
            reorder: "catalog:order",
          }[input.action],
        );
        const d = (
          await c.query<{
            revision: number;
            operations: string[];
            configuration: ToolConfig;
          }>("SELECT * FROM tool_definitions WHERE id=$1 FOR UPDATE", [id])
        ).rows[0];
        if (!d) fail("NOT_FOUND", 404);
        if (d.revision !== input.expectedRevision)
          fail("CATALOG_REVISION_CONFLICT");
        if (input.action === "publish") {
          if (id === "document-qa" && !(await c.query(
            "SELECT id FROM tool_definitions WHERE id='prompt-optimizer' AND published AND status='enabled' FOR SHARE",
          )).rows[0]) fail("PROMPT_PUBLICATION_REQUIRED", 409);
          assertConfiguration(d.configuration);
          if (
            !d.operations.length ||
            !(await availability(id, d.configuration))
          )
            fail("TOOL_ADAPTER_NOT_READY", 409);
          await c.query(
            "UPDATE tool_definitions SET published=true,status='enabled',revision=revision+1 WHERE id=$1",
            [id],
          );
        } else if (input.action === "disable")
          await c.query(
            "UPDATE tool_definitions SET published=false,status='disabled',revision=revision+1 WHERE id=$1",
            [id],
          );
        else
          await c.query(
            "UPDATE tool_definitions SET display_order=$2,revision=revision+1 WHERE id=$1",
            [id, input.order],
          );
        revision = d.revision + 1;
        await c.query(
          "INSERT INTO tool_management_audit VALUES($1,$2,$3,$4,$5,$6,$7)",
          [randomUUID(), actor, id, input.action, d.revision, revision, now()],
        );
      });
      return { id, revision };
    },
  };
}
