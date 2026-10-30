import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  fixture,
  reset,
  person,
} from "../../../../../apps/learn/tests/platform-fixture.ts";
import { createDatabase } from "../../../../../apps/learn/src/server/platform/database.server.ts";
import { operationsCommand } from "../../../../../apps/learn/src/server/operations.server.ts";
import { createFileSecurityArchive } from "../../../../../apps/learn/scripts/security-archive.mjs";
assert.equal(process.env.LEARN_ADAPTER_MODE, "fixture");
assert.equal(process.env.LEARN_LOCAL_FIXTURE, "1");
const here = path.dirname(fileURLToPath(import.meta.url)),
  f = await fixture(),
  root = await mkdtemp(path.join(tmpdir(), "l1-gf-archive-")),
  checks = [];
try {
  for (const action of ["delete_goal", "close_account"] as const) {
    await reset(f.pg);
    const body =
      action === "delete_goal"
        ? { action, id: "g1", revision: 1, confirm: "DELETE_AFTER_30_DAYS" }
        : { action, confirm: "DELETE_AFTER_30_DAYS" };
    const unwired = createDatabase(
      { transaction: (work) => f.pg.transaction(work) },
      "real",
    );
    let code = "";
    try {
      await operationsCommand(unwired, person(), "account", body);
    } catch (e) {
      code = String((e as { code?: string }).code);
    }
    assert.equal(code, "SECURITY_ARCHIVE_REQUIRED");
    const state = await f.pg.query<{ active: boolean; goalPresent: boolean }>(
      "SELECT (SELECT active FROM learn_accounts WHERE user_id='u1') active,EXISTS(SELECT 1 FROM learn_goals WHERE id='g1' AND NOT deleted) AS \"goalPresent\"",
    );
    assert.equal(state.rows[0].active, true);
    assert.equal(state.rows[0].goalPresent, true);
    const archive = createFileSecurityArchive(path.join(root, action));
    const wired = createDatabase(
      {
        transaction: (work) => f.pg.transaction(work),
        securityArchive: archive,
      },
      "real",
    );
    await operationsCommand(wired, person(), "account", body);
    const after = await f.pg.query<{ active: boolean; goalPresent: boolean }>(
      "SELECT (SELECT active FROM learn_accounts WHERE user_id='u1') active,EXISTS(SELECT 1 FROM learn_goals WHERE id='g1' AND NOT deleted) AS \"goalPresent\"",
    );
    if (action === "delete_goal")
      assert.equal(after.rows[0].goalPresent, false);
    else assert.equal(after.rows[0].active, false);
    const seal = await archive.latest();
    assert.match(seal.head, /^[a-f0-9]{64}$/);
    checks.push({
      action,
      unwiredResult: code,
      transactionRolledBack: true,
      explicitLocalInjection: "PASS",
      archivePersisted: true,
    });
  }
  const result = {
    result: "CONFIRMED_F_IMPLEMENTATION_GAP",
    finding: "GF-001",
    candidateSourceSha: "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9",
    driver: "local PGlite only",
    policyMode: "real transaction policy on local injected driver",
    processAdapterMode: process.env.LEARN_ADAPTER_MODE,
    checks,
    realDatabaseCalls: 0,
    realCloudCalls: 0,
    gateImpact: "FAIL",
    note: "No createRealDatabase transaction, production environment, SDK, credentials or network is used. Static runtime call inspection independently confirms the default factory omits the archive argument.",
  };
  await writeFile(
    path.join(here, "archive-gap-reproduction.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result));
} finally {
  await f.pg.close();
  await rm(root, { recursive: true, force: true });
}
