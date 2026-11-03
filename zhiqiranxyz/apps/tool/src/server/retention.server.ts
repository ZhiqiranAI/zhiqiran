import type { ToolPersistence } from "./persistence.server";

export async function runToolRetention(store: ToolPersistence) {
  await store.execution.sweep();
  const due = await store.execution.transaction(async (c) => {
    const now = store.now();
    const logCutoff = now - 90 * 86400000;
    await c.query(
      "DELETE FROM tool_delegation_grants WHERE (payload->>'expiresAt')::bigint<=$1",
      [now],
    );
    await c.query("DELETE FROM tool_management_audit WHERE created_at<=$1", [
      logCutoff,
    ]);
    await c.query(
      "DELETE FROM tool_run_events e USING xyz_ai_requests r WHERE r.id=e.run_id AND r.state NOT IN ('queued','running','dispatching') AND e.created_at<=$1",
      [logCutoff],
    );
    return (
      await c.query<{ id: string; revision: number }>(
        "SELECT id,revision FROM tool_lifecycle_resources WHERE deleted_at IS NOT NULL AND restore_until<=$1 AND NOT purged ORDER BY (kind='run') DESC,restore_until,id LIMIT 100",
        [now],
      )
    ).rows;
  });
  let purged = 0,
    deferred = 0;
  for (const resource of due) {
    try {
      await store.lifecycle.purge(resource.id, resource.revision);
      purged++;
    } catch (e) {
      if (
        ![
          "RESOURCE_REFERENCES_UNCONFIRMED",
          "RESOURCE_PROVIDER_UNCONFIRMED",
          "RESOURCE_REVISION_CONFLICT",
          "RETENTION_WINDOW_ACTIVE",
        ].includes((e as { code?: string }).code ?? "")
      )
        throw e;
      deferred++;
    }
  }
  return { purged, deferred };
}
