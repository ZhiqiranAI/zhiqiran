import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createReviews } from "../src/server/reviews.server";

let f: Awaited<ReturnType<typeof fixture>>,
  api: Awaited<ReturnType<typeof seedReviews>>,
  dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "learn-first-retest-"));
  f = await fixture(path.join(dir, "db"));
}, 20000);
afterAll(async () => {
  await f.pg.close();
  await rm(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  api = await seedReviews(f, dir);
});

async function payload(id: string) {
  const status = await api.reviews.status(person(), id);
  expect(status.firstRetest?.state).toBe("ready");
  return {
    confirm: "CONFIRM_FIRST_RETEST",
    reviewId: status.headId,
    reviewRevision: status.revision,
  };
}
async function count() {
  return (await f.pg.query<{ n: number }>(
    "SELECT count(*)::integer n FROM public.learn_first_retests",
  )).rows[0].n;
}

it("L20601-OWNER explicit confirmation through the feedback API survives retries and database reopen", async () => {
  const id = await api.start("study.rule");
  expect((await api.attempts.read(person(), id)).review?.firstRetest).toEqual({ state: "unavailable" });
  await api.submit(id);
  const p = await payload(id);
  expect((await api.attempts.read(person(), id)).review?.firstRetest?.state).toBe("ready");
  expect(await count()).toBe(0);
  const origin = "http://127.0.0.1:3020";
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    authority, fetch, async () => f.db, undefined, async () => api.objects,
  );
  const url = origin + "/api/personal/attempts/" + id + "/feedback";
  const cookie = "zr_xyz_session=" + authority.login("u1");
  const get = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(get.headers.get("cache-control")).toContain("no-store");
  const { csrfToken } = (await get.json()).data;
  const post = (body: object, token = csrfToken, session = cookie) =>
    runtime.api(new Request(url, {
      method: "POST",
      headers: { cookie: session, origin, "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify(body),
    }));
  expect((await post(p, "bad")).status).toBe(403);
  expect((await post(p, csrfToken, "")).status).toBe(401);
  expect((await post({ ...p, goalId: "another-goal" })).status).toBe(400);
  expect(await count()).toBe(0);
  await expect(api.reviews.confirmFirstRetest(person("u2"), id, p)).rejects.toThrow("ACCESS_DENIED");
  const responses = await Promise.all([post(p), post(p)]);
  expect(responses.map((r) => r.status)).toEqual([200, 200]);
  const [first, retry] = await Promise.all(responses.map(async (r) => (await r.json()).data));
  expect(first.state).toBe("confirmed");
  expect(first).toEqual(retry);
  expect(await count()).toBe(1);
  await f.pg.close();
  f = await fixture(path.join(dir, "db"), false);
  const reopened = createReviews(async () => f.db, async () => api.objects);
  expect((await reopened.status(person(), id)).firstRetest).toEqual(first);
});

it("L20601-FINAL mentor preliminary feedback and blank visible feedback cannot authorize confirmation", async () => {
  const id = await api.start();
  await api.submit(id);
  expect((await api.reviews.status(person(), id)).firstRetest?.state).toBe("unavailable");
  const ruleId = await api.start("study.rule");
  await api.submit(ruleId);
  const rule = await payload(ruleId);
  // Simulate a preliminary record that appears as a current result on a mentor task.
  await f.pg.query(
    "INSERT INTO learn_reviews(id,attempt_id,method,result,public_feedback,reason,evidence_refs,created_at) VALUES(gen_random_uuid()::text,$1,'rule','passed','AI初评','preliminary','[]',now())",
    [id],
  );
  await f.pg.query("UPDATE learn_review_states SET head_id=(SELECT id FROM learn_reviews WHERE attempt_id=$1),current_result='passed',revision=1 WHERE attempt_id=$1", [id]);
  const preliminary = await api.reviews.status(person(), id);
  expect(preliminary.firstRetest?.state).toBe("unavailable");
  await expect(api.reviews.confirmFirstRetest(person(), id, {
    ...rule, reviewId: preliminary.headId, reviewRevision: preliminary.revision,
  })).rejects.toThrow("DATA_CONFLICT");
  await f.pg.query("UPDATE learn_reviews SET public_feedback=' ' WHERE id=$1", [rule.reviewId]);
  expect((await api.reviews.status(person(), ruleId)).firstRetest?.state).toBe("unavailable");
  await expect(api.reviews.confirmFirstRetest(person(), ruleId, rule)).rejects.toThrow("DATA_CONFLICT");
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  expect((await api.reviews.status(person(), id)).firstRetest?.state).toBe("ready");
  expect(await count()).toBe(0);
});

it("L20601-STALE correction fences stale offers and keeps one plan across later revisions", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const old = await payload(id);
  const correct = async (result: string) =>
    api.reviews.decide(person("teacher"), id, await api.decision(id, "teacher", { result }));
  await correct("rejected");
  await expect(api.reviews.confirmFirstRetest(person(), id, old)).rejects.toThrow("DATA_CONFLICT");
  const current = await payload(id);
  expect((await api.reviews.confirmFirstRetest(person(), id, current)).state).toBe("confirmed");
  await correct("mentor_confirmed");
  const s = await api.reviews.status(person(), id);
  expect(s.firstRetest?.state).toBe("needs_review");
  await expect(api.reviews.confirmFirstRetest(person(), id, {
    ...current, reviewId: s.headId, reviewRevision: s.revision,
  })).rejects.toThrow("DATA_CONFLICT");
  expect(await count()).toBe(1);
  await f.pg.query("UPDATE learn_enrollments SET active=false WHERE id='study-u1'");
  await expect(api.reviews.confirmFirstRetest(person(), id, current)).rejects.toThrow("DATA_CONFLICT");
});
