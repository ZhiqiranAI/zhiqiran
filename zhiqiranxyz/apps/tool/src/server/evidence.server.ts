import {
  digest,
  fail,
  type Connection,
  type Json,
} from "@zhiqiranxyz/ai-execution";
import {
  artifactRef,
  evidenceId,
  type Artifact,
  type ArtifactRef,
} from "../../../../packages/tool-contracts/src/evidence";
import { loadQaSources } from "./document-qa-worker.server";
import { createCourseQaResolver } from "./qa-course.server";
import type { ToolPersistence } from "./persistence.server";

export function createToolEvidence(
  store: ToolPersistence,
  course: ReturnType<typeof createCourseQaResolver>,
) {
  async function original(
    c: Connection,
    owner: string,
    tool: ArtifactRef["toolId"],
    id: string,
  ) {
    const run = await store.own(c, owner, tool, id);
    const node = await store.lifecycle.live(c, id);
    if (
      run.state !== "succeeded" ||
      node.sample ||
      !(tool === "document-qa"
        ? run.operation === "qa"
        : ["optimize", "iterate"].includes(run.operation))
    )
      return fail("NOT_FOUND", 404);
    const row = (
      await c.query<{ output: Json; output_digest: string }>(
        "SELECT output,output_digest FROM tool_run_steps WHERE run_id=$1 AND step='main' AND state='succeeded'",
        [id],
      )
    ).rows[0];
    if (!row?.output || digest(row.output) !== row.output_digest)
      return fail("NOT_FOUND", 404);
    return {
      run,
      revision: node.revision,
      output: row.output,
      digest: row.output_digest,
    };
  }
  async function read(
    owner: string,
    tool: ArtifactRef["toolId"],
    id: string,
    version: string,
  ): Promise<Artifact> {
    // Course bodies are transient; only validated output positions leave tool.
    if (tool === "document-qa") {
      const { run } = await store.driver.transaction((c) =>
        original(c, owner, tool, id),
      );
      await loadQaSources(store, run, course);
    }
    return store.driver.transaction(async (c) => {
      const base = await original(c, owner, tool, id);
      const row =
        version === "original"
          ? null
          : (
              await c.query<{
                content: string;
                content_digest: string;
                base_digest: string;
                revision: number;
              }>(
                "SELECT * FROM tool_evidence_versions WHERE run_id=$1 AND id=$2",
                [id, version],
              )
            ).rows[0];
      if (
        version !== "original" &&
        (!row ||
          row.base_digest !== base.digest ||
          row.revision !== base.revision ||
          digest(row.content) !== row.content_digest)
      )
        return fail("NOT_FOUND", 404);
      const text = base.output as { text?: unknown };
      const content =
        row?.content ??
        (typeof text.text === "string"
          ? text.text
          : JSON.stringify(base.output, null, 2));
      return {
        ref: {
          toolId: tool,
          runId: id,
          version,
          revision: base.revision,
          digest: row?.content_digest ?? base.digest,
        },
        format: row || typeof text.text === "string" ? "text" : "structured",
        content,
        conditions: digest(base.run.snapshot),
      };
    });
  }
  return {
    read,
    async fixed(owner: string, value: unknown) {
      const ref = artifactRef(value);
      if (!ref) return fail("INVALID_ARTIFACT");
      const result = await read(owner, ref.toolId, ref.runId, ref.version);
      if (
        result.ref.digest !== ref.digest ||
        result.ref.revision !== ref.revision
      )
        return fail("NOT_FOUND", 404);
      return result;
    },
    async export(owner: string, value: unknown) {
      const ref = artifactRef(value);
      if (!ref) return fail("INVALID_ARTIFACT");
      const eligible = async () => {
        if (ref.toolId !== "document-qa") return;
        await store.driver.transaction(async (c) => {
          await store.own(c, owner, ref.toolId, ref.runId);
          const restricted = (
            await c.query(
              "SELECT 1 FROM tool_qa_run_sources WHERE run_id=$1 AND kind='course' LIMIT 1",
              [ref.runId],
            )
          ).rows.length;
          if (restricted) fail("NOT_FOUND", 404);
        });
      };
      await eligible();
      const result = await this.fixed(owner, ref);
      await eligible();
      return result;
    },
    async revise(
      owner: string,
      tool: ArtifactRef["toolId"],
      id: string,
      input: unknown,
    ) {
      const body = input as {
        version: string;
        content: string;
        original: ArtifactRef;
      };
      const ref = artifactRef(body?.original);
      if (
        !ref ||
        ref.toolId !== tool ||
        ref.runId !== id ||
        ref.version !== "original" ||
        !evidenceId(body.version) ||
        body.version === "original" ||
        typeof body.content !== "string" ||
        !body.content.trim() ||
        Buffer.byteLength(body.content) > 24000 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body.content)
      )
        return fail("INVALID_ARTIFACT");
      await this.fixed(owner, ref);
      await store.execution.transaction(async (c) => {
        const base = await original(c, owner, tool, id);
        if (base.digest !== ref.digest || base.revision !== ref.revision)
          return fail("NOT_FOUND", 404);
        const hash = digest(body.content);
        await c.query(
          "INSERT INTO tool_evidence_versions(run_id,id,revision,base_digest,content,content_digest,created_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
          [
            id,
            body.version,
            base.revision,
            base.digest,
            body.content,
            hash,
            store.now(),
          ],
        );
        const row = (
          await c.query<{ content_digest: string; revision: number }>(
            "SELECT content_digest,revision FROM tool_evidence_versions WHERE run_id=$1 AND id=$2",
            [id, body.version],
          )
        ).rows[0];
        if (row.content_digest !== hash || row.revision !== base.revision)
          return fail("ARTIFACT_VERSION_CONFLICT");
      });
      return read(owner, tool, id, body.version);
    },
  };
}
