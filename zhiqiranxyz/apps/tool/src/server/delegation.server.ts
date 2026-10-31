import { canonical, type Json } from "@zhiqiranxyz/ai-execution";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { ToolError, type ResourceKind } from "@zhiqiranxyz/tool-contracts";
import type { Access } from "./access.server";
export type Grant = {
  version: 1;
  id: string;
  ownerId: string;
  actorId: string;
  toolId: string;
  kind: ResourceKind;
  resourceId: string;
  revision: number;
  operation: "resource:read" | "contract:probe";
  audience: "tool-internal" | "tool-worker";
  expiresAt: number;
};
export type GrantStore = {
  put: (grant: Grant, issuerHash: string) => Promise<void>;
  get: (id: string) => Promise<Grant | null>;
  revokeIssuer: (hash: string) => Promise<void>;
};
export function createDelegations(
  secret: string,
  store: GrantStore,
  access: Access,
  now = () => Date.now(),
) {
  if (secret.length < 32) throw new ToolError("DELEGATION_NOT_CONFIGURED", 503);
  const mac = (value: string) =>
    createHmac("sha256", secret).update(value).digest("hex");
  return {
    issuerHash: (sessionId: string) => mac("issuer:" + sessionId),
    async issue(
      ownerId: string,
      sessionId: string,
      toolId: string,
      kind: ResourceKind,
      resourceId: string,
      operation: Grant["operation"],
      audience: Grant["audience"],
    ) {
      if ((operation === "contract:probe") !== (audience === "tool-worker"))
        throw new ToolError("INVALID_DELEGATION");
      const r = await access.read(ownerId, toolId, kind, resourceId);
      const grant: Grant = {
        version: 1,
        id: randomUUID(),
        ownerId,
        actorId: ownerId,
        toolId,
        kind,
        resourceId,
        revision: r.revision,
        operation,
        audience,
        expiresAt: now() + 60000,
      };
      await store.put(grant, mac("issuer:" + sessionId));
      const body = Buffer.from(JSON.stringify(grant)).toString("base64url");
      return body + "." + mac(body);
    },
    async authorize(
      token: string,
      audience: Grant["audience"],
      operation: Grant["operation"],
      toolId: string,
      kind: ResourceKind,
      resourceId: string,
    ) {
      if (token.length > 4096) throw new ToolError("INVALID_DELEGATION", 403);
      const [body, signature, ...extra] = token.split(".");
      if (
        extra.length ||
        !body ||
        !/^[a-f0-9]{64}$/.test(signature ?? "") ||
        !timingSafeEqual(Buffer.from(mac(body)), Buffer.from(signature))
      )
        throw new ToolError("INVALID_DELEGATION", 403);
      let g: Grant;
      try {
        g = JSON.parse(Buffer.from(body, "base64url").toString());
      } catch {
        throw new ToolError("INVALID_DELEGATION", 403);
      }
      const live = await store.get(g.id);
      if (
        !live ||
        canonical(live as unknown as Json) !==
          canonical(g as unknown as Json) ||
        g.version !== 1 ||
        g.actorId !== g.ownerId ||
        g.expiresAt <= now() ||
        g.expiresAt > now() + 60000 ||
        g.audience !== audience ||
        g.operation !== operation ||
        g.toolId !== toolId ||
        g.kind !== kind ||
        g.resourceId !== resourceId
      )
        throw new ToolError("INVALID_DELEGATION", 403);
      const r = await access.read(g.ownerId, toolId, kind, resourceId);
      if (r.revision !== g.revision)
        throw new ToolError("INVALID_DELEGATION", 403);
      return r;
    },
    revokeSession: (sessionId: string) =>
      store.revokeIssuer(mac("issuer:" + sessionId)),
  };
}
export type Delegations = ReturnType<typeof createDelegations>;
