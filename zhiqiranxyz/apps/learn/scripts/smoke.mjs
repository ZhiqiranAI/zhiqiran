import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
const origin = "http://127.0.0.1:3020";
const server = spawn(process.execPath, [".output/server/index.mjs"], {
  env: process.env,
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
server.stdout.on("data", (s) => (logs += s));
server.stderr.on("data", (s) => (logs += s));
const call = (url, init = {}) =>
  fetch(origin + url, { redirect: "manual", ...init });
try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null)
      throw new Error("Fixture server exited: " + logs);
    try {
      if ((await call("/api/health")).status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, "Fixture server failed to start: " + logs);
  const home = await call("/");
  assert.equal(home.status, 200);
  assert.match(await home.text(), /从理解，到独立完成/);
  assert.equal((await call("/api/workspace")).status, 401);
  const anonymous = await call("/workspace");
  assert.ok([302, 303, 307].includes(anonymous.status));
  const first = await call("/auth/login?returnTo=%2Fworkspace");
  assert.equal(first.status, 303);
  assert.match(first.headers.get("location"), /^\/auth\/fixture-login/);
  const form = await call(first.headers.get("location"));
  const html = await form.text();
  const nonce = form.headers.getSetCookie()[0].split(";")[0];
  const token = html.match(/name="csrfToken" value="([^"]+)"/)[1];
  const login = await call("/auth/fixture-login", {
    method: "POST",
    headers: { origin, cookie: nonce },
    body: new URLSearchParams({ csrfToken: token, returnTo: "/workspace" }),
  });
  assert.equal(login.status, 303);
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const page = await call("/workspace", { headers: { cookie } });
  assert.equal(page.status, 200);
  const pageHtml = await page.text();
  assert.match(pageHtml, /本地学习用户/);
  assert.match(pageHtml, /尚未开放/);
  assert.equal(page.headers.get("cache-control"), "private, no-store");
  const session = await (
    await call("/api/auth/session", { headers: { cookie } })
  ).json();
  assert.equal(session.data.authenticated, true);
  assert.equal(session.data.isAdmin, undefined);
  const denied = await call("/api/auth/logout", {
    method: "POST",
    headers: { cookie, origin: "https://wrong.example" },
    body: new URLSearchParams({ csrfToken: session.data.csrfToken }),
  });
  assert.equal(denied.status, 403);
  const logout = await call("/api/auth/logout", {
    method: "POST",
    headers: { cookie, origin },
    body: new URLSearchParams({ csrfToken: session.data.csrfToken }),
  });
  assert.equal(logout.status, 303);
  assert.equal(
    (await call("/api/workspace", { headers: { cookie } })).status,
    401,
  );
  const restored = await call("/workspace", { headers: { cookie } });
  assert.ok([302, 303, 307].includes(restored.status));
  assert.equal((await call("/unknown")).status, 404);
  const relay = await call("/auth/frontchannel-logout");
  assert.equal(relay.status, 200);
  async function scan(dir) {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) await scan(full);
      else if (/\.(js|map)$/.test(item.name)) {
        const text = await readFile(full, "utf8");
        for (const marker of [
          "fixture-only-csrf-secret-not-for-real",
          "createFixtureAuthority",
          "fixture-auth.invalid",
          "LEARN_CSRF_SECRET",
          "node:crypto",
          "@electric-sql/pglite",
          "learn_resolve_access",
          "oidc_role_arn",
          "fixture-secret",
        ])
          assert.ok(
            !text.includes(marker),
            "Server authentication code leaked into " + item.name,
          );
      }
    }
  }
  await scan(".output/public");
  console.log(
    JSON.stringify({
      result: "PASS_FIXTURE_HTTP_ONLY",
      checks: [
        "SSR home",
        "anonymous SSR redirect",
        "fixture login with CSRF",
        "authenticated SSR and no-store",
        "same-origin session/workspace",
        "cross-origin logout refusal",
        "central logout and old-cookie replay refusal",
        "unknown route 404",
        "frontchannel relay",
        "client bundle excludes auth/SQL/STS and test database code",
      ],
      realCloudCalls: 0,
      realAuthOrModel: false,
    }),
  );
} finally {
  server.kill("SIGTERM");
  await new Promise((resolve) =>
    server.exitCode !== null ? resolve() : server.once("exit", resolve),
  );
}
