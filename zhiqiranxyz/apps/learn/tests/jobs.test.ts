import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture, reset, person, personal } from "./platform-fixture";
import { createPersistentJobs } from "../src/server/jobs.server";
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
});
const input = {
  kind: "goal",
  resourceId: "g1",
  action: "export",
  context: personal,
} as const;
const enqueue = (key = "export-1") =>
  createPersistentJobs(f.db).enqueue(person(), "learner", "export", key, input);
async function output() {
  await f.pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-file','goal','g1','1')",
  );
}

it("idempotently enqueues authorized inputs and conflicts instead of changing an existing request", async () => {
  const jobs = createPersistentJobs(f.db);
  const first = await enqueue();
  expect(await enqueue()).toEqual(first);
  await f.pg.exec(
    "UPDATE learn_goals SET objective='new',revision=2 WHERE id='g1'",
  );
  await expect(enqueue()).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    jobs.enqueue(person(), "learner", "export", "other", {
      ...input,
      resourceId: "g2",
      context: { kind: "personal", goalId: "g2" },
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("fences stale leases and only completes with a registered ready output and matching source dependency", async () => {
  const jobs = createPersistentJobs(f.db);
  const { id } = await enqueue();
  const first = await jobs.claim("worker-1");
  expect(first?.id).toBe(id);
  expect(await jobs.claim("worker-2")).toBeNull();
  await f.pg.exec(
    "UPDATE learn_jobs SET lease_until=statement_timestamp()-interval '1 second' WHERE state='running'",
  );
  const next = await jobs.claim("worker-2");
  expect(next!.generation).toBe(first!.generation + 1);
  await expect(jobs.complete(first!, "personal-file")).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await expect(jobs.complete(next!, "unknown-artifact")).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await output();
  expect(await jobs.complete(next!, "personal-file")).toEqual({
    state: "succeeded",
  });
  await expect(jobs.complete(next!, "personal-file")).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  expect(
    (await f.pg.query("SELECT * FROM learn_audit_events")).rows,
  ).toHaveLength(1);
});
it("rechecks source and account/delegation before both claim and completion", async () => {
  const jobs = createPersistentJobs(f.db);
  const { id } = await enqueue();
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  expect(await jobs.claim("worker")).toBeNull();
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_jobs WHERE id=$1",
        [id],
      )
    ).rows[0].state,
  ).toBe("canceled");
  await f.pg.exec("UPDATE learn_accounts SET active=true WHERE user_id='u1'");
  await enqueue("second");
  const lease = await jobs.claim("worker");
  await f.pg.exec("UPDATE learn_goals SET revision=revision+1 WHERE id='g1'");
  expect(await jobs.complete(lease!, "personal-file")).toEqual({
    state: "canceled",
  });
  await enqueue("third");
  await f.pg.exec(
    "UPDATE learn_jobs SET delegate_expires_at=statement_timestamp()-interval '1 second' WHERE state='queued'",
  );
  expect(await jobs.claim("worker")).toBeNull();
});
it("cancellation prevents late completion and another owner cannot cancel", async () => {
  const jobs = createPersistentJobs(f.db);
  const { id } = await enqueue();
  const lease = await jobs.claim("worker");
  await expect(jobs.cancel(person("u2"), id)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await jobs.cancel(person(), id);
  await expect(jobs.complete(lease!, "personal-file")).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
});
it("limits retries and authorizes only the current leased source, never arbitrary worker input", async () => {
  const jobs = createPersistentJobs(f.db);
  await enqueue();
  const first = await jobs.claim("worker");
  expect(await jobs.readInput(first!)).toMatchObject({
    kind: "goal",
    id: "g1",
    body: "private goal",
  });
  await expect(
    jobs.readInput({ ...first!, worker: "wrong" }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec("UPDATE learn_goals SET revision=2 WHERE id='g1'");
  await expect(jobs.readInput(first!)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.exec("UPDATE learn_goals SET revision=1 WHERE id='g1'");
  for (let attempt = 2; attempt <= 3; attempt++) {
    await f.pg.exec(
      "UPDATE learn_jobs SET lease_until=statement_timestamp()-interval '1 second'",
    );
    expect((await jobs.claim("worker"))?.generation).toBe(attempt);
  }
  await f.pg.exec(
    "UPDATE learn_jobs SET lease_until=statement_timestamp()-interval '1 second'",
  );
  expect(await jobs.claim("worker")).toBeNull();
  expect(
    (await f.pg.query("SELECT state,attempts FROM learn_jobs")).rows[0],
  ).toMatchObject({ state: "failed", attempts: 3 });
});
it("rejects an attempt to persist browser cookies/extra payloads and invalid delegation/worker bounds", async () => {
  const jobs = createPersistentJobs(f.db);
  await expect(
    jobs.enqueue(person(), "learner", "export", "secret", {
      ...input,
      cookie: "never-store",
    } as typeof input),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    jobs.enqueue(person(), "learner", "export", "long", input, 10000),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(jobs.claim("invalid worker")).rejects.toMatchObject({
    code: "INVALID_WORKER",
  });
  await expect(jobs.claim("worker", null as never)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  expect((await f.pg.query("SELECT * FROM learn_jobs")).rows).toHaveLength(0);
});
it("rechecks course preview grants and registers a ready derivative with the exact source digest", async () => {
  const jobs = createPersistentJobs(f.db);
  const preview = {
    kind: "content",
    resourceId: "handout",
    action: "preview",
  } as const;
  await jobs.enqueue(person("manager"), "management", "preview", "p1", preview);
  const first = await jobs.claim("preview-worker");
  expect(await jobs.readInput(first!)).toMatchObject({
    id: "handout",
    digest: "t1",
  });
  await f.pg.exec(
    "UPDATE learn_subject_grants SET revoked=true WHERE user_id='manager'",
  );
  await expect(jobs.readInput(first!)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(await jobs.complete(first!, "course-file")).toEqual({
    state: "canceled",
  });
  await f.pg.exec(
    "UPDATE learn_subject_grants SET revoked=false WHERE user_id='manager';UPDATE learn_assets SET preview_ready=true,mime='image/png' WHERE id='course-file';INSERT INTO learn_artifact_dependencies VALUES('course-file','content','handout','t1')",
  );
  await jobs.enqueue(person("manager"), "management", "preview", "p2", preview);
  const next = await jobs.claim("preview-worker");
  expect(await jobs.complete(next!, "course-file")).toEqual({
    state: "succeeded",
  });
});
it("survives reopening the embedded PostgreSQL data directory, retaining source and lease generation", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "learn-job-"));
  let durable: Awaited<ReturnType<typeof fixture>> | undefined;
  try {
    durable = await fixture(folder);
    await reset(durable.pg);
    const jobs = createPersistentJobs(durable.db);
    const queued = await jobs.enqueue(
      person(),
      "learner",
      "export",
      "persistent",
      input,
    );
    await durable.pg.close();
    durable = await fixture(folder, false);
    const after = createPersistentJobs(durable.db);
    expect((await after.claim("restarted-worker"))?.id).toBe(queued.id);
    expect(
      (
        await durable.pg.query<{ attempts: number; generation: number }>(
          "SELECT attempts,generation FROM learn_jobs",
        )
      ).rows[0],
    ).toMatchObject({ attempts: 1, generation: 1 });
  } finally {
    await durable?.pg.close();
    await rm(folder, { recursive: true, force: true });
  }
}, 20000);
it("default privileges deny direct table reads and anonymous execution; explicit roles receive only approved functions", async () => {
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime;CREATE ROLE learn_worker_runtime;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  try {
    await f.pg.exec("SET ROLE learn_web_runtime");
    await expect(
      f.pg.query("SELECT * FROM public.learn_content_items"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      f.pg.query("SELECT public.learn_claim_job('browser',60)"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      f.pg.query("SELECT public.learn_resolve_access('goal','g1','read','{}')"),
    ).rejects.toMatchObject({ code: "42501" });
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});
