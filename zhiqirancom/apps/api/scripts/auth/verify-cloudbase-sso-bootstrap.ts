/// <reference types="node" />

import { loadAppEnv } from "../_utils/load-app-env";

interface QueryRow {
  [key: string]: unknown;
}

function extractRows(result: unknown) {
  if (!result || typeof result !== "object") {
    return [] as QueryRow[];
  }

  const record = result as Record<string, unknown>;
  const candidates = [
    record.Rows,
    record.rows,
    record.Data,
    record.data,
    record.Result,
    record.result,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.flatMap((item) => {
        if (typeof item === "string") {
          try {
            const parsed = JSON.parse(item) as QueryRow | QueryRow[];
            return Array.isArray(parsed) ? parsed : [parsed];
          } catch {
            return [];
          }
        }

        return [item as QueryRow];
      });
    }

    if (typeof candidate === "string") {
      try {
        const parsed = JSON.parse(candidate) as QueryRow | QueryRow[];
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        // Ignore invalid JSON strings and continue checking other shapes.
      }
    }
  }

  return [] as QueryRow[];
}

function readBoolean(value: unknown) {
  return value === true || value === "t" || value === "true" || value === 1;
}

async function main() {
  loadAppEnv(import.meta.url);
  const { createPlatformRelationalSqlExecutor } =
    await import("@zhiqiran/platform/relational-bootstrap");

  const executor = await createPlatformRelationalSqlExecutor();
  const tableCheckResult = await executor.execute(`
    select
      table_schema,
      table_name
    from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'auth_gateway_sessions',
        'auth_accounts',
        'auth_password_credentials',
        'auth_wechat_identities',
        'auth_verification_challenges',
        'sso_oauth_clients',
        'sso_authorization_codes',
        'sso_refresh_tokens'
      )
    order by table_name asc;
  `);
  const clientCheckResult = await executor.execute(`
    select
      client_id,
      display_name,
      redirect_uris,
      allowed_scopes,
      first_party
    from public.sso_oauth_clients
    order by client_id asc;
  `);
  const gatewayTableExistsResult = await executor.execute(`
    select exists (
      select 1
      from information_schema.tables
      where table_schema = 'public'
        and table_name = 'auth_gateway_sessions'
    ) as table_exists;
  `);

  const tables = extractRows(tableCheckResult).map((row) => ({
    schema: row.table_schema ?? null,
    table: row.table_name ?? null,
  }));
  const oauthClients = extractRows(clientCheckResult).map((row) => ({
    clientId: row.client_id ?? null,
    displayName: row.display_name ?? null,
    redirectUris: row.redirect_uris ?? [],
    allowedScopes: row.allowed_scopes ?? [],
    firstParty: row.first_party ?? null,
  }));
  const gatewayTableExists = readBoolean(
    extractRows(gatewayTableExistsResult)[0]?.table_exists,
  );

  console.log(
    JSON.stringify(
      {
        gatewayTableExists,
        tables,
        oauthClientCount: oauthClients.length,
        oauthClients,
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
