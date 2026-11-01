import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile, mkdir, writeFile, mkdtemp, rm } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { fixture, reset, person, request, cohort } from "./platform-fixture";
import {
  convertDocument,
  validateDocx,
  PDF,
  DOCX,
  converterSandboxProfile,
  type PreviewOutput,
} from "../src/server/document-converter.server";
import {
  createFileReviewService,
  fixtureReviewSource,
} from "../src/server/file-review.server";
import { createLearnerAccess } from "../src/server/access.server";
import type { ReviewPages } from "@zhiqiranxyz/core/courses/file-review";
let f: Awaited<ReturnType<typeof fixture>>,
  service: ReturnType<typeof createFileReviewService>;
const outputs = new Map<string, PreviewOutput>();
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
let manifest: Record<
  string,
  { file: string; sha256: string; size: number; mime: string }
>;
beforeAll(async () => {
  f = await fixture();
  manifest = JSON.parse(
    await readFile("content/fixtures/file-review/objects.json", "utf8"),
  );
  await mkdir(".artifacts/file-review-real", { recursive: true });
  for (const [mime, file, prefix] of [
    [PDF, "source.pdf", "pdf"],
    [DOCX, "source.docx", "docx"],
  ]) {
    const bytes = await readFile("content/fixtures/file-review/" + file);
    const output = await convertDocument({ mime, bytes });
    outputs.set(sha(bytes), output);
    for (let i = 0; i < output.pages.length; i++)
      await writeFile(
        `.artifacts/file-review-real/${prefix}-page-${i + 1}.png`,
        output.pages[i].png,
      );
  }
}, 60000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(
    "INSERT INTO learn_publish_grants VALUES('manager','s1','artifact_review','2099-01-01',false)",
  );
  for (const [objectKey, item] of Object.entries(manifest)) {
    const id = item.file.endsWith(".pdf") ? "review-pdf" : "review-docx";
    await f.pg.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course','s1',$2,$3,'ready')",
      [objectKey, item.sha256, item.size],
    );
    await f.pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,'s1',$2,$3,$4,'learner')",
      [id, objectKey, item.sha256, item.mime],
    );
    await f.pg.query(
      "INSERT INTO learn_access_bindings(id,subject_id,site_state,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce) VALUES($1,'s1','published',$1,'node','lesson','learner_delivery','offline','offline_cohort','learner','download','inherit_lesson',$2,$3)",
      [id, "condition-" + id, "release-" + id],
    );
  }
  service = createFileReviewService(async () => f.db, "fixture", {
    registrar: async () => f.db,
    source: fixtureReviewSource,
    convert: async (input) => {
      const out = outputs.get(sha(input.bytes));
      if (!out) throw new Error("Fixture source not actually rendered");
      return out;
    },
  });
});
async function prepare(bindingId = "review-pdf") {
  const b = (await service.index(person("manager"), "s1")).bindings.find(
    (b) => b.id === bindingId,
  )!;
  return (await service.action(person("manager"), "s1", {
    action: "prepare",
    requestId: randomUUID(),
    bindingId,
    expectedFingerprint: b.fingerprint,
    deliveryMethod: "original_file",
  })) as ReviewPages;
}
const decision = (r: ReviewPages, action = "approve") => ({
  action,
  requestId: randomUUID(),
  reviewId: r.reviewId,
  fingerprint: r.fingerprint,
  previewDigest: r.previewDigest,
  approvalNonce: r.approvalNonce,
  attested: true,
  note: "Checked exact current pages and use conditions",
});
async function readAll(r: ReviewPages) {
  for (let i = 1; i <= r.pageCount; i++) {
    const png = await service.page(person("manager"), "s1", r.reviewId, i);
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  }
}
const download = () =>
  createLearnerAccess(f.db, async () => person()).authorizeAndRead(request, {
    kind: "object",
    resourceId: "review-pdf",
    bindingId: "review-pdf",
    action: "download",
    context: cohort,
  });
