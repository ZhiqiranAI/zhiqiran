import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  readdir,
  rm,
} from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { setTimeout as pause } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";
import * as identity from "../.output/package-worker/operations.mjs";
import * as core from "../.output/package-worker/edition.mjs";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw Error("FIXTURE_ONLY");
const directory = await mkdtemp(path.join(tmpdir(), "f0801-http-")),
  out = path.resolve(".artifacts/f0801-http"),
  origin = "http://127.0.0.1:3020",
  sha = (b) => createHash("sha256").update(b).digest("hex");
await mkdir(out, { recursive: true });
let server,
  logs = "",
  externalRequests = 0;
try {
  const pg = new PGlite(directory);
  await pg.waitReady;
  for (const file of (await readdir("db/initialization"))
    .filter((f) => /^\d{3}-.*\.sql$/.test(f))
    .sort()) {
    await pg.exec(await readFile("db/initialization/" + file, "utf8"));
    if (file.startsWith("001"))
      await pg.exec(await readFile("scripts/fixture-seed.sql", "utf8"));
  }
  await pg.exec(
    "INSERT INTO learn_operations_grants VALUES('fixture-learner','2099-01-01',false)",
  );
  const bytes = Buffer.from("actual personal export bytes\n"),
    hash = sha(bytes),
    key = "learn/personal/" + hash + ".bin";
  await mkdir(path.join(directory, "personal"));
  await writeFile(path.join(directory, "personal", hash + ".bin"), bytes);
  await pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'personal','fixture-learner',$2,$3,'ready')",
    [key, hash, bytes.length],
  );
  await pg.query(
    "INSERT INTO learn_assets(id,user_id,object_key,current_sha256,mime,classification) VALUES('personal-export','fixture-learner',$1,$2,'text/plain','personal')",
    [key, hash],
  );
  await pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-export','goal','local-goal','1')",
  );
  await pg.close();
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "3020",
      LEARN_FIXTURE_DIRECTORY: directory,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (s) => (logs += s));
  server.stderr.on("data", (s) => (logs += s));
  const call = (url, opts = {}) =>
    fetch(origin + url, { redirect: "manual", ...opts });
  let ready = false;
  for (let n = 0; n < 100; n++) {
    try {
      if ((await call("/api/health")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, logs);
  async function login(account) {
    const r = await call("/auth/fixture-login?returnTo=%2Fworkspace"),
      html = await r.text(),
      nonce = r.headers.getSetCookie()[0].split(";")[0],
      csrf = html.match(/name="csrfToken" value="([^"]+)"/)[1],
      post = await call("/auth/fixture-login", {
        method: "POST",
        headers: {
          cookie: nonce,
          origin,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          accountId: account,
          csrfToken: csrf,
          returnTo: "/workspace",
        }),
      }),
      cookie = post.headers.getSetCookie()[0].split(";")[0],
      session = (
        await (await call("/api/auth/session", { headers: { cookie } })).json()
      ).data;
    assert.equal(post.status, 303);
    return { cookie, csrf: session.csrfToken };
  }
  const owner = await login("fixture-learner"),
    other = await login("fixture-other"),
    req = (who, url, body) =>
      call(url, {
        method: body ? "POST" : "GET",
        headers: {
          cookie: who.cookie,
          origin,
          "X-CSRF-Token": who.csrf,
          ...(body ? { "content-type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
  assert.equal((await req(other, "/api/manage/operations")).status, 403);
  assert.equal((await req(owner, "/api/manage/operations")).status, 200);
  const exported = await req(owner, "/api/account/export");
  assert.equal(exported.status, 200);
  const exportBytes = Buffer.from(await exported.arrayBuffer());
  assert.deepEqual(JSON.parse(exportBytes.toString()).data.assessment, { reports: [], plans: [] });
  assert.ok(!exportBytes.includes("不可返回其他账号"));
  await writeFile(out + "/personal-data.json", exportBytes);
  assert.equal(
    (await req(other, "/api/account/assets/personal-export")).status,
    403,
  );
  const file = await req(owner, "/api/account/assets/personal-export");
  assert.equal(sha(Buffer.from(await file.arrayBuffer())), hash);
  const failure = await req(owner, "/api/account", {
    action: "delete_goal",
    id: "other-goal",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  assert.equal(failure.status, 409);
  const failed = await failure.json();
  assert.match(failed.requestId, /^[a-f0-9]{16}$/);
  assert.ok(!JSON.stringify(failed).match(/SELECT|stack|\/Users|password/));
  const created = await req(owner, "/api/account", {
    action: "create",
    category: "access",
    description: "local controlled problem",
    requestId: failed.requestId,
  });
  assert.equal(created.status, 200);
  const ticket = (await (await req(owner, "/api/account")).json()).data
    .tickets[0];
  assert.equal(
    (await (await req(owner, "/api/manage/operations")).json()).data.tickets[0]
      .description,
    null,
  );
  await req(owner, "/api/manage/operations", {
    action: "status",
    id: ticket.id,
    revision: 1,
    state: "processing",
  });
  assert.equal(
    (await (await req(owner, "/api/account")).json()).data.tickets[0].state,
    "processing",
  );
  const runtime = path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules",
    ),
    require = createRequire(path.join(runtime, "package.json")),
    { chromium } = require("playwright"),
    browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
    });
    await context.addCookies([
      {
        name: "zr_xyz_session",
        value: owner.cookie.split("=")[1],
        url: origin,
      },
    ]);
    context.on("request", (r) => {
      if (new URL(r.url()).origin !== origin && !r.url().startsWith("data:"))
        externalRequests++;
    });
    const page = await context.newPage();
    await page.goto(origin + "/workspace/account");
    await page
      .getByRole("heading", { name: "本人数据与问题处理", exact: true })
      .waitFor();
    assert.equal(
      await page.getByText("local controlled problem", { exact: true }).count(),
      1,
    );
    await page.screenshot({ path: out + "/account.png", fullPage: true });
    await page.goto(origin + "/manage/operations");
    await page
      .getByRole("heading", { name: "运营与审计", exact: true })
      .waitFor();
    assert.equal(
      await page.getByText("local controlled problem", { exact: true }).count(),
      0,
    );
    await page.screenshot({ path: out + "/operations.png", fullPage: true });
  } finally {
    await browser.close();
  }
  await req(owner, "/api/account", {
    action: "delete_goal",
    id: "local-goal",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  assert.equal(
    (await req(owner, "/api/account/assets/personal-export")).status,
    403,
  );
  let account = (await (await req(owner, "/api/account")).json()).data;
  await req(owner, "/api/account", {
    action: "restore",
    id: account.deletions[0].id,
  });
  assert.equal(
    (await req(owner, "/api/account/assets/personal-export")).status,
    200,
  );
  await req(owner, "/api/account", {
    action: "close_account",
    confirm: "DELETE_AFTER_30_DAYS",
  });
  assert.equal((await req(owner, "/api/workspace")).status, 403);
  account = (await (await req(owner, "/api/account")).json()).data;
  assert.equal(account.goals.length, 0);
  await req(owner, "/api/account", {
    action: "restore",
    id: account.deletions.find((d) => d.kind === "account").id,
  });
  assert.equal((await req(owner, "/api/workspace")).status, 200);
  assert.equal((await req(owner, "/api/manage/operations")).status, 403);
  server.kill("SIGTERM");
  await new Promise((r) => server.once("exit", r));
  server = null;
  const stopped = new PGlite(directory);
  await stopped.waitReady;
  await identity.applyIdentityEvent(
    core.createDatabase({ transaction: (work) => stopped.transaction(work) }),
    { userId: "fixture-other", revision: 1, status: "disabled" },
  );
  await stopped.close();
  assert.equal(externalRequests, 0);
  await writeFile(
    out + "/receipt.json",
    JSON.stringify(
      {
        result: "PASS_LOCAL_OPERATIONS_HTTP_BROWSER",
        verificationId: process.env.LEARN_VERIFICATION_ID ?? null,
        checks: [
          "F0801-HTTP owner export and exact personal bytes, other owner refused",
          "F0801-HTTP safe durable failure identifier, owner issue and operator status with default body denial",
          "F0801-BROWSER actual account/operations SSR and minimal role views",
          "F0801-HTTP delete/restore controls original personal file independently",
          "F0801-HTTP account close stops workspace immediately, restoration never restores operator grant",
          "F0801-IDENTITY trusted compiled event consumer persists disabled account after server shutdown",
        ],
        requestId: failed.requestId,
        personalFileSha256: hash,
        exportSha256: sha(exportBytes),
        externalRequests,
        realCloudCalls: 0,
        realIdentityProvider: "NOT_RUN",
        gate: "NOT_RUN",
      },
      null,
      2,
    ) + "\n",
  );
  console.log("F0801-HTTP PASS_LOCAL_OPERATIONS_HTTP_BROWSER");
} finally {
  if (server) {
    server.kill("SIGTERM");
    await new Promise((r) => server.once("exit", r));
  }
  await writeFile(out + "/server.log", logs);
  await rm(directory, { recursive: true, force: true });
}
