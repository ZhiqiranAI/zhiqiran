import { createHash } from "node:crypto";
import {
  encodeCourseSource,
  maxDocumentBytes,
  documentQaContext,
  parseCourseSource,
  type CourseSource,
} from "../../../../packages/tool-contracts/src/document-qa";
import {
  documentQaBridgeSecret,
  documentQaOrigin,
  verifyDocumentQaSignature,
} from "../../../../packages/tool-contracts/src/document-qa-auth.server";
import { resolveAccess, type LearningContext } from "./access.server";
import { AuthError } from "./auth.server";
import { currentCourseInTransaction } from "./courses.server";
import type { LearnDatabase } from "./platform/database.server";

function manifest(
  mode: "fixture" | "real",
  env: Record<string, string | undefined>,
) {
  if (mode === "fixture") return ["study:study.text.body"];
  try {
    const list: unknown = JSON.parse(env.LEARN_DOCUMENT_QA_SOURCES ?? "[]");
    if (
      Array.isArray(list) &&
      list.length <= 1000 &&
      list.every(
        (s) => typeof s === "string" && /^[\w.-]{1,128}:[\w.-]{1,128}$/.test(s),
      )
    )
      return list as string[];
  } catch {
    /* Invalid manifest leaves the entry unavailable. */
  }
  return [];
}

export function createLearnDocumentQa(
  mode: "fixture" | "real",
  env: Record<string, string | undefined>,
  database: () => Promise<LearnDatabase>,
  now = Date.now,
) {
  const allowed = new Set(manifest(mode, env));
  const origin = documentQaOrigin(
    env.LEARN_DOCUMENT_QA_TOOL_ORIGIN,
    mode,
    3040,
  );
  const secret = documentQaBridgeSecret(mode, env.DOCUMENT_QA_BRIDGE_SECRET);
  const forbidden = () => new AuthError("COURSE_SOURCE_UNAVAILABLE", 403);
  const eligible = (source: Pick<CourseSource, "subjectId" | "blockId">) =>
    allowed.has(source.subjectId + ":" + source.blockId);
  return {
    links(
      subjectId: string,
      blocks: { id: string; kind: string }[],
      context?: LearningContext,
    ) {
      if (
        !origin ||
        secret.length < 32 ||
        !context ||
        context.kind === "personal"
      )
        return {};
      return Object.fromEntries(
        blocks.flatMap((block) => {
          const source = parseCourseSource({
            subjectId,
            blockId: block.id,
            enrollmentId: context.enrollmentId,
            ...(context.kind === "cohort"
              ? {
                  classId: context.classId,
                  teachingSessionId: context.teachingSessionId,
                }
              : {}),
          });
          return source && eligible(source) && block.kind === "text"
            ? [
                [
                  block.id,
                  origin + "/document-qa?course=" + encodeCourseSource(source),
                ],
              ]
            : [];
        }),
      );
    },
    async read(request: Request) {
      if (
        request.method !== "POST" ||
        new URL(request.url).search ||
        request.headers.get("content-type") !== "application/json" ||
        secret.length < 32
      )
        throw forbidden();
      const reader = request.body?.getReader();
      if (!reader) throw forbidden();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 2048) throw forbidden();
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      const payload = Buffer.concat(chunks).toString("utf8");
      if (
        !verifyDocumentQaSignature(
          secret,
          payload,
          request.headers.get("x-document-qa-signature") ?? "",
        )
      )
        throw forbidden();
      let envelope;
      try {
        envelope = JSON.parse(payload);
      } catch {
        throw forbidden();
      }
      const source = parseCourseSource(envelope?.source);
      if (
        !source ||
        !eligible(source) ||
        !(
          Object.keys(envelope).sort().join(",") ===
            "issuedAt,ownerId,source" ||
          (Object.keys(envelope).sort().join(",") ===
            "issuedAt,ownerId,purpose,source" &&
            envelope.purpose === "qa-execute")
        ) ||
        typeof envelope.ownerId !== "string" ||
        !/^[\w.-]{1,128}$/.test(envelope.ownerId) ||
        !Number.isSafeInteger(envelope.issuedAt) ||
        envelope.issuedAt > now() + 2000 ||
        envelope.issuedAt < now() - 15000
      )
        throw forbidden();
      const context: LearningContext = source.classId
        ? {
            kind: "cohort",
            enrollmentId: source.enrollmentId,
            classId: source.classId,
            teachingSessionId: source.teachingSessionId,
          }
        : { kind: "self_paced", enrollmentId: source.enrollmentId };
      const principal = {
        userId: envelope.ownerId,
        displayName: "",
        sessionId: "document-qa-bridge",
        expiresAt: new Date(envelope.issuedAt + 15000).toISOString(),
      };
      const db = await database();
      const {resource,generation} = await db.withIdentity(
        principal,
        "learner",
        async (c) => {
          const course = await currentCourseInTransaction(
            c,
            "learner",
            source.subjectId,
            context,
          );
          if (
            !course.lessons.some(
              (lesson) =>
                lesson.availability !== "blocked" &&
                lesson.blocks.some(
                  (block) =>
                    block.id === source.blockId && block.kind === "text",
                ),
            )
          )
            throw forbidden();
          const resource = await resolveAccess(c, {
            kind: "content",
            action: "read",
            resourceId: source.blockId,
            context,
          });
          const generation = (await c.query<{generation:string|null}>(
            "SELECT public.learn_qa_generation($1,$2) generation",[source.enrollmentId,source.subjectId],
          )).rows[0]?.generation;
          if (!generation) throw forbidden();
          return {resource,generation};
        },
      );
      if (
        typeof resource.body !== "string" ||
        !resource.body.trim() ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(resource.body)
      )
        throw forbidden();
      const bytes = Buffer.from(resource.body);
      const execution = envelope.purpose === "qa-execute";
      if (
        bytes.length > (execution ? documentQaContext.window : maxDocumentBytes)
      )
        throw forbidden();
      return {
        ownerId: principal.userId,
        size: bytes.length,
        generation,
        ...(execution ? { text: resource.body } : {}),
        sha256: createHash("sha256").update(bytes).digest("hex"),
      };
    },
  };
}
