import { Readable } from "node:stream";
import {
  attemptCommand,
  type AttemptAck,
  type AttemptFile,
  type AttemptView,
  type AttemptSnapshot,
} from "../../../../packages/core/src/courses/attempts";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import {
  boundedBytes,
  checkFileMetadata,
  validateAttemptBytes,
} from "./attempt-files.server";
type PrivateFile = AttemptFile & { objectKey: string; lease: string };
export type AttemptIndex = {
  attempts: {
    id: string;
    goalId: string;
    taskId: string | null;
    state: string;
    mode?: AttemptView["mode"];
    createdAt: string;
  }[];
};
const validId = (v: string) =>
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
export function createAttempts(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
) {
  async function rpc<T>(p: Principal, sql: string, args: unknown[] = []) {
    return (await database()).withIdentity(
      p,
      "learner",
      async (c) => (await c.query<{ data: T }>(sql, args)).rows[0].data,
    );
  }
  async function file(
    p: Principal,
    id: string,
    fid: string,
    action: string,
    lease: string | null = null,
  ) {
    if (!validId(id) || !validId(fid)) throw new DataError("INVALID_ATTEMPT");
    return rpc<PrivateFile>(
      p,
      "SELECT public.learn_attempt_file($1,$2,$3,$4)data",
      [id, fid, action, lease],
    );
  }
  async function read(p: Principal, id: string) {
    if (!validId(id)) throw new DataError("INVALID_ATTEMPT");
    return rpc<AttemptView>(p, "SELECT public.learn_attempt_read($1)data", [
      id,
    ]);
  }
  async function verify(f: PrivateFile) {
    const o = await objects();
    if ((await o.headObject(f.objectKey)).size !== f.size)
      throw new DataError("OBJECT_UNAVAILABLE");
    const bytes = await boundedBytes(
      (await o.getObjectStream(f.objectKey)).stream,
    );
    validateAttemptBytes(
      { name: f.name, size: f.size, sha256: f.sha256 },
      bytes,
    );
    return bytes;
  }
  return {
    read,
    async index(p: Principal, before: string | null = null) {
      if (before !== null && !validId(before))
        throw new DataError("INVALID_ATTEMPT");
      return rpc<AttemptIndex>(p, "SELECT public.learn_attempt_index($1)data", [
        before,
      ]);
    },
    async context(
      p: Principal,
      input: {
        subjectId: string;
        enrollmentId: string;
        taskId: string;
        goalId: string;
      },
    ) {
      return rpc<AttemptSnapshot>(
        p,
        "SELECT public.learn_attempt_snapshot($1,$2,$3,$4)data",
        [input.subjectId, input.enrollmentId, input.taskId, input.goalId],
      );
    },
    async command(p: Principal, id: string | null, input: unknown) {
      const parsed = attemptCommand.safeParse(input);
      if (
        !parsed.success ||
        ["create", "create_personal"].includes(parsed.data.action) !==
          (id === null) ||
        (id !== null && !validId(id))
      )
        throw new DataError("INVALID_ATTEMPT");
      const cmd = parsed.data;
      if (cmd.action === "reserve") checkFileMetadata(cmd.file);
      if (cmd.action === "submit") {
        const a = await read(p, id!);
        // Replayed immutable submissions still pass owner checks, without reading old course inputs.
        if (a.state === "draft")
          for (const f of a.files.filter((f) => f.state === "ready"))
            await verify(await file(p, id!, f.id, "read"));
      }
      return rpc<AttemptAck>(
        p,
        "SELECT public.learn_attempt_command($1,$2::jsonb)data",
        [id, JSON.stringify(cmd)],
      );
    },
    async upload(
      p: Principal,
      id: string,
      fid: string,
      input: ReadableStream<Uint8Array> | null,
    ) {
      // Acquire a persisted unique lease before consuming untrusted bytes; failures never become ready.
      const f = await file(p, id, fid, "begin");
      let putSucceeded = false;
      const signal = AbortSignal.timeout(5*60*1000);
      try {
        const bytes = await boundedBytes(input,undefined,signal);
        validateAttemptBytes(
          { name: f.name, size: f.size, sha256: f.sha256 },
          bytes,
        );
        const result = await (
          await objects()
        ).putObject(f.objectKey, Readable.from(bytes), {
          contentType: "application/octet-stream",
          maxBytes: f.size,
          signal,
        });
        if (result.size !== f.size || result.sha256 !== f.sha256)
          throw new DataError("OBJECT_UNAVAILABLE");
        putSucceeded = true;
      } catch (e) {
        await file(p, id, fid, "fail", f.lease).catch(() => {});
        throw e;
      }
      // An ambiguous finish is query-only: do not delete a potentially committed object or retry automatically.
      if (putSucceeded) await file(p, id, fid, "finish", f.lease);
      return read(p, id);
    },
    async download(p: Principal, id: string, fid: string) {
      const f = await file(p, id, fid, "read");
      return {
        file: { id: f.id, name: f.name, size: f.size, sha256: f.sha256 },
        bytes: await verify(f),
      };
    },
  };
}
