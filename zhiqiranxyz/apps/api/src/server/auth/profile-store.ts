import { randomUUID } from "node:crypto";

async function loadRelationalServer() {
  return import("@zhiqiran/platform/relational-server");
}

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

export interface StoredUserProfile {
  id: string;
  username: string | null;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  phone: string | null;
  locale: string;
  defaultLanguage: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

function mapProfile(row: UserProfileRow): StoredUserProfile {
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
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const result = await client
    .from<UserProfileRow>("user_profiles")
    .select("*")
    .eq("id", userId)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "user_profiles",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapProfile(row) : null;
}

export async function createUserProfile(input: {
  userId?: string;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  displayName?: string | null;
}) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const userId = input.userId ?? randomUUID();
  const fallbackName =
    input.displayName?.trim() ||
    input.username?.trim() ||
    input.phone ||
    "知其然用户";

  const result = await client
    .from<UserProfileRow>("user_profiles")
    .insert({
      id: userId,
      username: input.username ?? null,
      email: input.email ?? null,
      display_name: fallbackName,
      phone: input.phone ?? null,
      locale: "zh-CN",
      default_language: "zh",
      source: "auth",
    })
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "user_profiles",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  if (!row) {
    throw new Error("创建用户资料失败。");
  }

  return mapProfile(row);
}
