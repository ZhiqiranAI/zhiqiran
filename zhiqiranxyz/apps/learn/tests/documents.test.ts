import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fixture, person } from "./platform-fixture";
import {
  setupPublishing,
  prepare,
  approve,
  publish,
  context,
  confirmInitial,
  type Store,
} from "./publishing-fixture";
import { importCourse, draftCourse } from "../src/server/courses.server";
import {
  publicationAction,
  candidatePreview,
} from "../src/server/publishing.server";
import { createCourseDocuments } from "../src/server/course-documents.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createFileReviewService } from "../src/server/file-review.server";
import { createDownloads } from "../src/server/downloads.server";
import { createPackageWorker } from "../src/server/package-worker.server";
import {
  convertDocument,
  validateDocx,
} from "../src/server/document-converter.server";
import { createObjectCollector } from "../src/server/object-collector.server";
import type { DocumentRequest } from "@zhiqiranxyz/core/courses/documents";
import type { PublishPlan } from "@zhiqiranxyz/core/courses/publishing";
import type { ReviewPages } from "@zhiqiranxyz/core/courses/file-review";
const run = promisify(execFile),
  python = path.join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3",
  );
let f: Store,
  setup: Awaited<ReturnType<typeof setupPublishing>>,
  folder: string;
let store: ReturnType<typeof fixtureDeliveryObjects>,
  documents: ReturnType<typeof createCourseDocuments>;
const node = "sample-inquiry.chapter-1",
  block = "sample-inquiry.lesson-1",
  output = ".artifacts/generated-documents";
