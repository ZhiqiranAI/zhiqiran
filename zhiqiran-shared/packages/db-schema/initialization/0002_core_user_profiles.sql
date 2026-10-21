create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  username text,
  email text,
  display_name text not null default '',
  avatar_url text,
  phone text,
  locale text not null default 'zh-CN',
  default_language text not null default 'zh',
  source text not null default 'auth',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_user_profiles_updated_at on public.user_profiles;
create trigger set_user_profiles_updated_at
before update on public.user_profiles
for each row
execute function public.set_updated_at();
