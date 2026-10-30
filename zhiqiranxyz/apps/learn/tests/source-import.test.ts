import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import {
  cp,
  mkdtemp,
  rm,
  readFile,
  writeFile,
  unlink,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { sourceBundleSchema } from "@zhiqiranxyz/core/courses/sources";
import {
  readSourceBundle,
  importSourceBundle,
} from "../src/server/source-import.server";
import { importCourse, draftCourse } from "../src/server/courses.server";
import {
  publicationAction,
  publicationContext,
} from "../src/server/publishing.server";
import { fixture, reset, person } from "./platform-fixture";
const location = path.resolve("content/private/fde-samples");
let f: Awaited<ReturnType<typeof fixture>>;
let loaded: Awaited<ReturnType<typeof readSourceBundle>>;
beforeAll(async () => {
  loaded = await readSourceBundle();
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(
    "INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false)",
  );
});
const importCurrent = () =>
  importSourceBundle(f.db, person("manager"), null, null);
it("F0701-SOURCES reads ten current master/index files and 67 exact originals, preserves all 21 raw inputs and ten changed historical fingerprints", () => {
  const m = loaded.manifest;
  expect(m.sources.map((s) => s.id)).toEqual(
    Array.from(
      { length: 10 },
      (_, n) => "SRC-" + String(n + 1).padStart(2, "0"),
    ),
  );
  expect(m.files).toHaveLength(67);
  expect(loaded.data.size).toBe(67);
  expect(m.days.map((d) => d.inputFileIds.length)).toEqual([6, 5, 10]);
  expect(
    m.files.filter(
      (f) => f.priorSnapshot && f.priorSnapshot.sha256 !== f.sha256,
    ),
  ).toHaveLength(10);
  expect(m.files.filter((f) => f.mime === "application/pdf")).toHaveLength(2);
  expect(
    m.files.filter((f) => f.mime.includes("wordprocessingml")),
  ).toHaveLength(3);
  expect(m.files.some((f) => f.versionHint?.includes("1.45"))).toBe(true);
  expect(m.days.every((d) => Object.values(d.slots).length === 6)).toBe(true);
});
it("F0701-CLASSIFY all imported manuscript blocks remain private, source references resolve and source import never pretends to be a learner version or actual teaching", () => {
  expect(loaded.course.editorialState).toBe("draft");
  expect(loaded.course.teachingCheck).toEqual({
    state: "NOT_RUN",
    evidence: [],
  });
  expect(loaded.course.lessons.map((l) => l.code)).toEqual([
    "D02",
    "D06",
    "D16",
  ]);
  expect(
    loaded.course.nodes.every((n) => n.hidden && n.audience === "teacher"),
  ).toBe(true);
  for (const lesson of loaded.course.lessons)
    for (const b of lesson.blocks) {
      expect(["teacher", "internal_answer"]).toContain(b.audience);
      expect(loaded.data.has(b.source.ref)).toBe(true);
    }
  expect(
    loaded.course.lessons.every((l) =>
      l.blocks.some((b) => b.audience === "internal_answer"),
    ),
  ).toBe(true);
  expect(
    loaded.manifest.files.every(
      (f) =>
        f.rights.publication === "NOT_AUTHORIZED" &&
        f.rights.download === "NOT_APPROVED",
    ),
  ).toBe(true);
  expect(loaded.manifest.gaps.find((g) => g.id === "GAP-03")?.state).toBe(
    "UNKNOWN_RELEASE_RIGHTS",
  );
});
it("F0701-INTEGRITY refuses changed, absent, extra, symlinked and disguised native originals before any database import", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "source-tamper-"));
  try {
    await cp(location, temp, { recursive: true });
    const first = loaded.manifest.files[0],
      target = path.join(temp, "originals", first.path);
    const original = await readFile(target);
    await writeFile(target, Buffer.concat([original, Buffer.from("x")]));
    await expect(readSourceBundle(temp)).rejects.toThrow(
      "SOURCE_BYTES_CHANGED",
    );
    await unlink(target);
    await expect(readSourceBundle(temp)).rejects.toThrow(
      "SOURCE_INVENTORY_MISMATCH",
    );
    await writeFile(target, original);
    await writeFile(
      path.join(temp, "originals", "unlisted.txt"),
      "not inventoried",
    );
    await expect(readSourceBundle(temp)).rejects.toThrow(
      "SOURCE_INVENTORY_MISMATCH",
    );
    await unlink(path.join(temp, "originals", "unlisted.txt"));
    await unlink(target);
    await symlink(path.join(location, "originals", first.path), target);
    await expect(readSourceBundle(temp)).rejects.toThrow("SOURCE_LINK_REFUSED");
    await unlink(target);
    await writeFile(target, original);
    const m = structuredClone(loaded.manifest),
      pdf = m.files.find((f) => f.mime === "application/pdf")!,
      fake = Buffer.alloc(pdf.size, 65);
    pdf.sha256 = createHash("sha256").update(fake).digest("hex");
    await writeFile(path.join(temp, "originals", pdf.path), fake);
    await writeFile(path.join(temp, "manifest.json"), JSON.stringify(m));
    await expect(readSourceBundle(temp)).rejects.toThrow(
      "SOURCE_FORMAT_MISMATCH",
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
it("F0701-RIGHTS rejects invented author evidence, path traversal, cross-day files, missing source records and fake publication/download authorization", async () => {
  for (const mutate of [
    (m: typeof loaded.manifest) => {
      m.files[0].path = "../outside.md";
    },
    (m: typeof loaded.manifest) => {
      m.days[0].slots.handout = m.days[1].slots.handout;
    },
    (m: typeof loaded.manifest) => {
      m.sources.pop();
    },
    (m: typeof loaded.manifest) => {
      Object.assign(m.files[0].rights, { publication: "APPROVED" });
    },
    (m: typeof loaded.manifest) => {
      Object.assign(m.files[0].rights, { download: "APPROVED" });
    },
  ]) {
    const m = structuredClone(loaded.manifest);
    mutate(m);
    expect(sourceBundleSchema.safeParse(m).success).toBe(false);
  }
  const temp = await mkdtemp(path.join(tmpdir(), "source-rights-"));
  try {
    await cp(location, temp, { recursive: true });
    const m = structuredClone(loaded.manifest);
    m.files.find((f) => f.rights.evidence.length)!.rights.evidence[0].quote =
      "NONEXISTENT_SIGNED_PUBLICATION_LICENSE";
    await writeFile(path.join(temp, "manifest.json"), JSON.stringify(m));
    await expect(readSourceBundle(temp)).rejects.toThrow(
      "SOURCE_RIGHTS_EVIDENCE_CHANGED",
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
it("F0701-IMPORT actual creator imports three real source lessons and atomic 67-file source registry, with no current course, asset, permission, approval or release", async () => {
  const r = await importCurrent();
  expect(r.files).toBe(67);
  expect(r.scope).toBe("SOURCE_IMPORT_ONLY");
  const d = await draftCourse(f.db, person("manager"), "fde-samples");
  expect(d.course).toEqual(loaded.course);
  expect(d.draftDigest).toBe(r.draftDigest);
  const row = (
    await f.pg.query<{ manifest: unknown }>(
      "SELECT manifest FROM learn_course_source_imports WHERE subject_id='fde-samples'",
    )
  ).rows[0];
  expect(row.manifest).toEqual(loaded.manifest);
  for (const table of [
    "learn_current_courses",
    "learn_content_items",
    "learn_assets",
    "learn_access_bindings",
    "learn_publish_candidates",
  ])
    expect(
      (
        await f.pg.query(
          "SELECT * FROM " + table + " WHERE subject_id='fde-samples'",
        )
      ).rows,
    ).toHaveLength(0);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE subject_id='fde-samples'",
      )
    ).rows,
  ).toHaveLength(0);
  expect(
    (
      await f.pg.query(
        "SELECT t.id FROM learn_download_targets t JOIN learn_assets a ON a.id=t.asset_id WHERE a.subject_id='fde-samples'",
      )
    ).rows,
  ).toHaveLength(0);
});
it("F0701-CAS source and draft compare-and-swap conflicts roll back the whole import, while an explicit matching source refresh preserves stable identities", async () => {
  const before = await importCurrent();
  const count = (await f.pg.query("SELECT * FROM learn_audit_events")).rows
    .length;
  await expect(
    importSourceBundle(
      f.db,
      person("manager"),
      before.draftDigest,
      "0".repeat(64),
    ),
  ).rejects.toThrow("DATA_CONFLICT");
  expect(
    (await f.pg.query("SELECT * FROM learn_audit_events")).rows,
  ).toHaveLength(count);
  expect(
    (await draftCourse(f.db, person("manager"), "fde-samples")).draftDigest,
  ).toBe(before.draftDigest);
  const refresh = await importSourceBundle(
    f.db,
    person("manager"),
    before.draftDigest,
    before.manifestDigest,
  );
  expect(refresh.draftDigest).toBe(before.draftDigest);
  expect(refresh.manifestDigest).toBe(before.manifestDigest);
  expect(
    (await f.pg.query("SELECT * FROM learn_course_source_imports")).rows,
  ).toHaveLength(1);
});
it("F0701-AUTH rejects learner, inactive or expired importers; Web has only the named guarded function and Worker cannot import or read the private registry", async () => {
  for (const actor of ["u1", "inactive"])
    await expect(
      importSourceBundle(f.db, person(actor), null, null),
    ).rejects.toThrow("ACCESS_DENIED");
  await expect(
    importSourceBundle(
      f.db,
      { ...person("manager"), expiresAt: "2000-01-01T00:00:00Z" },
      null,
      null,
    ),
  ).rejects.toThrow("AUTH_REQUIRED");
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime NOLOGIN;CREATE ROLE learn_worker_runtime NOLOGIN",
  );
  await f.pg.exec(await readFile("db/initialization/permissions.sql", "utf8"));
  const q = (
    await f.pg.query<{ web: boolean; worker: boolean; table: boolean }>(
      "SELECT has_function_privilege('learn_web_runtime','learn_import_course_sources(jsonb,text,text,jsonb,text,text)','EXECUTE') web,has_function_privilege('learn_worker_runtime','learn_import_course_sources(jsonb,text,text,jsonb,text,text)','EXECUTE') worker,has_table_privilege('learn_web_runtime','learn_course_source_imports','SELECT,INSERT,UPDATE,DELETE') table",
    )
  ).rows[0];
  expect(q).toEqual({ web: true, worker: false, table: false });
  await f.pg.exec("SET ROLE learn_web_runtime");
  try {
    await importCurrent();
    await expect(
      f.pg.query("SELECT * FROM learn_course_source_imports"),
    ).rejects.toThrow();
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});
it("F0701-HOLD ordinary editor changes cannot remove the source-only publication hold or downgrade original teacher block IDs", async () => {
  const imported = await importCurrent(),
    course = structuredClone(loaded.course);
  course.editorialState = "review_ready";
  for (const n of course.nodes) n.hidden = false;
  // A new test-only learner outline reaches SQL preparation without downgrading any source identity.
  course.nodes.push({
    ...course.nodes[0],
    id: "fde-samples.hold-probe",
    audience: "learner",
  });
  const edited = await importCourse(
    f.db,
    person("manager"),
    course,
    imported.draftDigest,
  );
  await f.pg.exec(
    "INSERT INTO learn_offerings VALUES('fde-offline','fde-samples','offline_cohort');INSERT INTO learn_subject_grants VALUES('teacher','fde-samples','teacher','read',false,'2099-01-01');INSERT INTO learn_trial_test_accounts VALUES('teacher','2099-01-01',false)",
  );
  const c = await publicationContext(f.db, person("manager"), "fde-samples");
  await expect(
    publicationAction(f.db, person("manager"), "fde-samples", {
      action: "prepare",
      expectedDraftDigest: edited.draftDigest,
      expectedCurrentDigest: c.currentDigest,
      plan: {
        target: "trial",
        releaseScope: "L1-offline-teaching",
        offeringIds: ["fde-offline"],
        trialUsers: [{ userId: "teacher", surface: "teacher" }],
        trialUntil: "2098-01-01T00:00:00Z",
        artifacts: [],
      },
    }),
  ).rejects.toThrow("ACCESS_DENIED");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_publish_candidates WHERE subject_id='fde-samples'",
      )
    ).rows,
  ).toHaveLength(0);
  const downgrade = structuredClone(course);
  Object.assign(downgrade.lessons[0].blocks[0], {
    audience: "learner",
    source: { kind: "learner_authored", ref: "new-source" },
  });
  await expect(
    importCourse(f.db, person("manager"), downgrade, edited.draftDigest),
  ).rejects.toThrow("DATA_CONFLICT");
});
it("F0701-PERSIST source registry and actual original manuscript draft survive closing and reopening a local SQL store without becoming current content", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "source-store-"));
  let store = await fixture(dir);
  try {
    await reset(store.pg);
    await store.pg.exec(
      "INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false)",
    );
    await importSourceBundle(store.db, person("manager"), null, null);
    await store.pg.close();
    store = await fixture(dir, false);
    expect(
      (await draftCourse(store.db, person("manager"), "fde-samples")).course,
    ).toEqual(loaded.course);
    expect(
      (
        await store.pg.query<{ manifest_digest: string }>(
          "SELECT manifest_digest FROM learn_course_source_imports",
        )
      ).rows[0].manifest_digest,
    ).toBe(loaded.manifestDigest);
    expect(
      (await store.pg.query("SELECT * FROM learn_current_courses")).rows,
    ).toHaveLength(0);
  } finally {
    await store.pg.close();
    await rm(dir, { recursive: true, force: true });
  }
});
