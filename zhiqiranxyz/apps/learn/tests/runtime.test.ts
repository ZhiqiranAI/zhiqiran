import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { fixture, reset } from "./platform-fixture";
import { createRuntime } from "../src/server/runtime.server";
import { readConfig, createFixtureAuthority } from "../src/server/auth.server";
import {
  DataError,
  createDatabase,
} from "../src/server/platform/database.server";
import { runtimeDatabase } from "../src/server/workspace.server";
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
function setup() {
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({}),
    authority,
    fetch,
    async () => f.db,
  );
  const token = authority.login("u1");
  return {
    runtime,
    request: new Request("http://127.0.0.1:3020/api/workspace", {
      headers: { cookie: "zr_xyz_session=" + token },
    }),
  };
}
it("uses the same authenticated SQL summary for loader and API, isolating other owners", async () => {
  const { runtime, request } = setup();
  expect((await runtime.workspace(request)).summary).toEqual({
    selfPaced: 1,
    cohort: 1,
    personalGoals: 1,
  });
  const response = await runtime.api(request);
  expect(response.status).toBe(200);
  expect((await response.json()).data.summary).toEqual({
    selfPaced: 1,
    cohort: 1,
    personalGoals: 1,
  });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='e1';UPDATE learn_goals SET deleted=true WHERE id='g1';UPDATE learn_memberships SET active=false WHERE class_id='class1'",
  );
  expect((await runtime.workspace(request)).summary).toEqual({
    selfPaced: 0,
    cohort: 0,
    personalGoals: 0,
  });
});
it("denies stopped accounts rather than returning an invented empty or teacher workspace", async () => {
  const { runtime, request } = setup();
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  const response = await runtime.api(request);
  expect(response.status).toBe(403);
  expect((await response.json()).error.code).toBe("ACCESS_DENIED");
});
it("keeps persistence outage distinct from authentication and never falls back to memory", async () => {
  const authority = createFixtureAuthority();
  const runtime = createRuntime(readConfig({}), authority, fetch, async () =>
    createDatabase({
      transaction: async () => {
        throw new DataError("DATABASE_UNAVAILABLE");
      },
    }),
  );
  const token = authority.login("u1");
  const response = await runtime.api(
    new Request("http://127.0.0.1:3020/api/workspace", {
      headers: { cookie: "zr_xyz_session=" + token },
    }),
  );
  expect(response.status).toBe(503);
  expect((await response.json()).error.code).toBe("DATABASE_UNAVAILABLE");
});
it("does not silently substitute an in-memory fixture if its controlled driver is absent", async () => {
  await expect(runtimeDatabase("fixture")).rejects.toMatchObject({
    code: "FIXTURE_STORE_NOT_CONFIGURED",
  });
});
