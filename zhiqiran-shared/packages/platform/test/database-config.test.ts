import { afterEach, describe, expect, it, vi } from "vitest";
import { getPlatformPgOptions } from "../database";

afterEach(() => vi.unstubAllEnvs());
describe("RDS connection options (no connection)", () => {
  it("defaults to certificate verification and separate admin pool capacity", () => {
    vi.stubEnv("DB_SSL_MODE", "");
    vi.stubEnv("DB_SSL_CA_FILE", "");
    vi.stubEnv("DB_POOL_MAX", "8");
    expect(getPlatformPgOptions().ssl).toEqual({ rejectUnauthorized: true });
    expect(getPlatformPgOptions().max).toBe(8);
    expect(getPlatformPgOptions(true).max).toBe(1);
  });
  it("rejects unsupported TLS modes and malformed pool options", () => {
    vi.stubEnv("DB_SSL_MODE", "require");
    expect(() => getPlatformPgOptions()).toThrow("DB_SSL_MODE");
    vi.stubEnv("DB_SSL_MODE", "disable");
    vi.stubEnv("DB_POOL_MAX", "0");
    expect(() => getPlatformPgOptions()).toThrow("DB_POOL_MAX");
  });
  it("converts millisecond settings to driver seconds and preserves query timeout", () => {
    vi.stubEnv("DB_SSL_MODE", "disable");
    vi.stubEnv("DB_POOL_MAX", "5");
    vi.stubEnv("DB_CONNECT_TIMEOUT_MS", "5000");
    vi.stubEnv("DB_IDLE_TIMEOUT_MS", "15000");
    vi.stubEnv("DB_QUERY_TIMEOUT_MS", "9000");
    const options = getPlatformPgOptions();
    expect(options).toMatchObject({
      ssl: false,
      connect_timeout: 5,
      idle_timeout: 15,
      connection: { statement_timeout: 9000 },
    });
  });
});
