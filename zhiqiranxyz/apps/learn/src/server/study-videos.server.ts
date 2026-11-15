import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { studyVideoId, studyVideoPart, studyVideoCommand, type VideoPart, type StudyVideoManagement }
  from "../../../../packages/core/src/courses/study-video";
import { validateCaptions } from "../../../../packages/core/src/courses/study";
import type { Principal } from "./auth.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import { captionBytes, respondStudyAsset, type StoredStudyPart } from "./study-assets.server";

const formats = {
  video: { mimes: ["video/webm", "video/mp4"], max: 128 * 1024 * 1024 },
  caption: { mimes: ["text/vtt"], max: 1024 * 1024 },
  poster: { mimes: ["image/png", "image/jpeg"], max: 8 * 1024 * 1024 },
};
function target(versionId: string, part: string) {
  const id = studyVideoId.safeParse(versionId), name = studyVideoPart.safeParse(part);
  if (!id.success || !name.success) throw new DataError("INVALID_STUDY");
  return { id: id.data, name: name.data };
}
function checkCaptions(bytes: Buffer, durationMs: number) {
  try {
    validateCaptions(new TextDecoder("utf-8", { fatal: true }).decode(bytes), durationMs);
  } catch {
    throw new DataError("INVALID_STUDY");
  }
}
function signature(bytes: Buffer, mime: string) {
  switch (mime) {
    case "video/webm": return bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex"));
    case "video/mp4": return bytes.toString("ascii", 4, 8) === "ftyp";
    case "image/png": return bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
    case "image/jpeg": return bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
    default: return false;
  }
}
async function* inspected(body: Readable, mime: string, maximum: number) {
  if (mime === "text/vtt") {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of body) {
      size += chunk.length;
      if (size > maximum) throw new DataError("INVALID_STUDY");
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks, size);
    checkCaptions(bytes, 3600000);
    yield bytes;
    return;
  }
  let prefix: Buffer | null = Buffer.alloc(0);
  for await (const chunk of body) {
    if (!prefix) {
      yield chunk;
      continue;
    }
    const consumed = Math.min(8 - prefix.length, chunk.length);
    prefix = Buffer.concat([prefix, chunk.subarray(0, consumed)]);
    if (prefix.length < 8) continue;
    if (!signature(prefix, mime)) throw new DataError("INVALID_STUDY");
    yield prefix;
    yield chunk.subarray(consumed);
    prefix = null;
  }
  if (prefix) throw new DataError("INVALID_STUDY");
}

export function createStudyVideos(database: () => Promise<LearnDatabase>, objects: () => Promise<DeliveryObjects>) {
  async function lookup(principal: Principal, subject: string, id: string, part: VideoPart, read: boolean) {
    return (await database()).withIdentity(principal, "management", async (c) =>
      (await c.query<{ data: StoredStudyPart & { durationMs: number | null } }>(
        "SELECT public.learn_study_video_part($1,$2,$3,$4) data", [subject, id, part, read])).rows[0].data);
  }
  return {
    async admin(principal: Principal, subject: string) {
      return (await database()).withIdentity(principal, "management", async (c) =>
        (await c.query<{ data: StudyVideoManagement }>("SELECT public.learn_study_video_manage($1) data",
          [subject])).rows[0].data);
    },
    async command(principal: Principal, subject: string, input: unknown) {
      const result = studyVideoCommand.safeParse(input);
      if (!result.success) throw new DataError("INVALID_STUDY");
      const command = result.data;
      if (command.action === "review" && command.approved) {
        if (command.durationMs === null) throw new DataError("INVALID_STUDY");
        const caption = await lookup(principal, subject, command.versionId, "caption", true);
        checkCaptions(await captionBytes(await objects(), caption), command.durationMs);
      }
      return (await database()).withIdentity(principal, "management", async (c) =>
        (await c.query<{ data: { versionId: string | null; revision?: number } }>(
          "SELECT public.learn_study_video_command($1,$2::jsonb) data", [subject, JSON.stringify(command)])).rows[0].data);
    },
    async upload(principal: Principal, subject: string, versionId: string, part: string, request: Request) {
      const { id, name } = target(versionId, part);
      const mime = request.headers.get("content-type") ?? "";
      const { mimes, max } = formats[name];
      if (!mimes.includes(mime) || !request.body || Number(request.headers.get("content-length")) > max)
        throw new DataError("INVALID_STUDY");
      await lookup(principal, subject, id, name, false);
      const store = await objects();
      const key = "learn/study-uploads/" + id + "/" + randomUUID() + ".bin";
      const body = Readable.fromWeb(request.body as import("node:stream/web").ReadableStream);
      const bytes = await store.putObject(key, Readable.from(inspected(body, mime, max), { objectMode: false }),
        { contentType: mime, maxBytes: max, signal: request.signal });
      try {
        await (await database()).withIdentity(principal, "management", (c) =>
          c.query("SELECT public.learn_study_video_store($1,$2,$3,$4::jsonb)",
            [subject, id, name, JSON.stringify({ objectKey: key, mime, ...bytes })]));
      } catch (error) {
        // A failed or unacknowledged commit may already reference the object.
        if (error instanceof DataError && ["DATA_CONFLICT", "ACCESS_DENIED"].includes(error.code))
          await store.deleteObject?.(key).catch(() => {});
        throw error;
      }
      return { part: name, ...bytes };
    },
    async preview(principal: Principal, verify: () => Promise<Principal | null>,
      subject: string, versionId: string, part: string, request: Request) {
      const { id, name } = target(versionId, part);
      return respondStudyAsset(request, await objects(), async () => {
        const current = await verify();
        if (!current || current.userId !== principal.userId || current.sessionId !== principal.sessionId)
          throw new DataError("ACCESS_DENIED");
        const asset = await lookup(current, subject, id, name, true);
        return { asset, captionDuration: name === "caption" ? asset.durationMs ?? 3600000 : undefined };
      });
    },
  };
}
