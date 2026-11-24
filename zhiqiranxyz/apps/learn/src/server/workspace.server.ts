import {
  configuredProductionDatabase,
  type ProductionDatabasePorts,
} from "./platform/production-database.server";
import type { Principal } from "./auth.server";
import {
  createDatabase,
  DataError,
  type LearnDatabase,
  type TransactionDriver,
} from "./platform/database.server";
export type WorkspaceSummary = {
  selfPaced: number;
  cohort: number;
  personalGoals: number;
};
declare global {
  var __learnFixtureDriver: undefined | (() => Promise<TransactionDriver>);
  var __learnPaymentFixtureDatabase: undefined | LearnDatabase;
}
let fixtureDb: Promise<LearnDatabase> | undefined;
let productionDb: Promise<LearnDatabase> | undefined;
export async function runtimeDatabase(
  mode: "fixture" | "real",
  ports?: ProductionDatabasePorts,
): Promise<LearnDatabase> {
  if (mode === "real") {
    if (ports) return configuredProductionDatabase(ports);
    return (productionDb ??= configuredProductionDatabase().catch((e) => {
      productionDb = undefined;
      throw e;
    }));
  }
  if (globalThis.__learnPaymentFixtureDatabase)
    return globalThis.__learnPaymentFixtureDatabase;
  if (!globalThis.__learnFixtureDriver)
    throw new DataError("FIXTURE_STORE_NOT_CONFIGURED");
  return (fixtureDb ??= globalThis
    .__learnFixtureDriver()
    .then(createDatabase)
    .catch((error) => {
      fixtureDb = undefined;
      throw error;
    }));
}
export async function workspaceSummary(
  db: LearnDatabase,
  principal: Principal,
): Promise<WorkspaceSummary> {
  return db.withIdentity(principal, "learner", async (c) => {
    const result = await c.query<{ data: WorkspaceSummary }>(
      "SELECT public.learn_workspace_summary() AS data",
    );
    if (!result.rows[0]?.data) throw new DataError("ACCESS_DENIED");
    return result.rows[0].data;
  });
}
