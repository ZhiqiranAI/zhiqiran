import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
const out = ".artifacts/generated-documents-http";
export async function generateSmokeDocuments(pg, directory) {
  const { createCourseDocuments } =
    await import("../.output/package-worker/document.mjs");
  const db = {
    transaction: (work) =>
      pg.transaction(async (tx) => {
        await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
        return work(tx);
      }),
  };
  const store = {
    async putObject(key, input, options) {
      const m = /^learn\/documents\/([a-f0-9-]{36})\/source\.(pdf|docx)$/.exec(
        key,
      );
      assert.ok(m);
      const chunks = [];
      let size = 0;
      for await (const chunk of input) {
        size += chunk.length;
        assert.ok(size <= options.maxBytes);
        chunks.push(Buffer.from(chunk));
      }
      const bytes = Buffer.concat(chunks);
      await mkdir(path.join(directory, "documents"), { recursive: true });
      await writeFile(
        path.join(directory, "documents", m[1] + "." + m[2]),
        bytes,
        { flag: "wx" },
      );
      return { sha256: createHash("sha256").update(bytes).digest("hex"), size };
    },
  };
  const generator = createCourseDocuments(
      async () => db,
      async () => store,
    ),
    generated = [];
  for (const [kind, id] of [
    ["slides_pdf", "intro"],
    ["template_docx", "intro"],
    ["handout_pdf", "teacher"],
  ])
    generated.push(
      await generator.generate({
        subjectId: "sample-planning",
        nodeId: "sample-planning.chapter-1",
        kind,
        blockIds: ["sample-planning.lesson-1." + id],
      }),
    );
  return generated;
}
export async function verifySmokeDocuments({
  call,
  origin,
  generated,
  plan,
  flowA,
}) {
  await mkdir(out, { recursive: true });
  const form = await call("/auth/fixture-login"),
    html = await form.text();
  const login = await call("/auth/fixture-login", {
    method: "POST",
    headers: { origin, cookie: form.headers.getSetCookie()[0].split(";")[0] },
    body: new URLSearchParams({
      csrfToken: html.match(/name="csrfToken" value="([^"]+)"/)[1],
      returnTo: "/workspace",
    }),
  });
  assert.equal(login.status, 303);
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const get = async (url) => {
    const r = await call(url, { headers: { cookie } });
    assert.equal(r.status, 200, await r.clone().text());
    return (await r.json()).data;
  };
  const session = await get("/api/auth/session"),
    csrf = session.csrfToken;
  const post = async (url, body) => {
    const r = await call(url, {
      method: "POST",
      headers: {
        cookie,
        origin,
        "content-type": "application/json",
        "x-csrf-token": csrf,
      },
      body: JSON.stringify(body),
    });
    assert.equal(
      r.status,
      url.endsWith("/packages") ? 202 : 200,
      await r.clone().text(),
    );
    return (await r.json()).data;
  };
  // New isolated fixture phase: restore explicit class duty through its real API.
  const people = await get("/api/manage/classes");
  await post("/api/manage/classes", {
    action: "class_teacher",
    subjectId: "sample-planning",
    expectedRevision: people.subjects.find(
      (s) => (s.subjectId ?? s.id) === "sample-planning",
    ).revision,
    classId: "smoke-class",
    userId: "fixture-learner",
    active: true,
    accessUntil: "2098-01-01T00:00:00Z",
  });
  const publication = "/api/manage/courses/sample-planning/publication";
  const current = await get(publication),
    draft = await get("/api/manage/courses/sample-planning");
  const next = structuredClone(plan);
  next.trialUsers = next.trialUsers.filter(
    (u) => u.userId === "fixture-learner",
  );
  for (const d of generated)
    next.artifacts.push({
      assetId: d.assetId,
      nodeId: d.nodeId,
      audience: d.audience,
      purpose: "download",
      offeringId: d.audience === "teacher" ? null : "smoke-offline",
      release: "lesson",
      required: false,
    });
  const candidate = await post(publication, {
    action: "prepare",
    expectedDraftDigest: draft.draftDigest,
    expectedCurrentDigest: current.currentDigest,
    plan: next,
  });
  const preview = await call(
    publication +
      "?candidateId=" +
      candidate.candidateId +
      "&candidateDigest=" +
      candidate.candidateDigest +
      "&view=management",
    { headers: { cookie } },
  );
  assert.equal(preview.status, 200);
  for (const kind of ["content", "safety"])
    await post(publication, {
      action: "review",
      ...candidate,
      kind,
      approved: true,
      evidence: "LOCAL_F0602_GENERATED_FILES_STILL_UNAPPROVED",
    });
  const c = (await get(publication)).candidates.find(
    (c) => c.id === candidate.candidateId,
  );
  await post(publication, {
    action: "publish",
    ...candidate,
    publishNonce: c.publishNonce,
    expectedDraftDigest: c.draftDigest,
    expectedCurrentDigest: c.baseDigest,
    expectedReviewRevision: c.reviewRevision,
  });
  const classApi = "/api/teacher/classes/smoke-class/classroom";
  const classroom = await get(classApi);
  await post(classApi, {
    action: "open_initial",
    sessionId: flowA,
    requestId: randomUUID(),
    expectedRevision: classroom.revision,
    expectedPolicy: classroom.policyFingerprint,
  });
  const context = {
    kind: "cohort",
    enrollmentId: "smoke-e",
    classId: "smoke-class",
    teachingSessionId: flowA,
  };
  const reviews = "/api/manage/courses/sample-planning/file-reviews",
    bindings = [];
  for (const d of generated) {
    const b = (await get(reviews)).bindings.find(
      (b) => b.assetId === d.assetId && b.audience === d.audience,
    );
    assert.ok(b);
    const ctx = d.audience === "learner" ? context : {};
    const url =
      `/api/${d.audience}/assets/${d.assetId}/download?` +
      new URLSearchParams({ bindingId: b.id, context: JSON.stringify(ctx) });
    assert.equal(
      (await call(url, { method: "HEAD", headers: { cookie } })).status,
      403,
    );
    const r = await post(reviews, {
      action: "prepare",
      requestId: randomUUID(),
      bindingId: b.id,
      expectedFingerprint: b.fingerprint,
      deliveryMethod: "original_file",
    });
    assert.ok(r.pageCount >= 1);
    for (let n = 1; n <= r.pageCount; n++) {
      const page = await call(reviews + `/${r.reviewId}/pages/${n}`, {
        headers: { cookie },
      });
      assert.equal(page.status, 200);
      assert.equal(page.headers.get("content-type"), "image/png");
      await writeFile(
        out + `/${d.kind}-page-${n}.png`,
        Buffer.from(await page.arrayBuffer()),
      );
    }
    await post(reviews, {
      action: "approve",
      requestId: randomUUID(),
      reviewId: r.reviewId,
      fingerprint: r.fingerprint,
      previewDigest: r.previewDigest,
      approvalNonce: r.approvalNonce,
      attested: true,
      note: "LOCAL_F0602_ALL_GENERATED_PAGES_RETRIEVED",
    });
    const download = await call(url, { headers: { cookie } });
    assert.equal(download.status, 200);
    const bytes = Buffer.from(await download.arrayBuffer());
    assert.equal(createHash("sha256").update(bytes).digest("hex"), d.sha256);
    await writeFile(
      out + "/" + d.kind + (d.kind === "template_docx" ? ".docx" : ".pdf"),
      bytes,
    );
    if (d.audience === "teacher")
      assert.equal(
        (
          await call(
            `/api/learner/assets/${d.assetId}/download?` +
              new URLSearchParams({
                bindingId: b.id,
                context: JSON.stringify(context),
              }),
            { headers: { cookie } },
          )
        ).status,
        403,
      );
    bindings.push({
      ...d,
      bindingId: b.id,
      reviewId: r.reviewId,
      pageCount: r.pageCount,
    });
  }
  const packages = [];
  for (const role of ["learner", "teacher"]) {
    const inputs = bindings
      .filter((b) => b.audience === role)
      .map((b) => ({ assetId: b.assetId, bindingId: b.bindingId }));
    const job = await post(`/api/${role}/packages`, {
      requestId: randomUUID(),
      inputs,
      context: role === "learner" ? context : {},
      delegateSeconds: 300,
    });
    let ready = false;
    for (let n = 0; n < 120; n++) {
      const s = await get(`/api/${role}/packages/${job.id}`);
      if (s.state === "succeeded") {
        ready = true;
        break;
      }
      assert.ok(!["failed", "canceled"].includes(s.state));
      await pause(50);
    }
    assert.ok(ready);
    const archive = await call(`/api/${role}/packages/${job.id}/download`, {
      headers: { cookie },
    });
    assert.equal(archive.status, 200);
    const data = Buffer.from(await archive.arrayBuffer()),
      digest = createHash("sha256").update(data).digest("hex");
    assert.equal(archive.headers.get("etag"), '"' + digest + '"');
    packages.push({
      role,
      id: job.id,
      url: `/api/${role}/packages/${job.id}/download`,
      sha256: digest,
      size: data.length,
    });
    await writeFile(out + "/" + role + "-package.zip", data);
  }
  await writeFile(
    out + "/receipt.json",
    JSON.stringify(
      {
        result: "PASS_GENERATED_DOCUMENT_HTTP",
        generated: bindings,
        packages,
        checks: [
          "real generated PDF/DOCX are denied until independently reviewed through actual PNG endpoints",
          "role-specific current original byte hashes and actual background ZIP downloads; learner cannot get teacher handout",
        ],
        realCloudCalls: 0,
      },
      null,
      2,
    ) + "\n",
  );
  console.log("F0602-HTTP PASS_GENERATED_DOCUMENT_HTTP");
  return { cookie, csrf, context, generated: bindings, packages, plan: next };
}
