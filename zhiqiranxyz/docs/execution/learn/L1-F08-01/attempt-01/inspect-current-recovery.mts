import assert from "node:assert/strict";
import { readFile, mkdir, writeFile, rm, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PGlite } from "../../../../../apps/learn/node_modules/@electric-sql/pglite/dist/index.js";
import {
  fixture,
  person,
} from "../../../../../apps/learn/tests/platform-fixture.ts";
import {
  setupPublishing,
  prepare,
  approve,
  publish,
  confirmInitial,
  context,
} from "../../../../../apps/learn/tests/publishing-fixture.ts";
import {
  currentCourse,
  draftCourse,
  importCourse,
} from "../../../../../apps/learn/src/server/courses.server.ts";
import { operationsCommand } from "../../../../../apps/learn/src/server/operations.server.ts";
import { createDatabase } from "../../../../../apps/learn/src/server/platform/database.server.ts";
import {
  createRecoveryService,
  securityCheckpoint,
} from "../../../../../apps/learn/src/server/recovery.server.ts";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw Error("FIXTURE_ONLY");
const here = path.dirname(fileURLToPath(import.meta.url)),
  app = path.resolve(here, "../../../../../apps/learn");
process.chdir(app);
const out = path.join(here, "current-course"),
  work = path.resolve(".artifacts/f0801-current-inspection"),
  sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
