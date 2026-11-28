import { evidenceBridge, learnEvidencePath } from "../../../../packages/tool-contracts/src/evidence-bridge.server";
import { readQaCitations } from "./document-qa-worker.server";
import { createToolPersistence } from "./persistence.server";
import type { Driver, Connection } from "@zhiqiranxyz/ai-execution";
import type { ToolPorts } from "@zhiqiranxyz/tool-contracts";
import type { GrantStore } from "./delegation.server";
export function validateDatabaseEnvironment(
  env: Record<string, string | undefined>,
) {
  if (
    env.TOOL_ADAPTER_MODE !== "real" ||
    env.TOOL_LOCAL_FIXTURE ||
    env.TOOL_FIXTURE_DIRECTORY
  )
    throw Error("TOOL_REAL_DATABASE_DISABLED");
  const url = new URL(env.TOOL_DATABASE_URL ?? "");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.pathname === "/" ||
    url.search
  )
    throw Error("INVALID_TOOL_DATABASE_CONFIGURATION");
  return url.toString();
}
export async function createPostgresDriver(
  env: Record<string, string | undefined>,
): Promise<Driver & { close: () => Promise<void> }> {
  const url = validateDatabaseEnvironment(env);
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, {
    ssl: { rejectUnauthorized: true },
    max: 5,
    connect_timeout: 10,
    idle_timeout: 20,
    types: {
      json: {
        to: 114,
        from: [114, 3802],
        // The SQL driver contract accepts JSON text already serialized by callers.
        serialize: (value: unknown) =>
          typeof value === "string" ? value : JSON.stringify(value),
        parse: JSON.parse,
      },
    },
  });
  return {
    async transaction<T>(work: (c: Connection) => Promise<T>): Promise<T> {
      return (await sql.begin(async (tx) =>
        work({
          query: async <U>(text: string, args: unknown[] = []) => ({
            rows: Array.from(await tx.unsafe(text, args as never[])) as U[],
          }),
        }),
      )) as T;
    },
    close: () => sql.end(),
  };
}
declare global {
  var __toolFixtureDriver: undefined | (() => Promise<Driver>);
}
export function toolReferenceClearance(mode:"fixture"|"real", env:NodeJS.ProcessEnv,
  transport = fetch): NonNullable<NonNullable<Parameters<typeof createToolPersistence>[2]>["externalReferencesClear"]> {
  const bridge = evidenceBridge(mode,env,transport);
  return async (c,id,revision) => {
    const generation = revision ?? (await c.query<{revision:number}>(
      "SELECT revision FROM tool_lifecycle_resources WHERE id=$1",[id],
    )).rows[0]?.revision;
    if (!generation) return false;
    try {
      const result = await bridge.call(learnEvidencePath,{operation:"evidence:purge-check",runId:id,revision:generation}) as {allowed?:boolean};
      return result?.allowed === true;
    } catch { return false; }
  };
}
let singleton: Promise<ReturnType<typeof createToolPersistence>> | undefined;
export function configuredPersistence() {
  return (singleton ??= (async () => {
    const fixture = (process.env.TOOL_ADAPTER_MODE ?? "fixture") === "fixture";
    const externalReferencesClear = toolReferenceClearance(fixture ? "fixture" : "real",process.env);
    if (fixture) {
      if (
        process.env.TOOL_LOCAL_FIXTURE !== "1" ||
        !globalThis.__toolFixtureDriver
      )
        throw Error("TOOL_FIXTURE_DRIVER_NOT_CONFIGURED");
      return createToolPersistence(await globalThis.__toolFixtureDriver(), Date.now, { requireDocumentQa: true, externalReferencesClear });
    }
    return createToolPersistence(await createPostgresDriver(process.env), Date.now, { requireDocumentQa: true, externalReferencesClear });
  })());
}
export const configuredPorts: ToolPorts = {
  registry: async () => (await configuredPersistence()).ports.registry(),
  identityActive: async (u) =>
    (await configuredPersistence()).ports.identityActive(u),
  entitled: async (u, t) =>
    (await configuredPersistence()).ports.entitled(u, t),
  resources: async (u, t, k) =>
    (await configuredPersistence()).ports.resources(u, t, k),
  resource: async (id) => (await configuredPersistence()).ports.resource(id),
};
export const configuredGrants: GrantStore = {
  put: async (g, h) => (await configuredPersistence()).grants.put(g, h),
  get: async (id) => (await configuredPersistence()).grants.get(id),
  revokeIssuer: async (h) =>
    (await configuredPersistence()).grants.revokeIssuer(h),
};
export const configuredRuns = {
  create: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["runs"]["create"]
    >
  ) => (await configuredPersistence()).runs.create(...args),
  read: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["runs"]["read"]
    >
  ) => (await configuredPersistence()).runs.read(...args),
  events: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["runs"]["events"]
    >
  ) => (await configuredPersistence()).runs.events(...args),
  cancel: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["runs"]["cancel"]
    >
  ) => (await configuredPersistence()).runs.cancel(...args),
};

