import { createHmac, timingSafeEqual } from "node:crypto";
import { documentQaOrigin } from "./document-qa-auth.server";
export const toolEvidencePath = "/internal/evidence";
export const learnEvidencePath = "/api/internal/evidence";
const fixtureSecret = "evidence-loopback-fixture-bridge-v1";
export function evidenceBridge(
  mode: "fixture" | "real",
  env: NodeJS.ProcessEnv,
  transport = fetch,
) {
  const secret =
    mode === "fixture" ? fixtureSecret : (env.EVIDENCE_BRIDGE_SECRET ?? "");
  const configured =
    secret.length >= 32 && (mode === "fixture" || secret !== fixtureSecret);
  const mac = (path: string, body: string) =>
    createHmac("sha256", secret)
      .update("evidence-v1 POST " + path + "\n" + body)
      .digest();
  const deny = () => {
    throw new Error("EVIDENCE_BRIDGE_DENIED");
  };
  return {
    async read(request: Request, path: string): Promise<unknown> {
      if (
        !configured ||
        request.method !== "POST" ||
        new URL(request.url).search ||
        request.headers.get("content-type") !== "application/json"
      )
        return deny();
      const signature = request.headers.get("x-evidence-signature") ?? "";
      const reader = request.body?.getReader();
      if (!reader || !/^[a-f0-9]{64}$/.test(signature)) return deny();
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.length;
          if (bytes > 4096) return deny();
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      const text = Buffer.concat(chunks).toString("utf8");
      if (!timingSafeEqual(mac(path, text), Buffer.from(signature, "hex")))
        return deny();
      const envelope = JSON.parse(text);
      if (
        !Number.isSafeInteger(envelope.at) ||
        envelope.at < Date.now() - 10000 ||
        envelope.at > Date.now() + 1000
      )
        return deny();
      return envelope.data;
    },
    async call(path: string, data: unknown): Promise<unknown> {
      const tool = path === toolEvidencePath;
      const origin = documentQaOrigin(
        tool ? env.LEARN_EVIDENCE_TOOL_ORIGIN : env.TOOL_EVIDENCE_LEARN_ORIGIN,
        mode,
        tool ? 3040 : 3020,
      );
      if (!configured || !origin) return deny();
      const body = JSON.stringify({ at: Date.now(), data });
      const r = await transport(origin + path, {
        method: "POST",
        body,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(3500),
        headers: {
          "content-type": "application/json",
          "x-evidence-signature": mac(path, body).toString("hex"),
        },
      });
      if (!r.ok) return deny();
      return (await r.json()).data;
    },
  };
}
