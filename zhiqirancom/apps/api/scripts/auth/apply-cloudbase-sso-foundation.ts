/// <reference types="node" />

import fs from "node:fs/promises";
import path from "node:path";

import { loadAppEnv, resolveAppRootFromScript } from "../_utils/load-app-env";

async function main() {
  loadAppEnv(import.meta.url);
  const { createPlatformRelationalSqlExecutor } =
    await import("@zhiqiran/platform/relational-bootstrap");
  const appRoot = resolveAppRootFromScript(import.meta.url);
  const migrationsDir = path.join(
    appRoot,
    "..",
    "..",
    "..",
    "zhiqiran-shared",
    "packages",
    "db-schema",
    "migrations",
  );
  const preludeSql = `create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.user_profiles (
  id uuid primary key,
  display_name text not null default '',
  avatar_url text,
  phone text,
  locale text not null default 'zh-CN',
  default_language text not null default 'zh',
  source text not null default 'auth',
  username text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles
  add column if not exists username text,
  add column if not exists email text;

drop trigger if exists set_user_profiles_updated_at on public.user_profiles;
create trigger set_user_profiles_updated_at
before update on public.user_profiles
for each row
execute function public.set_updated_at();`;

  const steps = [
    {
      label: "prelude_cloudbase_auth_foundation",
      sql: preludeSql,
    },
    {
      label: "0015_core_auth_gateway_sessions",
      sql: await fs.readFile(
        path.join(migrationsDir, "0015_core_auth_gateway_sessions.sql"),
        "utf8",
      ),
    },
    {
      label: "0015_core_auth_sso_foundation",
      sql: await fs.readFile(
        path.join(migrationsDir, "0015_core_auth_sso_foundation.sql"),
        "utf8",
      ),
    },
  ];
  const executor = await createPlatformRelationalSqlExecutor();

  for (const step of steps) {
    await executor.execute(step.sql);
  }

  console.log(
    JSON.stringify(
      {
        applied: true,
        steps: steps.map((step) => step.label),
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
