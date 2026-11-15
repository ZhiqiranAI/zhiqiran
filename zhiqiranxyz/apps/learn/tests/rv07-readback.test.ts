import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { fixture, person, reset } from "./platform-fixture";
import { createFileReviewService } from "../src/server/file-review.server";
import {
  createDatabase,
  type Row,
  type SqlConnection,
} from "../src/server/platform/database.server";

let f: Awaited<ReturnType<typeof fixture>>;
const actor = person("manager");
beforeAll(async () => {
  f = await fixture();
});
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(`
    INSERT INTO learn_publish_grants VALUES ('manager','s1','artifact_review','2099-01-01',false);
    INSERT INTO learn_storage_objects VALUES ('learn/local/rv07.pdf','course','s1',repeat('a',64),1,'ready');
    INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification)
      VALUES ('rv07-pdf','s1','learn/local/rv07.pdf',repeat('a',64),'application/pdf','learner');
    INSERT INTO learn_access_bindings(id,subject_id,site_state,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)
      VALUES ('rv07-use','s1','published','rv07-pdf','node','lesson','learner_delivery','offline','offline_cohort','learner','download','inherit_lesson','cond','release');
  `);
});

async function readback() {
  return (
    await f.pg.query(`
    SELECT (SELECT count(*)::int FROM learn_file_review_requests) AS requests,
      (SELECT count(*)::int FROM learn_file_review_commands) AS commands,
      (SELECT count(*)::int FROM learn_audit_events WHERE action='file.review.prepare') AS audits,
      (SELECT count(*)::int FROM learn_file_conversion_leases) AS leases
  `)
  ).rows[0];
}

async function prepareCommand() {
  const plain = createFileReviewService(async () => f.db, "real");
  const binding = (await plain.index(actor, "s1")).bindings.find(
    (row) => row.id === "rv07-use",
  )!;
  expect(binding.canReview).toBe(true);
  return {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: binding.id,
    expectedFingerprint: binding.fingerprint,
    deliveryMethod: "original_file",
  };
}

it.each([
  { kind: "connection", driverCode: "ECONNRESET" },
  { kind: "transaction", sqlState: "40001" },
  { kind: "sql", sqlState: "22012" },
] as const)(
  "RV07 rolls back prepare on a $kind fault during the list read",
  async (diagnostic) => {
    const request = await prepareCommand();
    const archive = {
      stage: vi.fn(async () => "test-checkpoint"),
      committed: vi.fn(async () => {}),
    };
    let inject = true;
    let transactions = 0;
    const database = createDatabase({
      securityArchive: archive,
      transaction(work) {
        ++transactions;
        return f.pg.transaction((tx) => {
          const connection = tx as SqlConnection;
          let preparedInThisTransaction = false;
          return work({
            async query<T extends Row = Row>(sql: string, params?: unknown[]) {
              if (sql.includes("learn_file_review_index")) {
                expect(preparedInThisTransaction).toBe(true);
                if (inject) {
                  if (diagnostic.kind === "connection") {
                    throw Object.assign(
                      new Error("synthetic private endpoint"),
                      {
                        code: "ECONNRESET",
                        address: "synthetic private address",
                      },
                    );
                  }
                  await tx.exec(
                    diagnostic.kind === "transaction"
                      ? "DO $$ BEGIN RAISE EXCEPTION 'synthetic private detail' USING ERRCODE='40001'; END $$"
                      : "SELECT 1/0",
                  );
                }
              }
              const result = await connection.query<T>(sql, params);
              if (sql.includes("learn_prepare_file_review"))
                preparedInThisTransaction = true;
              return result;
            },
          });
        });
      },
    });
    const observe = vi.fn();
    const service = createFileReviewService(
      async () => database,
      "real",
      undefined,
      observe,
    );
    await expect(service.action(actor, "s1", request)).rejects.toMatchObject({
      code: "DATABASE_UNAVAILABLE",
    });
    expect(transactions).toBe(1);
    expect(await readback()).toEqual({
      requests: 0,
      commands: 0,
      audits: 0,
      leases: 0,
    });
    expect(archive.stage).not.toHaveBeenCalled();
    expect(archive.committed).not.toHaveBeenCalled();
    expect(observe).toHaveBeenCalledExactlyOnceWith({
      operation: "prepare_index",
      phase: "operation",
      ...diagnostic,
    });

    inject = false;
    const created = await service.action(actor, "s1", request);
    expect(created).toMatchObject({ state: "prepared", pageCount: 0 });
    expect(transactions).toBe(2);
    expect(archive.stage).toHaveBeenCalledOnce();
    expect(archive.committed).toHaveBeenCalledExactlyOnceWith(
      "test-checkpoint",
    );
    expect(await service.action(actor, "s1", request)).toEqual(created);
    expect(transactions).toBe(3);
    expect(await readback()).toEqual({
      requests: 1,
      commands: 1,
      audits: 1,
      leases: 0,
    });
    expect(observe).toHaveBeenCalledOnce();
  },
);

it("RV07 keeps the committed request when the commit response is lost and a replay is idempotent", async () => {
  const request = await prepareCommand();
  const observe = vi.fn();
  let attempts = 0;
  const database = createDatabase({
    async transaction(work) {
      const result = await f.pg.transaction((tx) => work(tx as SqlConnection));
      if (++attempts === 1) {
        throw Object.assign(new Error("synthetic lost commit response"), {
          code: "CONNECTION_CLOSED",
        });
      }
      return result;
    },
  });
  const service = createFileReviewService(
    async () => database,
    "real",
    undefined,
    observe,
  );
  await expect(service.action(actor, "s1", request)).rejects.toMatchObject({
    code: "DATABASE_UNAVAILABLE",
  });
  expect(attempts).toBe(1);
  expect(await readback()).toEqual({
    requests: 1,
    commands: 1,
    audits: 1,
    leases: 0,
  });
  expect(observe).toHaveBeenCalledExactlyOnceWith({
    operation: "prepare_index",
    phase: "commit",
    kind: "connection",
    driverCode: "CONNECTION_CLOSED",
  });
  const persisted = (
    await f.pg.query<{ id: string }>(
      "SELECT id FROM learn_file_review_requests",
    )
  ).rows[0].id;
  expect(await service.action(actor, "s1", request)).toMatchObject({
    reviewId: persisted,
    state: "prepared",
  });
  expect(attempts).toBe(2);
  expect(await readback()).toEqual({
    requests: 1,
    commands: 1,
    audits: 1,
    leases: 0,
  });
});