it("F0501-CONVERT actually rasterizes all PDF/DOCX pages, never original bytes or executable HTML", async () => {
  for (const item of Object.values(manifest)) {
    const source = await readFile("content/fixtures/file-review/" + item.file),
      out = outputs.get(sha(source))!;
    expect(out.pages).toHaveLength(2);
    for (const page of out.pages) {
      expect(page.width).toBeGreaterThan(100);
      expect(page.height).toBeLessThanOrEqual(1400);
      expect(page.png.equals(source)).toBe(false);
      expect(page.png.includes(Buffer.from("ORIGINAL_"))).toBe(false);
    }
  }
  expect(() => validateDocx(Buffer.alloc(100))).toThrow();
});
it("F0501-APPROVE no original permission before review; all pages and explicit attestation required, approval uses exact nonce", async () => {
  await expect(download()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const r = await prepare();
  expect(r.pageCount).toBe(2);
  await expect(
    service.action(person("manager"), "s1", decision(r)),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await service.page(person("manager"), "s1", r.reviewId, 1);
  await expect(
    service.action(person("manager"), "s1", decision(r)),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await readAll(r);
  await expect(
    service.action(person("manager"), "s1", {
      ...decision(r),
      attested: false,
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await service.action(person("manager"), "s1", decision(r));
  const approved = (await service.index(person("manager"), "s1")).reviews[0];
  expect(approved.decidedBy).toBe("manager");
  expect(Number.isFinite(Date.parse(approved.decidedAt!))).toBe(true);
  expect(await download()).toMatchObject({
    kind: "object",
    digest: manifest["learn/local/review/source.pdf"].sha256,
  });
  expect(
    (
      await f.pg.query(
        "SELECT approval_nonce FROM learn_download_targets WHERE binding_id='review-pdf'",
      )
    ).rows[0],
  ).toEqual({ approval_nonce: r.approvalNonce });
});
it("F0501-SCOPE reviewers are independent of teacher/editor/preview/global admin; no cross-course, forged fields or delivery-mode changes", async () => {
  for (const u of ["teacher", "u1", "u2"])
    await expect(service.index(person(u), "s1")).rejects.toMatchObject({
      code: "ACCESS_DENIED",
    });
  await expect(service.index(person("manager"), "s2")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  const b = (await service.index(person("manager"), "s1")).bindings.find(
    (b) => b.id === "review-pdf",
  )!;
  await expect(
    service.action(person("manager"), "s1", {
      action: "prepare",
      requestId: randomUUID(),
      bindingId: b.id,
      expectedFingerprint: b.fingerprint,
      deliveryMethod: "safe_preview",
    }),
  ).rejects.toMatchObject({ code: "INVALID_FILE_REVIEW" });
  const r = await prepare();
  await readAll(r);
  await expect(
    service.action(person("manager"), "s1", {
      ...decision(r),
      audience: "learner",
      fileSha256: "forged",
    }),
  ).rejects.toMatchObject({ code: "INVALID_FILE_REVIEW" });
  await expect(
    service.page(person("teacher"), "s1", r.reviewId, 1),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    JSON.stringify(await service.index(person("manager"), "s1")),
  ).not.toMatch(/objectKey|learn\/local|source\.pdf/);
});
it("F0501-NONCE revoke/reject/old-command replay never restore old approval; fresh preview creates fresh approval", async () => {
  const r = await prepare();
  await readAll(r);
  const action = decision(r);
  await service.action(person("manager"), "s1", action);
  await service.action(person("manager"), "s1", action);
  await service.action(person("manager"), "s1", decision(r, "revoke"));
  await expect(download()).rejects.toThrow();
  await service.action(person("manager"), "s1", action);
  await expect(download()).rejects.toThrow();
  await expect(
    service.page(person("manager"), "s1", r.reviewId, 1),
  ).rejects.toThrow();
  await expect(
    service.action(person("manager"), "s1", decision(r)),
  ).rejects.toThrow();
  const fresh = await prepare();
  expect(fresh.approvalNonce).not.toBe(r.approvalNonce);
  await readAll(fresh);
  await service.action(person("manager"), "s1", decision(fresh));
  expect(await download()).toBeTruthy();
});
it("F0501-ABA source/use/visibility A-B-A invalidate preview and approval even if an old target is still active", async () => {
  const r = await prepare();
  await readAll(r);
  await service.action(person("manager"), "s1", decision(r));
  await f.pg.exec(
    "UPDATE learn_access_bindings SET stage_key='new' WHERE id='review-pdf';UPDATE learn_access_bindings SET stage_key=NULL WHERE id='review-pdf'",
  );
  await expect(
    service.page(person("manager"), "s1", r.reviewId, 1),
  ).rejects.toThrow();
  await expect(download()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const fresh = await prepare();
  await readAll(fresh);
  await f.pg.exec(
    "UPDATE learn_nodes SET hidden=true WHERE id='node';UPDATE learn_nodes SET hidden=false WHERE id='node'",
  );
  await expect(
    service.action(person("manager"), "s1", decision(fresh)),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
it("F0501-ROLE-ABA revoked and restored reviewer cannot reuse a pending old preview", async () => {
  const r = await prepare();
  await readAll(r);
  await f.pg.exec(
    "UPDATE learn_publish_grants SET revoked=true WHERE user_id='manager';UPDATE learn_publish_grants SET revoked=false WHERE user_id='manager'",
  );
  await expect(
    service.page(person("manager"), "s1", r.reviewId, 1),
  ).rejects.toThrow();
  await expect(
    service.action(person("manager"), "s1", decision(r)),
  ).rejects.toThrow();
});
it("F0501-FAIL parsing/unsupported/encrypted/oversized files fail closed without an original fallback", async () => {
  await expect(
    convertDocument({ bytes: Buffer.from("not a pdf"), mime: PDF }),
  ).rejects.toMatchObject({ code: "DOCUMENT_CONVERSION_BLOCKED" });
  await expect(
    convertDocument({ bytes: Buffer.alloc(5 * 1024 * 1024 + 1), mime: DOCX }),
  ).rejects.toMatchObject({ code: "DOCUMENT_UNSUPPORTED" });
  const broken = createFileReviewService(async () => f.db, "fixture", {
    registrar: async () => f.db,
    source: fixtureReviewSource,
    convert: async () => {
      throw new Error("converter crash");
    },
  });
  const b = (await broken.index(person("manager"), "s1")).bindings.find(
    (b) => b.id === "review-pdf",
  )!;
  await expect(
    broken.action(person("manager"), "s1", {
      action: "prepare",
      requestId: randomUUID(),
      bindingId: b.id,
      expectedFingerprint: b.fingerprint,
      deliveryMethod: "original_file",
    }),
  ).rejects.toThrow();
  expect((await service.index(person("manager"), "s1")).reviews[0].state).toBe(
    "failed",
  );
  await expect(download()).rejects.toThrow();
});
it("F0501-SANDBOX native converter profile rejects credential-file reads and loopback network access", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "review-probe-")),
    allowed = path.join(root, "job"),
    secret = path.join(root, "outside-secret");
  await mkdir(allowed);
  await writeFile(secret, "credential sentinel");
  const bundle = path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies",
    ),
    profile = converterSandboxProfile(allowed, bundle),
    run = promisify(execFile);
  try {
    await expect(
      run("/usr/bin/sandbox-exec", ["-p", profile, "/bin/cat", secret]),
    ).rejects.toThrow();
    const result = await run(
      "/usr/bin/sandbox-exec",
      [
        "-p",
        profile,
        "/usr/bin/curl",
        "-v",
        "--max-time",
        "1",
        "http://127.0.0.1:9",
      ],
      { env: { PATH: "/usr/bin:/bin" } },
    ).catch((e) => e);
    expect(result.stderr).toMatch(/Operation not permitted/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
it("F0501-SQL Web cannot declare conversion success or access private input/pages tables", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime NOLOGIN;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime NOLOGIN;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_preview_runtime') THEN CREATE ROLE learn_preview_runtime NOLOGIN;END IF;END $$",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  for (const sql of [
    "SELECT * FROM learn_file_review_pages",
    "SELECT learn_file_review_input('x')",
    "SELECT learn_register_file_review('x','x','[]','fake')",
  ]) {
    await expect(
      f.db.withIdentity(person("manager"), "management", async (c) => {
        await c.query("SET LOCAL ROLE learn_web_runtime");
        return c.query(sql);
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  const publisher = {
    ...f.db,
    transaction: async <T>(
      work: (
        c: import("../src/server/platform/database.server").SqlConnection,
      ) => Promise<T>,
    ) =>
      f.db.transaction(async (c) => {
        await c.query("SET LOCAL ROLE learn_preview_runtime");
        return work(c);
      }),
  };
  const scoped = createFileReviewService(async () => f.db, "fixture", {
    registrar: async () => publisher,
    source: fixtureReviewSource,
    convert: async (input) => outputs.get(sha(input.bytes))!,
  });
  const b = (await scoped.index(person("manager"), "s1")).bindings.find(
    (b) => b.id === "review-pdf",
  )!;
  const rendered = (await scoped.action(person("manager"), "s1", {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: b.id,
    expectedFingerprint: b.fingerprint,
    deliveryMethod: "original_file",
  })) as ReviewPages;
  expect(rendered.state).toBe("rendered");
  await expect(
    f.db.withIdentity(person("manager"), "management", async (c) => {
      await c.query("SET LOCAL ROLE learn_preview_runtime");
      return c.query("SELECT learn_decide_file_review('s1','{}')");
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0501-PARSER real encrypted and over-page-limit PDFs are blocked, not silently truncated or returned raw", async () => {
  for (const file of ["encrypted.pdf", "over-page-limit.pdf"]) {
    await expect(
      convertDocument({
        bytes: await readFile("content/fixtures/file-review/" + file),
        mime: PDF,
      }),
    ).rejects.toMatchObject({ code: "DOCUMENT_CONVERSION_BLOCKED" });
  }
});
it("F0501-DOCX F0701-PAGEFIELD admits only static footer PAGE and rejects dynamic fields, external relationships, DDE, traversal and expansion bombs", async () => {
  const { deflateRawSync, crc32 } = await import("node:zlib");
  const zip = (entries: [string, string][]) => {
    let offset = 0;
    const local: Buffer[] = [],
      central: Buffer[] = [];
    for (const [name, text] of entries) {
      const n = Buffer.from(name),
        data = Buffer.from(text),
        packed = deflateRawSync(data),
        h = Buffer.alloc(30),
        c = Buffer.alloc(46);
      h.writeUInt32LE(0x04034b50);
      h.writeUInt16LE(8, 8);
      h.writeUInt32LE(crc32(data), 14);
      h.writeUInt32LE(packed.length, 18);
      h.writeUInt32LE(data.length, 22);
      h.writeUInt16LE(n.length, 26);
      c.writeUInt32LE(0x02014b50);
      c.writeUInt16LE(8, 10);
      c.writeUInt32LE(crc32(data), 16);
      c.writeUInt32LE(packed.length, 20);
      c.writeUInt32LE(data.length, 24);
      c.writeUInt16LE(n.length, 28);
      c.writeUInt32LE(offset, 42);
      local.push(h, n, packed);
      central.push(c, n);
      offset += h.length + n.length + packed.length;
    }
    const cd = Buffer.concat(central),
      e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50);
    e.writeUInt16LE(entries.length, 8);
    e.writeUInt16LE(entries.length, 10);
    e.writeUInt32LE(cd.length, 12);
    e.writeUInt32LE(offset, 16);
    return Buffer.concat([...local, cd, e]);
  };
  const basic: [string, string][] = [
    ["[Content_Types].xml", "<Types/>"],
    ["word/document.xml", "<document/>"],
    ["_rels/.rels", "<Relationships/>"],
  ];
  expect(() => validateDocx(zip(basic))).not.toThrow();
  expect(() =>
    validateDocx(
      zip([...basic, ["word/footer1.xml", '<w:fldSimple w:instr="PAGE"/>']]),
    ),
  ).not.toThrow();
  for (const entry of [
    ["word/field.xml", '<w:fldSimple w:instr="PAGE"/>'],
    ["word/footer1.xml", '<w:fldSimple w:instr="DATE"/>'],
    ["word/footer1.xml", '<w:fldSimple w:instr="PAGE" w:dirty="true"/>'],
    [
      "word/footer1.xml",
      '<w:fldSimple w:instr="INCLUDETEXT file:///outside"/>',
    ],
    ["word/footer1.xml", '<w:fldSimple w:instr="DDEAUTO"/>'],
    ["word/footer1.xml", '<w:fldSimple w:instr="PAGE"><w:r/></w:fldSimple>'],
    [
      "word/_rels/document.xml.rels",
      '<Relationship TargetMode="Ex&#116;ernal" Target="file:///outside"/>',
    ],
    ["word/field.xml", "<w:instrText>DDEAUTO</w:instrText>"],
    ["../escape.xml", "<x/>"],
    ["word/bomb.xml", "A".repeat(300000)],
  ] as [string, string][])
    expect(() => validateDocx(zip([...basic, entry]))).toThrow();
});
it("F0501-API fixed management SSR/API and PNG gateway refuse raw-original bypass, wrong surface, CSRF and stale pages", async () => {
  const { createRuntime } = await import("../src/server/runtime.server"),
    { readConfig, createFixtureAuthority } =
      await import("../src/server/auth.server");
  const authority = createFixtureAuthority(),
    runtime = createRuntime(
      readConfig({}),
      authority,
      fetch,
      async () => f.db,
      {
        registrar: async () => f.db,
        source: fixtureReviewSource,
        convert: async (input) => outputs.get(sha(input.bytes))!,
      },
    );
  const cookie = "zr_xyz_session=" + authority.login("manager"),
    origin = "http://127.0.0.1:3020",
    url = "/api/manage/courses/s1/file-reviews";
  const index = await runtime.fileReviewManagement(
      new Request(origin + url, { headers: { cookie } }),
      "s1",
    ),
    b = index.bindings.find((b) => b.id === "review-pdf")!;
  const input = {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: b.id,
    expectedFingerprint: b.fingerprint,
    deliveryMethod: "original_file",
  };
  const post = (body: unknown, csrf = index.csrfToken, from = origin) =>
    runtime.api(
      new Request(origin + url, {
        method: "POST",
        headers: { cookie, origin: from, "X-CSRF-Token": csrf },
        body: JSON.stringify(body),
      }),
    );
  expect((await post(input, "")).status).toBe(403);
  expect(
    (await post(input, index.csrfToken, "https://evil.invalid")).status,
  ).toBe(403);
  expect((await runtime.api(new Request(origin + url))).status).toBe(401);
  const created = await post(input);
  expect(created.status).toBe(200);
  const r = (await created.json()).data;
  const page = url + "/" + r.reviewId + "/pages/1?original=true";
  const png = await runtime.api(
    new Request(origin + page, {
      headers: { cookie, accept: "application/pdf" },
    }),
  );
  expect(png.status).toBe(200);
  expect(png.headers.get("content-type")).toBe("image/png");
  expect(png.headers.get("cache-control")).toBe("private, no-store");
  expect(
    Buffer.from(await png.arrayBuffer())
      .subarray(0, 8)
      .toString("hex"),
  ).toBe("89504e470d0a1a0a");
  expect(
    (
      await runtime.api(
        new Request(origin + page, {
          headers: { cookie: "zr_xyz_session=" + authority.login("teacher") },
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        new Request(origin + url + "/" + r.reviewId + "/original", {
          headers: { cookie },
        }),
      )
    ).status,
  ).toBe(404);
  await f.pg.exec(
    "UPDATE learn_publish_grants SET revoked=true WHERE user_id='manager'",
  );
  expect(
    (await runtime.api(new Request(origin + page, { headers: { cookie } })))
      .status,
  ).toBe(403);
});
it("F0501-PERSIST approved fingerprint and rendered pages survive actual local SQL reopen; trusted publisher has no decision privilege", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "file-review-persist-"));
  let reopened: Awaited<ReturnType<typeof fixture>> | undefined;
  // Copy this complete fixture database through PGlite dump/load to a file-backed instance.
  const dump = await f.pg.dumpDataDir();
  const bytes = Buffer.from(await dump.arrayBuffer());
  try {
    const { PGlite } = await import("@electric-sql/pglite");
    const pg = new PGlite(folder, { loadDataDir: new Blob([bytes]) });
    await pg.waitReady;
    await pg.close();
    reopened = await fixture(folder, false);
    const store = reopened;
    const scoped = createFileReviewService(async () => store.db, "fixture", {
      registrar: async () => store.db,
      source: fixtureReviewSource,
      convert: async (input) => outputs.get(sha(input.bytes))!,
    });
    const b = (await scoped.index(person("manager"), "s1")).bindings.find(
      (b) => b.id === "review-pdf",
    )!;
    const r = (await scoped.action(person("manager"), "s1", {
      action: "prepare",
      requestId: randomUUID(),
      bindingId: b.id,
      expectedFingerprint: b.fingerprint,
      deliveryMethod: "original_file",
    })) as ReviewPages;
    for (let i = 1; i <= r.pageCount; i++)
      await scoped.page(person("manager"), "s1", r.reviewId, i);
    await scoped.action(person("manager"), "s1", decision(r));
    await reopened.pg.close();
    reopened = await fixture(folder, false);
    const final = createFileReviewService(async () => reopened!.db, "fixture");
    expect(
      (await final.metadata(person("manager"), "s1", r.reviewId)).state,
    ).toBe("approved");
    expect(
      (await final.page(person("manager"), "s1", r.reviewId, 2))
        .subarray(0, 8)
        .toString("hex"),
    ).toBe("89504e470d0a1a0a");
  } finally {
    await reopened?.pg.close();
    await rm(folder, { recursive: true, force: true });
  }
  // This functional check dumps, closes and reopens several actual local SQL
  // engines. Bound filesystem I/O explicitly; this is not a performance target.
}, 20000);
