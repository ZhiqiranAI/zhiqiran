create schema if not exists public;

create extension if not exists pgcrypto;
create extension if not exists vector;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Set only by trusted server code within a transaction; unset identity denies own-row policies.
create or replace function public.current_actor_id()
returns uuid language sql stable
as $$ select nullif(current_setting('app.actor_user_id', true), '')::uuid $$;
