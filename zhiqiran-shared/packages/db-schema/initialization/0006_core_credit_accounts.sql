create table if not exists public.credit_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  balance bigint not null default 0,
  total_earned bigint not null default 0,
  total_spent bigint not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

drop trigger if exists set_credit_accounts_updated_at on public.credit_accounts;
create trigger set_credit_accounts_updated_at
before update on public.credit_accounts
for each row
execute function public.set_updated_at();
