export function validateProduction(env) {
  const url = (value) => {
    try {
      return new URL(value ?? "");
    } catch {
      throw new Error("INVALID_PRODUCTION_URL");
    }
  };
  if (
    env.LEARN_ADAPTER_MODE !== "real" ||
    env.LEARN_LOCAL_FIXTURE ||
    env.LEARN_FIXTURE_DIRECTORY ||
    env.LEARN_TEST_CHECKOUT ||
    env.NODE_OPTIONS
  )
    throw new Error("PRODUCTION_REQUIRES_REAL_WITHOUT_FIXTURE");
  for (const key of ["LEARN_ORIGIN", "LEARN_AUTH_ORIGIN"]) {
    const u = url(env[key]);
    if (
      u.protocol !== "https:" ||
      u.pathname !== "/" ||
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) ||
      u.hostname.endsWith(".invalid")
    )
      throw new Error("INVALID_PRODUCTION_ORIGIN");
  }
  if (
    (env.LEARN_CSRF_SECRET ?? "").length < 32 ||
    env.DB_PROVIDER !== "aliyun_pg" ||
    env.DB_SSL_MODE !== "verify-full" ||
    !env.DB_SSL_CA_FILE ||
    !/^\/.+/.test(env.LEARN_SECURITY_ARCHIVE_DIRECTORY ?? "") ||
    !/^[a-zA-Z0-9_-]{4,100}$/.test(
      env.LEARN_SECURITY_ARCHIVE_STORAGE_ID ?? "",
    ) ||
    env.LEARN_SECURITY_ARCHIVE_SHARED !== "true" ||
    env.DIRECT_DATABASE_URL
  )
    throw new Error("INVALID_PRODUCTION_CONFIG");
  const db = url(env.DATABASE_URL);
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    !db.username ||
    !db.password ||
    ["postgres", "root"].includes(decodeURIComponent(db.username)) ||
    db.searchParams.get("sslmode") === "disable"
  )
    throw new Error("INVALID_PRODUCTION_DATABASE");
}