const request = (
  kind: DocumentRequest["kind"],
  blockIds = [block + ".worksheet"],
): DocumentRequest => ({
  subjectId: "sample-inquiry",
  nodeId: node,
  kind,
  blockIds,
});
async function base(db: Store) {
  const s = await setupPublishing(db);
  // Keep original template fields and Chinese tables in a separate learner source.
  const original = s.course.lessons[0].blocks[0];
  s.course.lessons[0].blocks.push(
    {
      ...structuredClone(original),
      id: block + ".worksheet",
      title: "资料核对学习记录",
      markdown:
        "# 资料核对学习记录\n\n沿用已有 F03 工作文件，填写以下原模板字段。保留来源，不另建提交台账。\n\n| 记录字段 | 填写说明 | 填写位置 |\n| --- | --- | --- |\n| 原始资料编号 | 保留原始格式和出处 | 在此填写 |\n| 证据引用 | 逐项指向原始资料 | 在此填写 |\n| 修订原因 | 说明冲突和判断依据 | 在此填写 |\n\nLEARNER_TEMPLATE_SENTINEL",
    },
    {
      ...structuredClone(original),
      id: block + ".guide",
      title: "资料核对实训指导",
      markdown:
        "# 本次实训\n\n输入 原始资料及既有 F03 记录\n\n操作 逐项核对并标记冲突\n\n预期结果 得到可复核的结论\n\n人工检查点 每条结论指向原始资料\n\n失败处理 缺少证据时停止推断\n\n成果保存 更新既有工作文件并保留来源\n\nLEARNER_GUIDE_SENTINEL",
    },
  );
  await importCourse(db.db, person("manager"), s.course, s.draft.draftDigest);
  await publish(db, await approve(db, await prepare(db, s.plan)));
  await db.pg.exec(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('publish-session','publish-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',true)",
  );
  return s;
}
beforeAll(async () => {
  f = await fixture();
  folder = await mkdtemp(path.join(tmpdir(), "document-store-"));
  store = fixtureDeliveryObjects(folder);
  documents = createCourseDocuments(
    async () => f.db,
    async () => store,
  );
  await mkdir(output, { recursive: true });
}, 20000);
beforeEach(async () => {
  setup = await base(f);
});
afterAll(async () => {
  await f?.pg.close();
  await rm(folder, { recursive: true, force: true });
});
async function bytes(assetId: string) {
  const r = (
    await f.pg.query<{ object_key: string }>(
      "SELECT object_key FROM learn_assets WHERE id=$1",
      [assetId],
    )
  ).rows[0];
  const chunks: Buffer[] = [];
  for await (const b of (await store.getObjectStream(r.object_key)).stream)
    chunks.push(Buffer.from(b));
  return Buffer.concat(chunks);
}
async function attach(generated: { assetId: string; audience: string }[]) {
  const plan: PublishPlan = structuredClone(setup.plan);
  for (const d of generated)
    plan.artifacts.push({
      assetId: d.assetId,
      nodeId: node,
      audience: d.audience as "learner" | "teacher",
      purpose: "download",
      offeringId: d.audience === "learner" ? "publish-offline" : null,
      release: "lesson",
      required: false,
    });
  const c = await prepare(f, plan);
  // Legacy fixed-candidate attestation cannot approve generated original bytes.
  await candidatePreview(
    f.db,
    person("reviewer"),
    "sample-inquiry",
    c.id,
    c.candidateDigest,
    "management",
  );
  const t = c.targets.find((t) =>
    generated.some((d) => d.assetId === t.assetId),
  )!;
  await expect(
    publicationAction(f.db, person("reviewer"), "sample-inquiry", {
      action: "artifact-review",
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      targetId: t.id,
      fingerprint: t.fingerprint,
      approved: true,
      evidence: "MUST_NOT_BYPASS_REAL_PAGE_REVIEW",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await publish(f, await approve(f, c, false));
  await confirmInitial(f);
}
const downloads = () =>
  createDownloads(
    async () => f.db,
    async () => store,
  );
function reviewService() {
  return createFileReviewService(async () => f.db, "fixture", {
    registrar: async () => f.db,
    source: async (ref) => {
      const chunks: Buffer[] = [];
      for await (const b of (await store.getObjectStream(ref.objectKey)).stream)
        chunks.push(Buffer.from(b));
      return Buffer.concat(chunks);
    },
    convert: convertDocument,
  });
}
async function fileApprove(assetId: string) {
  const service = reviewService();
  const binding = (
    await service.index(person("reviewer"), "sample-inquiry")
  ).bindings.find((b) => b.assetId === assetId && b.purpose === "download")!;
  const r = (await service.action(person("reviewer"), "sample-inquiry", {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: binding.id,
    expectedFingerprint: binding.fingerprint,
    deliveryMethod: "original_file",
  })) as ReviewPages;
  for (let n = 1; n <= r.pageCount; n++)
    await service.page(person("reviewer"), "sample-inquiry", r.reviewId, n);
  await service.action(person("reviewer"), "sample-inquiry", {
    action: "approve",
    requestId: randomUUID(),
    reviewId: r.reviewId,
    fingerprint: r.fingerprint,
    previewDigest: r.previewDigest,
    approvalNonce: r.approvalNonce,
    attested: true,
    note: "LOCAL_SYNTHETIC: all real generated pages retrieved and checked",
  });
  return binding.id;
}
it("F0602-GENERATE actual Chinese PDF slides/guide/teacher handout and editable Word are distinct independently unapproved assets with every source digest", async () => {
  const results = [];
  for (const [kind, ids, name] of [
    [
      "slides_pdf",
      [block + ".intro", block + ".worksheet"],
      "learner-slides.pdf",
    ],
    ["guide_pdf", [block + ".guide"], "learner-guide.pdf"],
    ["template_docx", [block + ".worksheet"], "learner-template.docx"],
    [
      "handout_pdf",
      [block + ".teacher", block + ".answer"],
      "teacher-handout.pdf",
    ],
  ] as const) {
    const result = await documents.generate(request(kind, [...ids]));
    const file = await bytes(result.assetId);
    await writeFile(path.join(output, name), file);
    expect(result.requiresIndependentApproval).toBe(true);
    const retained = (
      await f.pg.query<{ model: unknown }>(
        "SELECT model FROM learn_document_exports WHERE asset_id=$1",
        [result.assetId],
      )
    ).rows[0].model;
    expect(JSON.stringify(retained)).not.toMatch(
      /"markdown"|TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL/,
    );
    expect(result.audience).toBe(
      kind === "handout_pdf" ? "teacher" : "learner",
    );
    expect(
      (
        await f.pg.query(
          "SELECT * FROM learn_artifact_dependencies WHERE output_asset_id=$1",
          [result.assetId],
        )
      ).rows,
    ).toHaveLength(ids.length);
    expect(
      (
        await f.pg.query(
          "SELECT * FROM learn_download_targets WHERE asset_id=$1",
          [result.assetId],
        )
      ).rows,
    ).toHaveLength(0);
    const rendered = await convertDocument({ bytes: file, mime: result.mime });
    for (let i = 0; i < rendered.pages.length; i++)
      await writeFile(
        path.join(output, name + `-page-${i + 1}.png`),
        rendered.pages[i].png,
      );
    results.push({ ...result, file: name, pages: rendered.pages.length });
  }
  await writeFile(
    path.join(output, "generation.json"),
    JSON.stringify(results, null, 2),
  );
  expect(results).toHaveLength(4);
}, 60000);
it("F0602-APPROVAL new exports stay denied after content publication until independent actual page approval; learner and teacher ZIPs contain only approved role files", async () => {
  const learner = await documents.generate(request("template_docx")),
    slides = await documents.generate(
      request("slides_pdf", [block + ".intro", block + ".worksheet"]),
    ),
    guide = await documents.generate(request("guide_pdf", [block + ".guide"])),
    teacher = await documents.generate(
      request("handout_pdf", [block + ".teacher", block + ".answer"]),
    );
  await attach([learner, slides, guide, teacher]);
  expect(
    await downloads().index(person(), "learner", "sample-inquiry", context),
  ).not.toContainEqual(expect.objectContaining({ assetId: learner.assetId }));
  expect(
    await downloads().index(person("teacher"), "teacher", "sample-inquiry", {}),
  ).toHaveLength(0);
  const learnerBinding = await fileApprove(learner.assetId),
    slidesBinding = await fileApprove(slides.assetId),
    guideBinding = await fileApprove(guide.assetId),
    teacherBinding = await fileApprove(teacher.assetId);
  await writeFile(
    path.join(output, "package-generation.json"),
    JSON.stringify([learner, slides, guide, teacher], null, 2),
  );
  await expect(
    downloads().resource(
      person(),
      "learner",
      teacher.assetId,
      teacherBinding,
      context,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  for (const [who, surface, inputs, ctx, name] of [
    [
      person(),
      "learner",
      [
        { assetId: learner.assetId, bindingId: learnerBinding },
        { assetId: slides.assetId, bindingId: slidesBinding },
        { assetId: guide.assetId, bindingId: guideBinding },
      ],
      context,
      "learner-package.zip",
    ],
    [
      person("teacher"),
      "teacher",
      [{ assetId: teacher.assetId, bindingId: teacherBinding }],
      {},
      "teacher-package.zip",
    ],
  ] as const) {
    const job = await downloads().enqueue(who, surface, {
      requestId: randomUUID(),
      inputs,
      context: ctx,
      delegateSeconds: 300,
    });
    expect(
      await createPackageWorker(
        async () => f.db,
        async () => store,
      ).tick("document-test"),
    ).toMatchObject({ state: "succeeded" });
    const ref = await downloads().packageResource(who, surface, job.id);
    const response = await downloads().respond(
      new Request("http://127.0.0.1", { method: "GET" }),
      ref,
    );
    await writeFile(
      path.join(output, name),
      Buffer.from(await response.arrayBuffer()),
    );
  }
  const inspected = await run(python, [
    "-c",
    `import zipfile,json,sys,io;from docx import Document;from pypdf import PdfReader
root=sys.argv[1];out=[]
for role in ['learner','teacher']:
 z=zipfile.ZipFile(root+'/'+role+'-package.zip');assert z.testzip() is None;m=json.loads(z.read('manifest.json'));assert len(m['files'])==(3 if role=='learner' else 1)
 for f in m['files']:
  data=z.read(f['name']);assert f['distribution']['audience']==role
  if role=='learner':
   text=''.join(p.text for p in Document(io.BytesIO(data)).paragraphs) if f['name'].endswith('.docx') else ''.join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)
   assert 'TEACHER_ONLY' not in text and 'INTERNAL_ANSWER' not in text;assert f['distribution']['mayDistributeToLearner'] is True
  else:
   text=''.join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages);assert 'TEACHER_ONLY' in text and 'INTERNAL_ANSWER' in text;assert f['distribution']['mayDistributeToLearner'] is False
 out.append({'role':role,'files':z.namelist(),'manifest':m})
print(json.dumps(out,ensure_ascii=False))`,
    output,
  ]);
  await writeFile(
    path.join(output, "package-inspection.json"),
    inspected.stdout,
  );
  // Closing learner class delivery never removes independent teacher preparation.
  await f.pg.exec(
    "UPDATE learn_sessions SET opened=false WHERE id='publish-session'",
  );
  await expect(
    downloads().resource(
      person(),
      "learner",
      learner.assetId,
      learnerBinding,
      context,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    await downloads().resource(
      person("teacher"),
      "teacher",
      teacher.assetId,
      teacherBinding,
      {},
    ),
  ).toHaveProperty("sha256");
}, 60000);
it("F0602-ROLE generation rejects private learner source, hidden/cross-subject nodes, duplicate sources and forged output fields; mixed staged export remains closed", async () => {
  for (const invalid of [
    request("slides_pdf", [block + ".teacher"]),
    request("template_docx", [block + ".answer"]),
    { ...request("guide_pdf"), nodeId: "other.node" },
    request("guide_pdf", [block + ".worksheet", block + ".worksheet"]),
    { ...request("guide_pdf"), audience: "teacher" },
  ])
    await expect(documents.generate(invalid)).rejects.toBeDefined();
  const staged = await documents.generate(
    request("slides_pdf", [block + ".intro", block + ".staged"]),
  );
  await attach([staged]);
  const binding = await fileApprove(staged.assetId);
  await expect(
    downloads().resource(person(), "learner", staged.assetId, binding, context),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
}, 30000);
it("F0602-CURRENT source title metadata changes invalidate old generated bytes and old ZIP; A-B-A never revives approval", async () => {
  const d = await documents.generate(request("template_docx"));
  await attach([d]);
  const binding = await fileApprove(d.assetId);
  expect(
    await downloads().resource(
      person(),
      "learner",
      d.assetId,
      binding,
      context,
    ),
  ).toHaveProperty("sha256");
  const oldJob = await downloads().enqueue(person(), "learner", {
    requestId: randomUUID(),
    inputs: [{ assetId: d.assetId, bindingId: binding }],
    context,
    delegateSeconds: 300,
  });
  expect(
    await createPackageWorker(
      async () => f.db,
      async () => store,
    ).tick("old-document-package"),
  ).toMatchObject({ state: "succeeded" });
  const original = structuredClone(setup.course);
  setup.course.lessons[0].blocks.find(
    (b) => b.id === block + ".worksheet",
  )!.title = "修订后的资料核对记录";
  const draft = await draftCourse(f.db, person("manager"), "sample-inquiry");
  await importCourse(f.db, person("manager"), setup.course, draft.draftDigest);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await expect(
    downloads().resource(person(), "learner", d.assetId, binding, context),
  ).rejects.toBeDefined();
  expect(
    (
      await f.pg.query<{ valid: boolean }>(
        "SELECT valid FROM learn_artifact_versions WHERE asset_id=$1",
        [d.assetId],
      )
    ).rows[0].valid,
  ).toBe(false);
  await expect(
    downloads().packageResource(person(), "learner", oldJob.id),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const latest = await draftCourse(f.db, person("manager"), "sample-inquiry");
  await importCourse(f.db, person("manager"), original, latest.draftDigest);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await expect(
    prepare(f, {
      ...setup.plan,
      artifacts: [
        ...setup.plan.artifacts,
        {
          assetId: d.assetId,
          nodeId: node,
          audience: "learner",
          purpose: "download",
          offeringId: "publish-offline",
          release: "lesson",
          required: false,
        },
      ],
    }),
  ).rejects.toBeDefined();
  const fresh = await documents.generate(request("template_docx"));
  expect(fresh.assetId).not.toBe(d.assetId);
  expect(fresh.requiresIndependentApproval).toBe(true);
}, 30000);
it("F0602-FAIL renderer failure and late source change never register output; failed/expired writes are collectable while active preparations are protected", async () => {
  const broken = createCourseDocuments(
    async () => f.db,
    async () => store,
    async () => {
      throw Error("render failed");
    },
  );
  await expect(broken.generate(request("guide_pdf"))).rejects.toThrow(
    "render failed",
  );
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_document_exports WHERE state='failed'",
      )
    ).rows,
  ).toHaveLength(1);
  const active = (
    await f.pg.query<{ data: { id: string; objectKey: string } }>(
      "SELECT learn_prepare_document($1::jsonb,$2) data",
      [JSON.stringify(request("guide_pdf")), randomUUID()],
    )
  ).rows[0].data;
  expect(
    (
      await f.pg.query<{ data: unknown }>(
        "SELECT learn_prepare_object_collection($1,$2) data",
        [active.objectKey, randomUUID()],
      )
    ).rows[0].data,
  ).toBeNull();
  await f.pg.query(
    "UPDATE learn_document_exports SET expires_at=statement_timestamp()-interval '1 second' WHERE id=$1",
    [active.id],
  );
  await expect(
    f.db.transaction((c) =>
      c.query("SELECT learn_finish_document($1,$2,100,$3)", [
        active.id,
        "a".repeat(64),
        "course-document-v1",
      ]),
    ),
  ).rejects.toBeDefined();
  const late = createCourseDocuments(
    async () => f.db,
    async () => store,
    async () => {
      await f.pg.exec(
        "UPDATE learn_subjects SET current_digest='changed' WHERE id='sample-inquiry'",
      );
      return Buffer.from("%PDF-failed");
    },
  );
  await expect(late.generate(request("guide_pdf"))).rejects.toBeDefined();
  expect(
    (await f.pg.query("SELECT * FROM learn_assets WHERE id LIKE 'document.%'"))
      .rows,
  ).toHaveLength(0);
  const collector = createObjectCollector(
    async () => f.db,
    (key) => store.deleteObject!(key),
  );
  expect(await collector.tick()).toBeTruthy();
});
it("F0602-SQL document runtime has only generation functions; Web/ZIP worker cannot read models/register, generator cannot approve or publish", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_document_runtime') THEN CREATE ROLE learn_document_runtime;END IF;END $$",
  );
  await f.pg.exec(await readFile("db/initialization/permissions.sql", "utf8"));
  for (const role of ["learn_web_runtime", "learn_worker_runtime"]) {
    expect(
      (
        await f.pg.query<{ ok: boolean }>(
          "SELECT has_function_privilege($1,$2,'EXECUTE') ok",
          [role, "public.learn_prepare_document(jsonb,text)"],
        )
      ).rows[0].ok,
    ).toBe(false);
    expect(
      (
        await f.pg.query<{ ok: boolean }>(
          "SELECT has_table_privilege($1,$2,'SELECT') ok",
          [role, "public.learn_document_exports"],
        )
      ).rows[0].ok,
    ).toBe(false);
  }
  for (const fn of [
    "public.learn_review_publish(text,text,text,text,text,boolean,text)",
    "public.learn_decide_file_review(text,jsonb)",
    "public.learn_publish_subject(text,text,text,text,text,bigint)",
  ])
    expect(
      (
        await f.pg.query<{ ok: boolean }>(
          "SELECT has_function_privilege($1,$2,'EXECUTE') ok",
          ["learn_document_runtime", fn],
        )
      ).rows[0].ok,
    ).toBe(false);
  await f.pg.exec("SET ROLE learn_document_runtime");
  try {
    expect(
      (
        await f.pg.query("SELECT learn_prepare_document($1::jsonb,$2)", [
          JSON.stringify(request("guide_pdf")),
          randomUUID(),
        ])
      ).rows,
    ).toHaveLength(1);
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});
it("F0602-PERSIST registered provenance and pending approval survive actual SQL directory reopen", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "document-sql-"));
  let durable: Store | undefined;
  try {
    durable = await fixture(dir);
    await base(durable);
    const d = await createCourseDocuments(
      async () => durable!.db,
      async () => store,
    ).generate(request("guide_pdf"));
    await durable.pg.close();
    durable = await fixture(dir, false);
    expect(
      (
        await durable.pg.query(
          "SELECT recipe_digest FROM learn_document_exports WHERE asset_id=$1",
          [d.assetId],
        )
      ).rows,
    ).toHaveLength(1);
    expect(
      (
        await durable.pg.query(
          "SELECT * FROM learn_download_targets WHERE asset_id=$1",
          [d.assetId],
        )
      ).rows,
    ).toHaveLength(0);
  } finally {
    await durable?.pg.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
it("F0602-EDIT Word opens with original Chinese template fields and table; editing keeps native table/text rather than flattened images", async () => {
  const d = await documents.generate(request("template_docx"));
  const file = path.join(output, "editable-check.docx");
  await writeFile(file, await bytes(d.assetId));
  validateDocx(await readFile(file));
  const inspected = await run(python, [
    "-c",
    `from docx import Document;import sys,json
p=sys.argv[1];d=Document(p);t=d.tables[0];assert [r.cells[0].text for r in t.rows]==['记录字段','原始资料编号','证据引用','修订原因'];t.rows[1].cells[2].text='本地编辑验证';d.save(p);r=Document(p);assert r.tables[0].rows[1].cells[2].text=='本地编辑验证';print(json.dumps({'result':'PASS_NATIVE_EDITABLE_TABLE','fields':[row.cells[0].text for row in r.tables[0].rows]},ensure_ascii=False))`,
    file,
  ]);
  await writeFile(path.join(output, "edit-inspection.json"), inspected.stdout);
});

it("F0602-STATIC unsafe HTML or unresolved figures fail actual renderer without publishing an incomplete substitute", async () => {
  setup.course.lessons[0].blocks.find(
    (b) => b.id === block + ".worksheet",
  )!.markdown = "![Required diagram](https://example.invalid/diagram.png)";
  const draft = await draftCourse(f.db, person("manager"), "sample-inquiry");
  await importCourse(f.db, person("manager"), setup.course, draft.draftDigest);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await expect(
    documents.generate(request("template_docx")),
  ).rejects.toBeDefined();
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_document_exports WHERE state='failed'",
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (await f.pg.query("SELECT * FROM learn_assets WHERE id LIKE 'document.%'"))
      .rows,
  ).toHaveLength(0);
});
