import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixture, person, reset, self } from "./platform-fixture";
import { seedStudy, studyContext } from "./study-fixture";

let app: Awaited<ReturnType<typeof fixture>>;
let migration: string;
let permissions: string;
let previousPermissions: string;

beforeEach(async () => {
  app = await fixture();
  const sql = new URL("../db/initialization/", import.meta.url);
  migration = await readFile(new URL("048-retire-offline-teaching.sql", sql), "utf8");
  permissions = await readFile(new URL("permissions.sql", sql), "utf8");
  const previous = process.env.LEARN_GF_PREVIOUS_PERMISSIONS;
  if (!previous) throw new Error("Missing candidate parent permissions");
  previousPermissions = await readFile(previous, "utf8");
  await app.pg.exec(`
    CREATE ROLE learn_web_runtime NOLOGIN NOSUPERUSER;
    CREATE ROLE learn_worker_runtime NOLOGIN NOSUPERUSER;
    CREATE ROLE learn_document_runtime NOLOGIN NOSUPERUSER;
  `);
}, 30000);
afterEach(async () => { await app?.pg.close(); });

async function capabilities() {
  return (await app.pg.query(`SELECT
    has_function_privilege('learn_web_runtime','learn_people_index()','EXECUTE') AS people,
    has_function_privilege('learn_web_runtime','learn_classroom_command(text,jsonb,text)','EXECUTE') AS classroom,
    has_function_privilege('learn_worker_runtime','learn_complete_package(text,text,bigint,text,text,bigint)','EXECUTE') AS package_complete,
    has_function_privilege('learn_document_runtime','learn_prepare_document(jsonb,text)','EXECUTE') AS document_prepare,
    has_function_privilege('learn_document_runtime','learn_document_input(text)','EXECUTE') AS document_input,
    has_function_privilege('learn_document_runtime','learn_finish_document(text,text,bigint,text)','EXECUTE') AS document_finish,
    has_function_privilege('learn_document_runtime','learn_fail_document(text)','EXECUTE') AS document_fail`)).rows[0];
}

it("records effective runtime role ACLs before cutover and across the rollback grant sequence", async () => {
  await reset(app.pg);
  await app.pg.exec(previousPermissions);
  const before = await capabilities();
  await app.pg.exec(migration);
  const migrated = await capabilities();
  await app.pg.exec(permissions);
  const current = await capabilities();
  await app.pg.exec(previousPermissions);
  const reappliedLegacy = await capabilities();
  await app.pg.exec(migration);
  const fencedAgain = await capabilities();

  const oldCapabilities = { people: true, classroom: true, package_complete: true,
    document_prepare: true, document_input: true, document_finish: true, document_fail: true };
  const currentCapabilities = { ...oldCapabilities, people: false, classroom: false, package_complete: false };
  const observed = { before, migrated, current, reappliedLegacy, fencedAgain };
  console.log("GF_ROLLBACK_ROLE_ACLS", JSON.stringify(observed));
  expect(observed).toEqual({
    before: oldCapabilities, migrated: currentCapabilities, current: currentCapabilities,
    reappliedLegacy: oldCapabilities, fencedAgain: currentCapabilities,
  });
});

it("records actual course and original access across 048 with first-batch controls active", async () => {
  await reset(app.pg);
  await seedStudy(app);
  await app.pg.exec(permissions);
  await app.pg.exec(`
    UPDATE learn_runtime_boundary SET allow_local_controlled=false;
    UPDATE learn_subjects SET current_digest=repeat('d',64) WHERE id='study';
    UPDATE learn_download_targets SET active=true WHERE id='target';
    UPDATE learn_download_approvals SET approved=true WHERE target_id='target';
  `);
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const cookie = "zr_xyz_session=" + auth.login("u1");
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, fetch, async () => app.db, undefined, async () => {
      throw new Error("Unexpected object store on denied requests");
    });
  const params = new URLSearchParams({ context: JSON.stringify(studyContext) });
  const route = origin + "/api/learner/courses/study?" + params;
  const request = () => runtime.api(new Request(route, { headers: { cookie } }));
  const readAsWebRole = () => app.db.withIdentity(person(), "learner", async (connection) => {
    await connection.query("SET LOCAL ROLE learn_web_runtime");
    await connection.query("SELECT set_config('learn.runtime_mode','real',true)");
    const reply = await connection.query<{ canRead: boolean }>(`SELECT
      public.learn_current_course_snapshot('study',$1::jsonb)#>>'{course,subject,id}' =
      'study' AS "canRead"`, [JSON.stringify(studyContext)]);
    return reply.rows[0].canRead;
  });
  await expect(readAsWebRole()).rejects.toMatchObject({ code: "ACCESS_DENIED", sqlState: "42501" });
  const previous = await request();
  const previousBody = await previous.json();
  await app.pg.exec(migration);
  const response = await request();
  const body = await response.json();
  const roleCanReadSnapshot = await readAsWebRole();
  const resource = await runtime.api(new Request(origin + "/api/learner/assets/course-file/download?" +
    new URLSearchParams({ bindingId: "file-download", context: JSON.stringify(self) }), { headers: { cookie } }));
  const observed = { previousCourse: previous.status, previousCode: previousBody?.error?.code,
    migratedCourse: response.status, migratedCode: body?.error?.code,
    syntheticCourseReturned: body?.data?.subject?.id === "study",
    previousDatabaseRoleRead: "42501", migratedDatabaseRoleRead: roleCanReadSnapshot, unadmittedOriginal: resource.status };
  console.log("GF_FIRST_BATCH_READ", JSON.stringify(observed));
  expect(observed).toEqual({ previousCourse: 403, previousCode: "ACCESS_DENIED", migratedCourse: 200,
    migratedCode: undefined, syntheticCourseReturned: true, previousDatabaseRoleRead: "42501",
    migratedDatabaseRoleRead: true, unadmittedOriginal: 403 });
});
