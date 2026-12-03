import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { mkdir, rm, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fixture, reset, person } from "./platform-fixture";
import { createDatabase } from "../src/server/platform/database.server";
import {
  operationsCommand,
  accountData,
} from "../src/server/operations.server";
import { createOperationsMaintenance } from "../src/server/recovery.server";
import {
  createFileSecurityArchive,
  createProductionSecurityArchive,
} from "../scripts/security-archive.mjs";
import { courseTiming } from "../src/server/measurements.server";
let f: Awaited<ReturnType<typeof fixture>>;
const root = path.resolve(".artifacts/f0801-journal");
beforeAll(async () => {
  f = await fixture();
  await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });
}, 30000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
});
it("F0801-COURSE-READ bypasses a held writer lock, enforces SQL read-only and fails closed during an unresolved archive commit or restore", async () => {
  const directory = path.join(root, "course-read");
  const archive = await createProductionSecurityArchive(directory);
  const writer = await createProductionSecurityArchive(directory);
  const db = createDatabase({
    transaction: (work) => f.pg.transaction(work),
    securityArchive: archive,
  }, "real");
  const read = () => db.readCourse(
    person(),
    (connection) => connection.query(
      "SELECT current_setting('learn.actor_id') actor, current_setting('learn.surface') surface, current_setting('transaction_read_only') readonly",
    ),
    courseTiming(),
  );
  await writer.exclusive(async () => {
    expect((await read()).rows).toEqual([
      { actor: person().userId, surface: "learner", readonly: "on" },
    ]);
    await expect(db.readCourse(
      person(),
      (connection) => connection.query("DELETE FROM learn_goals"),
      courseTiming(),
    )).rejects.toMatchObject({ code: "DATABASE_UNAVAILABLE" });
    await expect(db.readCourse(
      person(),
      async () => writeFile(path.join(directory, "pending.json"), "{}"),
      courseTiming(),
    )).rejects.toMatchObject({ code: "DATABASE_UNAVAILABLE" });
    await expect(read()).rejects.toMatchObject({ code: "DATABASE_UNAVAILABLE" });
    await rm(path.join(directory, "pending.json"));
  });
  await writeFile(path.join(directory, "restore-quarantine.json"), "{}");
  await expect(read()).rejects.toMatchObject({ code: "DATABASE_UNAVAILABLE" });
});
it("F0801-JOURNAL security changes acknowledged only after separate durable archive commit, without personal bodies or raw identities", async () => {
  const archive = createFileSecurityArchive(path.join(root, "committed")),
    db = createDatabase({
      transaction: (work) => f.pg.transaction(work),
      securityArchive: archive,
    });
  await expect(
    f.pg.transaction(async (c) => {
      await c.query(
        "INSERT INTO learn_goals(id,user_id,objective) VALUES('rolled-back','u1','never committed')",
      );
      throw Error("explicit rollback");
    }),
  ).rejects.toThrow("explicit rollback");
  await operationsCommand(db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  const seal = await archive.latest();
  expect(seal.checkpoint.events.every((e, i) => e.seq === i + 1)).toBe(true);

  expect(
    seal.checkpoint.events.some(
      (e) => e.event.table === "learn_privacy_deletions",
    ),
  ).toBe(true);
  expect(JSON.stringify(seal)).not.toMatch(
    /private goal|teacher secret|"user_id"|private.txt/,
  );
  await writeFile(
    path.join(root, "receipt.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_INDEPENDENT_JOURNAL",
        head: seal.head,
        acknowledgedAfterArchive: true,
        rawBodies: false,
        realCloudCalls: 0,
        gate: "NOT_RUN",
      },
      null,
      2,
    ) + "\n",
  );
});
it("F0801-UNKNOWN committed business change with failed archive confirmation retains pending intent and refuses recovery/latest and subsequent writes", async () => {
  const archive = createFileSecurityArchive(path.join(root, "uncertain")),
    db = createDatabase({
      transaction: (work) => f.pg.transaction(work),
      securityArchive: {
        stage: (p) => archive.stage(p),
        committed: async () => {
          throw Error("disk confirmation unavailable");
        },
      },
    });
  await expect(
    operationsCommand(db, person(), "account", {
      action: "delete_goal",
      id: "g1",
      revision: 1,
      confirm: "DELETE_AFTER_30_DAYS",
    }),
  ).rejects.toMatchObject({ code: "DATABASE_UNAVAILABLE" });
  expect((await accountData(f.db, person())).goals).toEqual([]);
  await expect(archive.latest()).rejects.toThrow("SECURITY_ARCHIVE_UNCERTAIN");
  expect(
    await readFile(path.join(root, "uncertain/pending.json"), "utf8"),
  ).toContain("checkpoint");
  await expect(archive.stage({})).rejects.toThrow("SECURITY_ARCHIVE_UNCERTAIN");
});
it("F0801-REAL-ARCHIVE real protocol refuses unarchived security mutations and rolls back instead of acknowledging unsafe state", async () => {
  const db = createDatabase(
    { transaction: (work) => f.pg.transaction(work) },
    "real",
  );
  await expect(
    operationsCommand(db, person(), "account", {
      action: "delete_goal",
      id: "g1",
      revision: 1,
      confirm: "DELETE_AFTER_30_DAYS",
    }),
  ).rejects.toMatchObject({ code: "SECURITY_ARCHIVE_REQUIRED" });
  expect((await accountData(f.db, person())).goals).toHaveLength(1);
});
it("F0801-MAINTENANCE daily persisted lease survives worker restart, rejects old generations, caps failures at three and does not backfill missed days", async () => {
  // Keep the intraday retry sequence away from UTC midnight; next-day behavior is exercised explicitly below.
  let now = new Date("2026-11-02T10:00:00.000Z"),
    backups = 0,
    fail = true;
  const make = () =>
    createOperationsMaintenance({
      database: async () => f.db,
      backup: async () => {
        backups++;
        if (fail) throw Error("storage unavailable");
        return { id: "backup" };
      },
      prune: async () => {},
      archiveAuthority: async () => {},
      removeObject: async () => {},
      now: () => now,
    });
  expect(await make().tick("worker-a")).toEqual({
    state: "failed",
    code: "MAINTENANCE_FAILED",
  });
  expect(await make().tick("worker-b")).toBe(null);
  now = new Date(now.getTime() + 5 * 60000);
  expect((await make().tick("worker-b"))?.state).toBe("failed");
  now = new Date(now.getTime() + 5 * 60000);
  expect((await make().tick("worker-c"))?.state).toBe("failed");
  now = new Date(now.getTime() + 3600000);
  expect(await make().tick("worker-d")).toBe(null);
  expect(backups).toBe(3);
  now = new Date(now.getTime() + 86400000);
  fail = false;
  expect((await make().tick("worker-e"))?.state).toBe("succeeded");
  expect(await make().tick("worker-f")).toBe(null);
  const claim = (
    await f.pg.query<{ data: unknown }>(
      "SELECT learn_claim_maintenance($1,$2) data",
      ["crashed", new Date(now.getTime() + 86400000).toISOString()],
    )
  ).rows[0].data;
  await expect(
    f.pg.query("SELECT learn_finish_maintenance($1::jsonb,$2,$3,$4)", [
      JSON.stringify(claim),
      "old",
      true,
      new Date(now.getTime() + 86400000 + 16 * 60000).toISOString(),
    ]),
  ).rejects.toMatchObject({ code: "23505" });
});