await mkdir(out, { recursive: true });
await rm(work, { recursive: true, force: true });
await mkdir(work, { recursive: true });
const f = await fixture();
const targets: PGlite[] = [];
let target: PGlite;
let authority: Awaited<ReturnType<typeof securityCheckpoint>>;
const objectFile = (key: string) => path.join(work, sha(key) + ".bin");
try {
  const setup = await setupPublishing(f);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await f.pg.exec(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('publish-session','publish-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',false)",
  );
  await confirmInitial(f);
  const learner = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  assert.ok(learner.lessons[0].blocks.length > 0);
  await writeFile(
    path.join(out, "published-learner.json"),
    JSON.stringify(learner, null, 2) + "\n",
  );
  for (const [key, body] of [
    ["learn/dev/objects/private.txt", Buffer.from("hello")],
    ["learn/dev/objects/course.txt", Buffer.from("world")],
    [
      "learn/local/publish-input",
      await readFile("content/fixtures/publishing/input.txt"),
    ],
  ] as const) {
    await writeFile(objectFile(key), body);
    await f.pg.query(
      "UPDATE learn_storage_objects SET sha256=$1,size=$2 WHERE object_key=$3",
      [sha(body), body.length, key],
    );
    await f.pg.query(
      "UPDATE learn_assets SET current_sha256=$1 WHERE object_key=$2",
      [sha(body), key],
    );
  }
  authority = await securityCheckpoint(f.db);
  assert.equal(Object.keys(authority.checkpoint.current).length, 1);
  const originalCurrent = authority.checkpoint.current["sample-inquiry"];
  assert.match(originalCurrent, /^[a-f0-9]{64}$/);
  const recovery = createRecoveryService({
    database: async () => f.db,
    backupDirectory: path.join(work, "backups"),
    sourceDigest: sha(await readFile("src/server/recovery.server.ts")),
    authority: async () => authority,
    port: {
      async capture() {
        return {
          database: Buffer.from(await (await f.pg.dumpDataDir()).arrayBuffer()),
          objects: await Promise.all(
            (
              await f.pg.query<{ object_key: string }>(
                "SELECT object_key FROM learn_storage_objects WHERE state='ready'",
              )
            ).rows.map(async (r) => ({
              key: r.object_key,
              bytes: await readFile(objectFile(r.object_key)),
            })),
          ),
        };
      },
      async install(database, objects, fence) {
        target = new PGlite({
          loadDataDir: new Blob([new Uint8Array(database)]),
        });
        await target.waitReady;
        targets.push(target);
        const db = createDatabase({
          transaction: (work) => target.transaction(work),
        });
        await fence(db);
        for (const o of objects) await writeFile(objectFile(o.key), o.bytes);
        return db;
      },
      readObject: (key) => readFile(objectFile(key)),
      async removeObject(key) {
        const { unlink } = await import("node:fs/promises");
        await unlink(objectFile(key));
      },
    },
  });
  const backup = await recovery.backup();
  await operationsCommand(f.db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await f.pg.exec(
    "UPDATE learn_memberships SET active=false WHERE class_id='publish-class' AND user_id='u1'",
  );
  authority = await securityCheckpoint(f.db);
  await writeFile(
    path.join(out, "source-authority.json"),
    JSON.stringify(authority, null, 2) + "\n",
  );
  const result = await recovery.restore(backup.id, authority.head);
  assert.equal(result.state, "RECOVERED_WITH_ACCESS_SUSPENDED");
  const db = createDatabase({
      transaction: (work) => target.transaction(work),
    }),
    restored = await securityCheckpoint(db);
  assert.equal(restored.checkpoint.current["sample-inquiry"], originalCurrent);
  assert.equal(
    (
      await target.query<{ deleted: boolean }>(
        "SELECT deleted FROM learn_goals WHERE id='g1'",
      )
    ).rows[0].deleted,
    true,
  );
  assert.equal(
    (await target.query("SELECT id FROM learn_enrollments WHERE active")).rows
      .length,
    0,
  );
  assert.equal(
    (await target.query("SELECT id FROM learn_download_targets WHERE active"))
      .rows.length,
    0,
  );
  await assert.rejects(
    currentCourse(db, person(), "learner", "sample-inquiry", context),
  );
  const native = Buffer.from(await (await target.dumpDataDir()).arrayBuffer());
  await writeFile(path.join(out, "restored-native.bin"), native);
  await mkdir(path.join(out, "backup"), { recursive: true });
  for (const file of [
    "manifest.json",
    "attempt.json",
    "database.bin",
    ...backup.objects.map((o) => o.file),
  ])
    await copyFile(
      path.join(work, "backups", backup.id, file),
      path.join(out, "backup", file),
    );
  // Explicitly confirm fresh membership in the source fixture before publishing the later candidate.
  await f.pg.exec(
    "UPDATE learn_memberships SET active=true WHERE class_id='publish-class' AND user_id='u1'",
  );
  const draft = await draftCourse(f.db, person("manager"), "sample-inquiry"),
    course = structuredClone(draft.course);
  course.lessons[0].blocks[0].markdown +=
    "\nIndependent current revision fixture";
  await importCourse(f.db, person("manager"), course, draft.draftDigest);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  authority = await securityCheckpoint(f.db);
  assert.notEqual(
    authority.checkpoint.current["sample-inquiry"],
    originalCurrent,
  );
  await writeFile(
    path.join(out, "new-current-authority.json"),
    JSON.stringify(authority, null, 2) + "\n",
  );
  await assert.rejects(
    recovery.restore(backup.id, authority.head),
    (e) => e instanceof Error && e.message === "RECOVERY_CURRENT_MISMATCH",
  );
  assert.equal(
    (
      await target.query<{ quarantined: boolean }>(
        "SELECT quarantined FROM learn_recovery_boundary",
      )
    ).rows[0].quarantined,
    true,
  );
  const receipt = {
    result: "PASS_LOCAL_PUBLISHED_CURRENT_RESTORE",
    publishedCourses: 1,
    objects: backup.objects.length,
    originalCurrentDigest: originalCurrent,
    newCurrentDigest: authority.checkpoint.current["sample-inquiry"],
    backupId: backup.id,
    databaseSha256: backup.databaseSha256,
    restoredNativeSha256: sha(native),
    sourceDigest: backup.sourceDigest,
    checks: [
      "actual reviewed/published learner DTO before backup",
      "actual native database and three object bytes captured",
      "unchanged published current restored with identical content hash",
      "post-backup deletion replayed and old membership/download approval suspended",
      "normal learner route refuses until fresh authorization",
      "later actual reviewed/published revision has distinct hash",
      "restoring old backup under later current leaves installed target quarantined",
    ],
    realCloudCalls: 0,
    realTeacherAcceptance: "NOT_RUN",
    performance: "NOT_RUN",
    gate: "NOT_RUN",
  };
  await writeFile(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  console.log(JSON.stringify(receipt));
} finally {
  for (const p of targets) await p.close();
  await f.pg.close();
}
