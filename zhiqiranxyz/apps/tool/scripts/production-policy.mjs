export function validateProduction(env) {
  if (
    env.TOOL_ADAPTER_MODE !== "real" ||
    env.TOOL_LOCAL_FIXTURE ||
    env.NODE_OPTIONS ||
    Object.keys(env).some((k) => /^TOOL_FIXTURE/.test(k))
  )
    throw Error("TOOL_PRODUCTION_REQUIRES_REAL");
  for (const key of ["TOOL_ORIGIN", "TOOL_AUTH_ORIGIN"]) {
    let u;
    try {
      u = new URL(env[key]);
    } catch {
      throw Error("TOOL_PRODUCTION_ORIGIN_REQUIRED");
    }
    if (
      u.protocol !== "https:" ||
      u.pathname !== "/" ||
      u.search ||
      u.hash ||
      u.username ||
      u.password ||
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) ||
      u.hostname.endsWith(".invalid")
    )
      throw Error("INVALID_TOOL_PRODUCTION_ORIGIN");
  }
  if (
    (env.TOOL_CSRF_SECRET ?? "").length < 32 ||
    (env.TOOL_DELEGATION_SECRET ?? "").length < 32
  )
    throw Error("TOOL_PRODUCTION_SECRET_REQUIRED");
  // 01 establishes injectable contracts. 02 supplies and registers durable ports.
  throw Error("TOOL_DURABLE_PORTS_NOT_IMPLEMENTED");
}