export const configuredManagement = {
  list: async (actor: string) =>
    (await configuredPersistence()).management.list(actor),
  update: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["management"]["update"]
    >
  ) => (await configuredPersistence()).management.update(...args),
};
export const configuredLifecycle = {
  read: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["lifecycle"]["read"]
    >
  ) => (await configuredPersistence()).lifecycle.read(...args),
  remove: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["lifecycle"]["remove"]
    >
  ) => (await configuredPersistence()).lifecycle.remove(...args),
  restore: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["lifecycle"]["restore"]
    >
  ) => (await configuredPersistence()).lifecycle.restore(...args),
};

export const configuredWorkshop = {
  describe: async (owner: string) =>
    (await configuredPersistence()).workshop.describe(owner),
  create: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["workshop"]["create"]
    >
  ) => (await configuredPersistence()).workshop.create(...args),
  read: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["workshop"]["read"]
    >
  ) => (await configuredPersistence()).workshop.read(...args),
};

export const configuredAssets = {
  describe: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["describe"]
    >
  ) => (await configuredPersistence()).assets.describe(...args),
  create: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["create"]
    >
  ) => (await configuredPersistence()).assets.create(...args),
  version: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["version"]
    >
  ) => (await configuredPersistence()).assets.version(...args),
  read: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["read"]
    >
  ) => (await configuredPersistence()).assets.read(...args),
  root: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["root"]
    >
  ) => (await configuredPersistence()).assets.root(...args),
  list: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["list"]
    >
  ) => (await configuredPersistence()).assets.list(...args),
  reference: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["assets"]["reference"]
    >
  ) => (await configuredPersistence()).assets.reference(...args),
};

export const configuredHistory = {
  list: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["history"]["list"]
    >
  ) => (await configuredPersistence()).history.list(...args),
  detail: async (
    ...args: Parameters<
      ReturnType<typeof createToolPersistence>["history"]["detail"]
    >
  ) => (await configuredPersistence()).history.detail(...args),
};

type QaPort = ReturnType<typeof createToolPersistence>["documentQa"];
export const configuredDocumentQa = {
  list: async (...args: Parameters<QaPort["list"]>) => (await configuredPersistence()).documentQa.list(...args),
  upload: async (...args: Parameters<QaPort["upload"]>) => (await configuredPersistence()).documentQa.upload(...args),
  download: async (...args: Parameters<QaPort["download"]>) => (await configuredPersistence()).documentQa.download(...args),
  remove: async (...args: Parameters<QaPort["remove"]>) => (await configuredPersistence()).documentQa.remove(...args),
};

export const configuredQaCitations = async (
  owner: string, id: string, course: Parameters<typeof readQaCitations>[3],
) => readQaCitations(await configuredPersistence(), owner, id, course);
