import { fail } from "@zhiqiranxyz/ai-execution";
import { type CourseSource } from "../../../../packages/tool-contracts/src/document-qa";
import {
  courseSourcePath,
  documentQaBridgeSecret,
  documentQaOrigin,
  documentQaSignature,
} from "../../../../packages/tool-contracts/src/document-qa-auth.server";

export function createCourseQaResolver(
  mode: "fixture" | "real",
  env: Record<string, string | undefined>,
  transport: typeof fetch = fetch,
  now = Date.now,
) {
  return async (ownerId: string, source: CourseSource, execution = false) => {
    const origin = documentQaOrigin(
      env.TOOL_DOCUMENT_QA_LEARN_ORIGIN,
      mode,
      3020,
    );
    const secret = documentQaBridgeSecret(mode, env.DOCUMENT_QA_BRIDGE_SECRET);
    if (!origin || secret.length < 32)
      return fail("COURSE_SOURCE_UNAVAILABLE", 503);
    const payload = JSON.stringify({
      ownerId,
      source,
      issuedAt: now(),
      ...(execution ? { purpose: "qa-execute" } : {}),
    });
    try {
      const response = await transport(origin + courseSourcePath, {
        method: "POST",
        body: payload,
        redirect: "error",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "x-document-qa-signature": documentQaSignature(secret, payload),
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) return fail("COURSE_SOURCE_UNAVAILABLE", 403);
      const { data } = await response.json();
      if (data.ownerId !== ownerId || (mode === "real" && !/^[a-f0-9]{64}$/.test(data.generation ?? "")))
        return fail("COURSE_SOURCE_UNAVAILABLE", 403);
      return {
        size: data.size,
        sha256: data.sha256,
        ...(typeof data.generation === "string" ? {generation:data.generation as string} : {}),
        ...(execution ? { text: data.text } : {}),
      };
    } catch {
      return fail("COURSE_SOURCE_UNAVAILABLE", 403);
    }
  };
}
