import {
  ToolError,
  identifier,
  validateRegistry,
  type ToolPorts,
  type ResourceKind,
  type Resource,
} from "@zhiqiranxyz/tool-contracts";
export function createAccess(ports: ToolPorts) {
  async function tool(owner: string, toolId: string) {
    if (!identifier(toolId) || !(await ports.identityActive(owner)))
      throw new ToolError("NOT_FOUND", 404);
    const registry = await ports.registry();
    if (!registry.length) throw new ToolError("NOT_FOUND", 404);
    const d = validateRegistry(registry).find(
      (d) => d.id === toolId && d.status !== "disabled",
    );
    if (!d || !(await ports.entitled(owner, toolId)))
      throw new ToolError("NOT_FOUND", 404);
    return d;
  }
  function matches(
    r: Resource,
    owner: string,
    toolId: string,
    kind: ResourceKind,
  ) {
    return (
      r.ownerId === owner &&
      r.toolId === toolId &&
      r.kind === kind &&
      !r.deleted &&
      identifier(r.id) &&
      Number.isSafeInteger(r.revision) &&
      r.revision > 0 &&
      typeof r.label === "string" &&
      r.label.length <= 160 &&
      typeof r.sample === "boolean"
    );
  }
  const dto = (r: Resource): Resource => ({
    id: r.id,
    toolId: r.toolId,
    ownerId: r.ownerId,
    kind: r.kind,
    revision: r.revision,
    deleted: r.deleted,
    label: r.label,
    sample: r.sample,
  });
  return {
    tool,
    async read(owner: string, toolId: string, kind: ResourceKind, id: string) {
      await tool(owner, toolId);
      if (!identifier(id)) throw new ToolError("NOT_FOUND", 404);
      const r = await ports.resource(id);
      if (!r || r.id !== id || !matches(r, owner, toolId, kind))
        throw new ToolError("NOT_FOUND", 404);
      return dto(r);
    },
    async list(owner: string, toolId: string, kind: ResourceKind) {
      await tool(owner, toolId);
      const rows = await ports.resources(owner, toolId, kind);
      if (
        new Set(rows.map((r) => r.id)).size !== rows.length ||
        rows.some((r) => !matches(r, owner, toolId, kind))
      )
        throw new ToolError("RESOURCE_PORT_VIOLATION", 503);
      return rows.map(dto);
    },
  };
}
export type Access = ReturnType<typeof createAccess>;
