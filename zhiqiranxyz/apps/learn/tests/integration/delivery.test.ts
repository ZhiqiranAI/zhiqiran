import { afterAll, expect, it } from "vitest";
import { productionTransaction } from "../../src/server/platform/production-database.server";
import { createPostgresDriver } from "../../../tool/src/server/configured-persistence.server";
import { inputs } from "./inputs";

type Probe = { role: string; tls: boolean; limited: boolean };
const roleSql = `
  current_user AS role,
  COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()),false) AS tls,
  (SELECT NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls)
     FROM pg_roles WHERE rolname=current_user) AND NOT has_schema_privilege('public','CREATE') AS limited
`;
let closeLearn: (() => Promise<unknown>) | undefined;
afterAll(async () => { await closeLearn?.(); });

it("L2I0102-EXACT-FLEET verifies the same digest deployment and the reviewed migration and post-deploy probe evidence", async () => {
  expect((await inputs()).delivery).toMatchObject({ result: "ELIGIBLE_LOCAL_POLICY_ONLY", externalActions: false });
});
it("L2I0102-LEARN-PG checks native TLS and runtime ACLs and keeps 048/049 retirement in force", async () => {
  const expected = (await inputs()).target.databases.learn;
  const { getPlatformPgPool } = await import("@zhiqiran/platform/database");
  closeLearn = () => getPlatformPgPool().end({ timeout: 3 });
  const snapshot = await productionTransaction(async (c) => {
    await c.query("SET TRANSACTION READ ONLY");
    return (await c.query<Probe & { retired: boolean; online: boolean; tableWrite: boolean }>(`
      SELECT ${roleSql},
        to_regprocedure('public.learn_people_index()') IS NULL
          AND to_regprocedure('public.learn_prepare_document(jsonb,text)') IS NULL
          AND to_regprocedure('public.learn_complete_package(text,text,bigint,text,text,bigint)') IS NULL AS retired,
        has_function_privilege('public.learn_download_resource(text,text,jsonb)','EXECUTE') AS online,
        has_table_privilege('public.learn_storage_objects','UPDATE') AS "tableWrite"
    `)).rows[0];
  }).catch(() => { throw new Error("I01_LEARN_PG_PROBE_FAILED"); });
  expect(snapshot).toEqual({ role: expected.role, tls: true, limited: true, retired: true, online: true, tableWrite: false });
}, 40_000);
it("L2I0102-TOOL-PG checks native TLS and the scoped Tool run read permission", async () => {
  const expected = (await inputs()).target.databases.tool;
  const driver = await createPostgresDriver(process.env).catch(() => { throw new Error("I01_TOOL_PG_SETUP_FAILED"); });
  try {
    const snapshot = await driver.transaction(async (c) => {
      await c.query("SET TRANSACTION READ ONLY");
      return (await c.query<Probe & { readable: boolean }>(`
        SELECT ${roleSql}, has_table_privilege('public.tool_runs','SELECT') AS readable
      `)).rows[0];
    }).catch(() => { throw new Error("I01_TOOL_PG_PROBE_FAILED"); });
    expect(snapshot).toEqual({ role: expected.role, tls: true, limited: true, readable: true });
  } finally {
    await driver.close();
  }
}, 40_000);
