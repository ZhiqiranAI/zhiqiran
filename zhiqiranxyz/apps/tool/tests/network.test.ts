import { it, expect } from "vitest";
import net from "node:net";
import dns from "node:dns";
import dgram from "node:dgram";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
it("F0901-EGRESS actual sockets, DNS, UDP and fetch refuse before any remote connection", async () => {
  expect(() => net.connect({ host: "198.51.100.1", port: 443 })).toThrow(
    "TOOL_FIXTURE_NETWORK_DENIED",
  );
  expect(() => dns.lookup("cloud.invalid", () => {})).toThrow(
    "TOOL_FIXTURE_NETWORK_DENIED",
  );
  expect(() => dns.promises.resolve4("cloud.invalid")).toThrow(
    "TOOL_FIXTURE_NETWORK_DENIED",
  );
  const socket = dgram.createSocket("udp4");
  try {
    expect(() => socket.send(Buffer.from("x"), 53, "198.51.100.1")).toThrow(
      "TOOL_FIXTURE_NETWORK_DENIED",
    );
  } finally {
    socket.close();
  }
  const failure = await fetch("https://cloud.invalid/private").catch((e) => e);
  expect(String(failure.cause ?? failure)).toContain(
    "TOOL_FIXTURE_NETWORK_DENIED",
  );
  expect(() => net.connect({ path: "/must-not-contact-proxy.sock" })).toThrow(
    "TOOL_FIXTURE_NETWORK_DENIED",
  );
});
it("F0901-ENV launcher overwrites inherited NODE_OPTIONS and only forwards allowlisted noncredential variables", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "--eval",
      "process.env.NODE_OPTIONS='--import=/must-not-read';process.argv=[process.execPath,'scripts/run.mjs','diagnose'];await import('./scripts/run.mjs');",
    ],
    {
      env: {
        ...process.env,
        NODE_OPTIONS: undefined,
        DATABASE_URL: "postgres://secret",
        OPENAI_API_KEY: "private",
        VITE_CLOUD_SECRET: "hidden",
        AWS_ACCESS_KEY_ID: "fake",
        TOOL_ADAPTER_MODE: "fixture",
      },
      encoding: "utf8",
    },
  );
  expect(result.status).toBe(0);
  const report = JSON.parse(result.stdout);
  expect(report.guard).toBe(true);
  expect(report.keys.join()).not.toMatch(/DATABASE|OPENAI|VITE_CLOUD|AWS_/);
});
it("F0901-MODE production startup rejects fixture and missing durable ports before any app or Worker transport import", () => {
  for (const command of ["production.mjs", "production-worker.mjs"]) {
    const r = spawnSync(process.execPath, ["scripts/" + command], {
      env: { PATH: process.env.PATH, TOOL_ADAPTER_MODE: "fixture" },
      encoding: "utf8",
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("TOOL_PRODUCTION_REQUIRES_REAL");
  }
  for (const script of ["production.mjs", "production-worker.mjs"]) {
    const real = spawnSync(process.execPath, ["scripts/" + script], {
      env: {
        PATH: process.env.PATH,
        TOOL_ADAPTER_MODE: "real",
        TOOL_ORIGIN: "https://tools.example.test",
        TOOL_AUTH_ORIGIN: "https://auth.example.test",
        TOOL_CSRF_SECRET: "a".repeat(40),
        TOOL_DELEGATION_SECRET: "b".repeat(40),
      },
      encoding: "utf8",
    });
    expect(real.status).not.toBe(0);
    expect(real.stderr).toContain("TOOL_DURABLE_PORTS_NOT_IMPLEMENTED");
  }
  const r = spawnSync(process.execPath, ["scripts/run.mjs", "check"], {
    env: { PATH: process.env.PATH, TOOL_ADAPTER_MODE: "real" },
    encoding: "utf8",
  });
  expect(r.status).not.toBe(0);
  expect(r.stderr).toContain("TOOL_F_REQUIRES_FIXTURE");
  const policy = readFileSync("vite.config.ts", "utf8");
  expect(policy).toMatch(/envDir:\s*false/);
  expect(policy).toMatch(/dotenv:\s*false/);
});
