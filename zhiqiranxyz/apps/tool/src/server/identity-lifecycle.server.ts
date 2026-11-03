import { fail, type Connection } from "@zhiqiranxyz/ai-execution";

export type IdentityEvent = {
  userId: string;
  revision: number;
  status: "active" | "disabled" | "deleted";
};
const day = 86400000;
export async function invalidateToolRights(
  c: Connection,
  owner: string,
  tool: string | null,
  at: number,
  deleted = false,
) {
  await c.query(
    "DELETE FROM tool_delegation_grants WHERE (payload->>'ownerId'=$1 OR payload->>'actorId'=$1) AND ($2::text IS NULL OR payload->>'toolId'=$2)",
    [owner, tool],
  );
  await c.query(
    "UPDATE tool_lifecycle_resources SET revision=revision+1,deleted_at=CASE WHEN $3 THEN coalesce(deleted_at,$4) ELSE deleted_at END,restore_until=CASE WHEN $3 THEN coalesce(restore_until,$5) ELSE restore_until END WHERE owner_id=$1 AND ($2::text IS NULL OR tool_id=$2) AND NOT purged",
    [owner, tool, deleted, at, at + 30 * day],
  );
  await c.query(
    "UPDATE tool_runs r SET revision=l.revision,deleted=l.deleted_at IS NOT NULL FROM tool_lifecycle_resources l WHERE r.id=l.id AND r.owner_id=$1 AND ($2::text IS NULL OR r.tool_id=$2) AND NOT l.purged",
    [owner, tool],
  );
  if (
    (tool === null || tool === "prompt-optimizer") &&
    (
      await c.query<{ name: string | null }>(
        "SELECT to_regclass('public.tool_prompt_versions') name",
      )
    ).rows[0].name
  )
    // Only the internal version tree can survive a generation change. Derived runs keep their frozen parents.
    await c.query(
      "UPDATE tool_resource_dependencies d SET parent_revision=l.revision FROM tool_prompt_versions child JOIN tool_prompt_assets a ON a.id=child.asset_id JOIN tool_lifecycle_resources l ON l.owner_id=a.owner_id WHERE d.child_id=child.id AND d.parent_id=l.id AND a.owner_id=$1 AND NOT a.purged AND NOT child.purged AND (l.id=a.id OR l.id=child.parent_id)",
      [owner],
    );
}
export async function recordToolIdentity(
  c: Connection,
  value: unknown,
  now: number,
) {
  const e = value as IdentityEvent;
  if (
    !e ||
    typeof e.userId !== "string" ||
    !/^[\w.:-]{1,128}$/.test(e.userId) ||
    !Number.isSafeInteger(e.revision) ||
    e.revision < 1 ||
    !["active", "disabled", "deleted"].includes(e.status)
  )
    return fail("INVALID_IDENTITY_EVENT", 400);
  const prior = (
    await c.query<{ revision: number; status: string }>(
      "SELECT revision,status FROM tool_identity_events WHERE owner_id=$1 FOR UPDATE",
      [e.userId],
    )
  ).rows[0];
  if (
    prior &&
    (Number(prior.revision) > e.revision ||
      (Number(prior.revision) === e.revision && prior.status !== e.status))
  )
    return fail("STALE_IDENTITY_EVENT");
  if (prior && Number(prior.revision) === e.revision)
    return { status: e.status, replayed: true };
  await c.query(
    "INSERT INTO tool_identity_events(owner_id,revision,status) VALUES($1,$2,$3) ON CONFLICT(owner_id) DO UPDATE SET revision=EXCLUDED.revision,status=EXCLUDED.status",
    [e.userId, e.revision, e.status],
  );
  if (e.status !== "active") {
    await c.query("UPDATE tool_principals SET active=false WHERE id=$1", [
      e.userId,
    ]);
    await c.query(
      "UPDATE tool_entitlements SET active=false,revision=revision+1 WHERE owner_id=$1 AND active",
      [e.userId],
    );
    await c.query(
      "UPDATE tool_manager_assignments SET active=false WHERE actor_id=$1",
      [e.userId],
    );
    await invalidateToolRights(c, e.userId, null, now, e.status === "deleted");
  }
  return { status: e.status, replayed: false };
}
