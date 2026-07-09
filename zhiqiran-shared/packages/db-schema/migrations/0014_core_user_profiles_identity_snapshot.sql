alter table public.user_profiles
  add column if not exists username text,
  add column if not exists email text;

update public.user_profiles as profiles
set
  email = coalesce(profiles.email, users.email),
  username = coalesce(
    profiles.username,
    nullif(users.raw_user_meta_data ->> 'username', ''),
    nullif(split_part(users.email, '@', 1), '')
  )
from auth.users as users
where users.id = profiles.id
  and (profiles.username is null or profiles.email is null);
