// Vite loads files; this copies only explicitly server-side infrastructure keys.
// Never pass this map to Vite define/import.meta.env or return it from a route.
export function applyXyzServerEnv(
  loaded: Readonly<Record<string, string>>,
  target: Record<string, string | undefined> = process.env,
): void {
  const allowed =
    /^(?:DB_[A-Z0-9_]+|DATABASE_URL|DIRECT_DATABASE_URL|FDE_STORAGE_PROVIDER|FDE_OSS_[A-Z0-9_]+|ALIBABA_CLOUD_(?:ECS_METADATA|ACCESS_KEY_ID|ACCESS_KEY_SECRET|SECURITY_TOKEN))$/;
  for (const [key, value] of Object.entries(loaded)) {
    if (allowed.test(key) && target[key] === undefined) target[key] = value;
  }
}
