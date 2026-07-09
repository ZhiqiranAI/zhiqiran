import "server-only";

import type { UserProfile } from "@zhiqiran/types/auth";
import { getSql } from "../client";

interface UserProfileRow {
  id: string;
  username: string | null;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  phone: string | null;
  locale: string;
  default_language: string;
  source: string;
  created_at: string;
  updated_at: string;
}

function mapProfile(row: UserProfileRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    phone: row.phone,
    locale: row.locale,
    defaultLanguage: row.default_language,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getUserProfileById(userId: string) {
  const sql = getSql();
  const [row] = await sql<UserProfileRow[]>`
    select
      id,
      username,
      email,
      display_name,
      avatar_url,
      phone,
      locale,
      default_language,
      source,
      created_at,
      updated_at
    from public.user_profiles
    where id = ${userId}
    limit 1
  `;

  return row ? mapProfile(row) : null;
}

export async function upsertUserProfile(input: {
  userId: string;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  displayName?: string | null;
}) {
  const sql = getSql();
  const fallbackName =
    input.username?.trim() || input.email?.split("@")[0] || input.phone || "平台用户";

  const [row] = await sql<UserProfileRow[]>`
    insert into public.user_profiles (
      id,
      username,
      email,
      display_name,
      phone,
      locale,
      default_language,
      source
    )
    values (
      ${input.userId},
      ${input.username?.trim() || null},
      ${input.email?.trim() || null},
      ${input.displayName?.trim() || fallbackName},
      ${input.phone ?? null},
      'zh-CN',
      'zh',
      'auth'
    )
    on conflict (id) do update
    set
      username = coalesce(excluded.username, public.user_profiles.username),
      email = coalesce(excluded.email, public.user_profiles.email),
      display_name = excluded.display_name,
      phone = coalesce(excluded.phone, public.user_profiles.phone),
      updated_at = now()
    returning
      id,
      username,
      email,
      display_name,
      avatar_url,
      phone,
      locale,
      default_language,
      source,
      created_at,
      updated_at
  `;

  return mapProfile(row);
}
