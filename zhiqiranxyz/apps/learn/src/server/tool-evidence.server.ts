import {
  artifactRef,
  evidenceSlots,
  type Artifact,
  type ArtifactRef,
} from "../../../../packages/tool-contracts/src/evidence";
import {
  evidenceBridge,
  learnEvidencePath,
  toolEvidencePath,
} from "../../../../packages/tool-contracts/src/evidence-bridge.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";

type Links = {
  ownerId: string;
  assignmentRevision: number | null;
  attemptRevision: number;
  state: string;
  conditionDigest: string;
  assistance: unknown;
  links: Partial<Record<"first" | "revision", ArtifactRef>>;
};
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
const deny = () => {
  throw new DataError("ACCESS_DENIED");
};
const same = (a: ArtifactRef | null | undefined, b: ArtifactRef) =>
  !!a &&
  a.toolId === b.toolId &&
  a.runId === b.runId &&
  a.version === b.version &&
  a.revision === b.revision &&
  a.digest === b.digest;

export function createLearnEvidence(
  database: () => Promise<LearnDatabase>,
  bridge: ReturnType<typeof evidenceBridge>,
) {
  async function links(p: Principal, id: string, mentor: boolean) {
    if (!validId(id)) return deny();
    return (await database()).withIdentity(
      p,
      mentor ? "reviewer" : "learner",
      async (c) =>
        (
          await c.query<{ data: Links }>(
            "SELECT public.learn_tool_evidence($1) data",
            [id],
          )
        ).rows[0].data,
    );
  }
  async function call(data: unknown) {
    try {
      return (await bridge.call(toolEvidencePath, data)) as Artifact;
    } catch {
      return deny();
    }
  }
  return {
    async verify(request: Request) {
      const g = (await bridge.read(request, learnEvidencePath).catch(deny)) as {
        runId?: string;
        revision?: number;
        actorId: string;
        ownerId: string;
        attemptId: string;
        slot: "first" | "revision";
        assignmentRevision: number;
        operation: string;
        ref: unknown;
      };
      if (g?.operation === "evidence:purge-check") {
        if (
          typeof g.runId !== "string" ||
          !/^[\w-]{1,120}$/.test(g.runId) ||
          !Number.isSafeInteger(g.revision) ||
          g.revision! < 1
        )
          return deny();
        const clear = await (
          await database()
        ).transaction(
          async (c) =>
            (
              await c.query<{ clear: boolean }>(
                "SELECT public.learn_tool_purge_clear($1,$2) clear",
                [g.runId, g.revision],
              )
            ).rows[0]?.clear,
        );
        return { allowed: clear === true };
      }
      const ref = artifactRef(g?.ref);
      if (
        g?.operation !== "evidence:read" ||
        !ref ||
        !validId(g.attemptId) ||
        !["first", "revision"].includes(g.slot) ||
        typeof g.actorId !== "string" ||
        !/^[\w.:-]{1,128}$/.test(g.actorId) ||
        !Number.isSafeInteger(g.assignmentRevision)
      )
        return deny();
      const current = await links(
        {
          userId: g.actorId,
          displayName: "",
          sessionId: "tool-evidence-bridge",
          expiresAt: new Date(Date.now() + 10000).toISOString(),
        },
        g.attemptId,
        true,
      );
      if (
        current.ownerId !== g.ownerId ||
        current.assignmentRevision !== g.assignmentRevision ||
        !same(current.links[g.slot], ref) ||
        current.state !== "submitted"
      )
        return deny();
      return { allowed: true };
    },
    async confirm(p: Principal, id: string, input: unknown) {
      const cmd = input as {
        ref: unknown;
        slot: string;
        expectedRevision: number;
        confirmed: boolean;
      };
      const ref = artifactRef(cmd?.ref);
      if (
        !ref ||
        cmd.confirmed !== true ||
        !["first", "revision"].includes(cmd.slot) ||
        !Number.isSafeInteger(cmd.expectedRevision)
      )
        throw new DataError("INVALID_ATTEMPT");
      const a = await links(p, id, false);
      if (a.state !== "draft") return deny();
      const actual = await call({
        operation: "evidence:owner",
        ownerId: p.userId,
        ref,
      });
      if (!same(artifactRef(actual?.ref), ref)) return deny();
      return (await database()).withIdentity(
        p,
        "learner",
        async (c) =>
          (
            await c.query<{ data: { revision: number } }>(
              "SELECT public.learn_confirm_tool_evidence($1,$2,$3,$4::jsonb) data",
              [id, cmd.expectedRevision, cmd.slot, JSON.stringify(ref)],
            )
          ).rows[0].data,
      );
    },
    async view(
      p: Principal,
      id: string,
      mode: "owner" | "mentor" | "export" = "owner",
    ) {
      const mentor = mode === "mentor";
      const current = await links(p, id, mentor);
      const items = await Promise.all(
        evidenceSlots.map(async (slot) => {
          const ref =
            slot === "first" || slot === "revision"
              ? current.links[slot]
              : undefined;
          if (!ref) return { slot, state: "missing" as const };
          try {
            const result = await call(
              mentor
                ? {
                    operation: "evidence:read",
                    actorId: p.userId,
                    ownerId: current.ownerId,
                    attemptId: id,
                    assignmentRevision: current.assignmentRevision,
                    slot,
                    ref,
                  }
                : {
                    operation:
                      mode === "export" ? "evidence:export" : "evidence:owner",
                    ownerId: p.userId,
                    ref,
                  },
            );
            if (same(artifactRef(result?.ref), ref))
              return { slot, state: "available" as const, artifact: result };
          } catch {
            /* Access failures leave a missing comparison item. */
          }
          return {
            slot,
            state: "missing" as const,
            ...(mode === "export" ? { filtered: true } : {}),
          };
        }),
      );
      const latest = await links(p, id, mentor);
      if (
        latest.attemptRevision !== current.attemptRevision ||
        latest.assignmentRevision !== current.assignmentRevision ||
        (["first", "revision"] as const).some((slot) => {
          const ref = current.links[slot];
          return ref
            ? !same(latest.links[slot], ref)
            : latest.links[slot] !== undefined;
        })
      )
        return deny();
      const practice = mode === "owner"
        ? await (await database()).withIdentity(p, "learner", async (c) =>
            (await c.query<{ data: unknown }>(
              "SELECT public.learn_practice_comparison($1) data", [id],
            )).rows[0].data,
          )
        : undefined;
      return {
        items,
        ...(practice === undefined ? {} : { practice }),
        conditionDigest: current.conditionDigest,
        assistance: current.assistance,
      };
    },
  };
}
