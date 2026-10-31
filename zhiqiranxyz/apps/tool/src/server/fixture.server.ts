import {
  definitions,
  type Resource,
  type ToolPorts,
} from "@zhiqiranxyz/tool-contracts";
import type { Grant, GrantStore } from "./delegation.server";
export function createFixturePorts() {
  const resources: Resource[] = [
    {
      id: "sample-prompt-run",
      toolId: "prompt-optimizer",
      ownerId: "u1",
      kind: "run",
      revision: 1,
      deleted: false,
      label: "提示词演示记录（非真实执行）",
      sample: true,
    },
    {
      id: "sample-qa-run",
      toolId: "document-qa",
      ownerId: "u1",
      kind: "run",
      revision: 1,
      deleted: false,
      label: "资料问答演示记录（非真实执行）",
      sample: true,
    },
    {
      id: "sample-other-run",
      toolId: "prompt-optimizer",
      ownerId: "u2",
      kind: "run",
      revision: 1,
      deleted: false,
      label: "另一账号的演示记录",
      sample: true,
    },
    {
      id: "sample-prompt",
      toolId: "prompt-optimizer",
      ownerId: "u1",
      kind: "prompt",
      revision: 1,
      deleted: false,
      label: "提示词版本演示",
      sample: true,
    },
    {
      id: "sample-asset",
      toolId: "document-qa",
      ownerId: "u1",
      kind: "asset",
      revision: 1,
      deleted: false,
      label: "问答附件演示",
      sample: true,
    },
  ];
  const stopped = new Set<string>(),
    revoked = new Set<string>(),
    grants = new Map<string, { grant: Grant; issuerHash: string }>();
  let registry = structuredClone(definitions);
  const ports: ToolPorts = {
    registry: async () => registry,
    identityActive: async (user) =>
      ["u1", "u2"].includes(user) && !stopped.has(user),
    entitled: async (u, t) => !revoked.has(u + ":" + t),
    resources: async (u, t, k) =>
      resources.filter(
        (r) => r.ownerId === u && r.toolId === t && r.kind === k && !r.deleted,
      ),
    resource: async (id) => resources.find((r) => r.id === id) ?? null,
  };
  const store: GrantStore = {
    put: async (g, h) => {
      grants.set(g.id, { grant: structuredClone(g), issuerHash: h });
    },
    get: async (id) => grants.get(id)?.grant ?? null,
    revokeIssuer: async (h) => {
      for (const [id, g] of grants) if (g.issuerHash === h) grants.delete(id);
    },
  };
  return {
    ports,
    store,
    resources,
    stopped,
    revoked,
    grants,
    setRegistry: (value: typeof registry) => {
      registry = value;
    },
  };
}
