import { expect, it } from "vitest";
import net from "node:net";
import dns from "node:dns";
import dgram from "node:dgram";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
it("rejects a non-loopback socket before an SDK or fetch can connect", () => {
  expect(() => net.connect({ host: "example.invalid", port: 443 })).toThrow(
    "LEARN_FIXTURE_NETWORK_DENIED",
  );
});
it("blocks actual fetch transport before it can reach a remote host", async () => {
  await expect(fetch("https://cloud.invalid/")).rejects.toMatchObject({
    cause: { message: "LEARN_FIXTURE_NETWORK_DENIED" },
  });
});
it("does not inherit workspace credentials in the F launcher", () => {
  expect(process.env.DATABASE_URL).toBeUndefined();
  expect(process.env.AUTH_SESSION_SECRET).toBeUndefined();
});
it("rejects real mode in the F launcher", () => {
  const result = spawnSync(process.execPath, ["scripts/run.mjs", "start"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: { ...process.env, LEARN_ADAPTER_MODE: "real" },
    encoding: "utf8",
  });
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("only accepts fixture");
  const production = spawnSync(process.execPath, ["scripts/run.mjs", "start"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: {
      ...process.env,
      NODE_ENV: "production",
      LEARN_ADAPTER_MODE: "fixture",
    },
    encoding: "utf8",
  });
  expect(production.status).not.toBe(0);
  expect(production.stderr).toContain("F_LAUNCHER_REFUSES_PRODUCTION");
});
it("denies direct DNS and UDP paths as well as TCP/fetch", async () => {
  expect(() => dns.resolveTxt("cloud.invalid", () => {})).toThrow(
    "LEARN_FIXTURE_NETWORK_DENIED",
  );
  await expect(dns.promises.lookup("cloud.invalid")).rejects.toThrow(
    "LEARN_FIXTURE_NETWORK_DENIED",
  );
  const udp = dgram.createSocket("udp4");
  try {
    expect(() => udp.send("probe", 53, "192.0.2.1")).toThrow(
      "LEARN_FIXTURE_NETWORK_DENIED",
    );
  } finally {
    udp.close();
  }
});
