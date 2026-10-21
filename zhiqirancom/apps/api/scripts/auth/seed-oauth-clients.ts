/// <reference types="node" />

import path from "node:path";
import { pathToFileURL } from "node:url";

import { loadAppEnv } from "../_utils/load-app-env";

function toSqlString(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

function toSqlNullableString(value: string | null | undefined) {
  return value == null ? "null" : toSqlString(value);
}

function toSqlTextArray(values: string[]) {
  return `ARRAY[${values.map((value) => toSqlString(value)).join(", ")}]::text[]`;
}

async function main() {
  const appRoot = loadAppEnv(import.meta.url);
  const { createPlatformRelationalSqlExecutor } =
    await import("@zhiqiran/platform/relational-bootstrap");

  const oauthClientsModule = await import(
    pathToFileURL(path.join(appRoot, "src/server/auth/oauth-clients.ts")).href
  );
  const executor = await createPlatformRelationalSqlExecutor();

  const clients = oauthClientsModule.parseOAuthClientSeedInputs();
  const results = [];

  try {
    for (const client of clients) {
      await executor.execute(`
        insert into public.sso_oauth_clients (
          client_id,
          client_secret_hash,
          display_name,
          redirect_uris,
          allowed_scopes,
          first_party
        )
        values (
          ${toSqlString(client.clientId)},
          ${toSqlNullableString(
            oauthClientsModule.hashOAuthClientSecret(client.clientSecret),
          )},
          ${toSqlString(client.displayName)},
          ${toSqlTextArray(client.redirectUris)},
          ${toSqlTextArray(client.allowedScopes)},
          ${client.firstParty}
        )
        on conflict (client_id) do update
        set
          client_secret_hash = excluded.client_secret_hash,
          display_name = excluded.display_name,
          redirect_uris = excluded.redirect_uris,
          allowed_scopes = excluded.allowed_scopes,
          first_party = excluded.first_party,
          updated_at = now()
        returning
          client_id,
          display_name,
          redirect_uris,
          allowed_scopes,
          first_party
      `);

      results.push({
        clientId: client.clientId,
        displayName: client.displayName,
        redirectUris: client.redirectUris,
        allowedScopes: client.allowedScopes,
        firstParty: client.firstParty,
      });
    }
  } finally {
    await executor.close();
  }

  console.log(
    JSON.stringify(
      {
        total: results.length,
        results,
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
