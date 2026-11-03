import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { fixture, reset } from "./platform-fixture";
import { seedStudy, studyContext } from "./study-fixture";
import { createLearnDocumentQa } from "../src/server/document-qa-source.server";
import { decodeCourseSource } from "../../../packages/tool-contracts/src/document-qa";
import {
  courseSourcePath,
  documentQaBridgeSecret,
  documentQaSignature,
} from "../../../packages/tool-contracts/src/document-qa-auth.server";

let f: Awaited<ReturnType<typeof fixture>>;
const now = Date.now;
const source = {
  subjectId: "study",
  blockId: "study.text.body",
  enrollmentId: "study-u1",
};
let bridge: ReturnType<typeof createLearnDocumentQa>;
beforeAll(async () => {
  f = await fixture();
});
afterAll(() => f.pg.close());
beforeEach(async () => {
  await reset(f.pg);
  await seedStudy(f);
  bridge = createLearnDocumentQa("fixture", {}, async () => f.db, now);
});
function request(
  ownerId = "u1",
  ref = source,
  issuedAt = now(),
  secret = documentQaBridgeSecret("fixture"),
) {
  const payload = JSON.stringify({ ownerId, source: ref, issuedAt });
  return new Request("http://127.0.0.1:3020" + courseSourcePath, {
    method: "POST",
    body: payload,
    headers: {
      "content-type": "application/json",
      "x-document-qa-signature": documentQaSignature(secret, payload),
    },
  });
}
it("F0401-LEARN current authorized learner block returns only owned source metadata and a canonical tool link", async () => {
  const links = bridge.links(
    "study",
    [
      { id: source.blockId, kind: "text" },
      { id: "teacher", kind: "text" },
    ],
    studyContext,
  );
  expect(Object.keys(links)).toEqual([source.blockId]);
  const link = new URL(links[source.blockId]);
  expect(link.origin + link.pathname).toBe("http://127.0.0.1:3040/document-qa");
  expect(decodeCourseSource(link.searchParams.get("course"))).toEqual(source);
  const text = "独立阅读当前文字并核对事实。";
  expect(await bridge.read(request())).toEqual({
    ownerId: "u1",
    size: Buffer.byteLength(text),
    generation: expect.stringMatching(/^[a-f0-9]{64}$/),
    sha256: createHash("sha256").update(text).digest("hex"),
  });
});
it("F0401-LEARN-REVOKE wrong owner unsigned stale or withdrawn learn content is unavailable", async () => {
  await expect(bridge.read(request("u2"))).rejects.toThrow();
  await expect(
    bridge.read(request("u1", source, now() - 16000)),
  ).rejects.toThrow();
  await expect(
    bridge.read(request("u1", source, now(), "bad-key")),
  ).rejects.toThrow();
  await expect(
    bridge.read(request("u1", { ...source, blockId: "study.video.video" })),
  ).rejects.toThrow();
  await f.pg.exec(
    "UPDATE learn_access_bindings SET site_state='withdrawn' WHERE content_id='study.text.body'",
  );
  await expect(bridge.read(request())).rejects.toThrow();
});
