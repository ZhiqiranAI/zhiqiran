import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { setTimeout as pause } from "node:timers/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import * as api from "../.output/package-worker/edition.mjs";
import { setupEdition } from "./sample-edition-fixture.mjs";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw Error("FIXTURE_ONLY");
const origin = "http://127.0.0.1:3020",
  directory = await mkdtemp(path.join(tmpdir(), "f0702-http-")),
  out = path.resolve(".artifacts/edition-http");
await mkdir(out, { recursive: true });
let server,
  logs = "",
  externalRequests = 0;
const sha = (b) => createHash("sha256").update(b).digest("hex");
try {
  const pg = new PGlite(directory);
  await pg.waitReady;
  for (const file of [
    "001-foundation.sql",
    "002-workspace.sql",
    "003-courses.sql",
    "004-publishing.sql",
    "005-arrangement.sql",
    "006-people.sql",
    "007-classroom.sql",
    "008-offline-facts.sql",
    "009-file-review.sql",
    "010-download-packages.sql",
    "011-file-lifecycle.sql",
    "012-classroom-reading.sql",
    "013-generated-documents.sql",
    "014-course-sources.sql",
    "015-controlled-teaching.sql",
    "016-operations-lifecycle.sql",
  ])
    await pg.exec(await readFile("db/initialization/" + file, "utf8"));
  await pg.exec(
    "UPDATE learn_runtime_boundary SET allow_local_controlled=true;INSERT INTO learn_accounts(user_id) VALUES('fixture-learner')",
  );
  const x = await setupEdition({
    pg,
    db: api.createDatabase({ transaction: (work) => pg.transaction(work) }),
    api,
    directory,
    evidence: out + "/native",
    actors: {
      editor: "fixture-learner",
      teacher: "fixture-learner",
      reviewer: "fixture-reviewer",
      publisher: "fixture-publisher",
      learners: ["fixture-other"],
    },
  });
  await pg.close();
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: { ...process.env, LEARN_FIXTURE_DIRECTORY: directory },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (s) => (logs += s));
  server.stderr.on("data", (s) => (logs += s));
  const call = (url, options = {}) =>
    fetch(origin + url, { redirect: "manual", ...options });
  let ready = false;
  for (let n = 0; n < 100; n++) {
    try {
      if ((await call("/api/health")).status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, logs);
  async function login(accountId) {
    const f = await call("/auth/fixture-login?returnTo=%2Fworkspace"),
      html = await f.text(),
      nonce = f.headers.getSetCookie()[0].split(";")[0],
      csrfToken = html.match(/name="csrfToken" value="([^"]+)"/)[1];
    const r = await call("/auth/fixture-login", {
      method: "POST",
      headers: { origin, cookie: nonce },
      body: new URLSearchParams({
        accountId,
        csrfToken,
        returnTo: "/workspace",
      }),
    });
    assert.equal(r.status, 303);
    return r.headers.getSetCookie()[0].split(";")[0];
  }
  const teacher = await login("fixture-learner"),
    learner = await login("fixture-other"),
    reviewer = await login("fixture-reviewer");
  const get = async (url, cookie) => {
    const r = await call(url, { headers: { cookie } });
    assert.equal(r.status, 200, url + ":" + (await r.clone().text()));
    return (await r.json()).data;
  };
  const classUrl = "/api/teacher/classes/fde-class-a/classroom";
  async function command(input) {
    const c = await get(classUrl, teacher);
    const r = await call(classUrl, {
      method: "POST",
      headers: {
        cookie: teacher,
        origin,
        "content-type": "application/json",
        "X-CSRF-Token": c.csrfToken,
      },
      body: JSON.stringify({
        requestId: randomUUID(),
        expectedRevision: c.revision,
        expectedPolicy: c.policyFingerprint,
        ...input,
      }),
    });
    return r;
  }
  const materialUrl = (key) =>
    "/api/learner/classes/fde-class-a/sessions/" +
    x.sessions[key] +
    "?enrollmentId=fde-class-a-e1";
  const downloadUrl = (asset, key) => {
    const b = x.receipt.reviews.find((b) => b.assetId === asset);
    return b
      ? "/api/learner/assets/" +
          asset +
          "/download?" +
          new URLSearchParams({
            bindingId: b.bindingId,
            context: JSON.stringify(x.context(key)),
          })
      : null;
  };
  async function material(key) {
    return get(materialUrl(key), learner);
  }
  let d02 = await material("d02");
  assert.ok(!JSON.stringify(d02).includes("d02.M04"));
  assert.equal(
    (
      await command({
        action: "release_stage",
        sessionId: x.sessions.d02,
        stageKey: "d02-m04",
      })
    ).status,
    403,
  );
  const saved = Buffer.from("LOCAL_SYNTHETIC_G-V0_SAVED_BEFORE_M04\n");
  await writeFile(out + "/G-V0.md", saved);
  assert.equal(
    (
      await command({
        action: "record_checkpoint",
        sessionId: x.sessions.d02,
        enrollmentId: "fde-class-a-e1",
        checkpointKey: "v0-saved",
        fileName: "G-V0.md",
        fileSha256: sha(saved),
        attested: true,
      })
    ).status,
    200,
  );
  assert.ok(!JSON.stringify(await material("d02")).includes("d02.M04"));
  assert.equal(
    (
      await command({
        action: "release_stage",
        sessionId: x.sessions.d02,
        stageKey: "d02-m04",
      })
    ).status,
    200,
  );
  d02 = await material("d02");
  const m04 = d02.materials.find(
    (m) => m.targetId === "fde-classroom-samples.d02.M04",
  );
  assert.ok(m04);
  const m04url =
    "/api/learner/assets/" +
    m04.targetId +
    "/download?" +
    new URLSearchParams({
      bindingId: m04.bindingId,
      context: JSON.stringify(x.context("d02")),
    });
  assert.equal(
    (await call(m04url, { method: "HEAD", headers: { cookie: learner } }))
      .status,
    200,
  );
  const range = await call(m04url, {
    headers: { cookie: learner, Range: "bytes=0-15" },
  });
  assert.equal(range.status, 206);
  assert.equal((await range.arrayBuffer()).byteLength, 16);
  const d16 = await material("d16");
  assert.equal(d16.materials.filter((m) => m.kind === "object").length, 11);
  for (const key of ["d06", "d06-x01", "d06-x02", "d06-x03"])
    assert.doesNotMatch(
      JSON.stringify(await material(key)),
      /R01|场地C|会议室C/,
    );
  const r01Saved = Buffer.from(
    "LOCAL_SYNTHETIC_X01: missing venue; pause; ask coordinator; resume only with sourced reply",
  );
  await writeFile(out + "/X01-inquiry.md", r01Saved);
  assert.equal(
    (
      await command({
        action: "record_checkpoint",
        sessionId: x.sessions["d06-x01"],
        enrollmentId: "fde-class-a-e1",
        checkpointKey: "x01-inquiry-saved",
        fileName: "X01-inquiry.md",
        fileSha256: sha(r01Saved),
        attested: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await command({
        action: "release_stage",
        sessionId: x.sessions["d06-x01"],
        stageKey: "d06-r01",
      })
    ).status,
    200,
  );
  const r01 = (await material("d06-x01")).materials.find(
    (m) => m.targetId === "fde-classroom-samples.d06-x01.R01",
  );
  assert.ok(r01);
  for (const key of ["d06", "d06-x02", "d06-x03"]) {
    assert.doesNotMatch(
      JSON.stringify(await material(key)),
      /R01|场地C|会议室C/,
    );
    const u =
      "/api/learner/assets/" +
      r01.targetId +
      "/download?" +
      new URLSearchParams({
        bindingId: r01.bindingId,
        context: JSON.stringify(x.context(key)),
      });
    assert.equal(
      (await call(u, { method: "HEAD", headers: { cookie: learner } })).status,
      403,
    );
  }
  const review = x.receipt.reviews[0],
    png =
      "/api/manage/courses/fde-classroom-samples/file-reviews/" +
      review.reviewId +
      "/pages/1";
  assert.equal((await call(png, { headers: { cookie: learner } })).status, 403);
  assert.equal(
    (await call(png, { headers: { cookie: reviewer } })).status,
    200,
  );
  const require = createRequire(
      path.join(
        homedir(),
        ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
      ),
    ),
    { chromium, expect } = require("playwright/test");
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      serviceWorkers: "block",
    });
    await ctx.route("**/*", (r) => {
      if (
        r
          .request()
          .url()
          .startsWith(origin + "/")
      )
        return r.continue();
      externalRequests++;
      return r.abort();
    });
    const split = teacher.indexOf("=");
    await ctx.addCookies([
      {
        name: teacher.slice(0, split),
        value: teacher.slice(split + 1),
        url: origin,
      },
    ]);
    const page = await ctx.newPage();
    await page.goto(origin + "/teach/classes/fde-class-a");
    await expect(
      page.getByRole("heading", { name: "教师核对已保存的 G-V0", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: out + "/teacher-checkpoints.png",
      fullPage: true,
    });
    await ctx.clearCookies();
    const cut = learner.indexOf("=");
    await ctx.addCookies([
      {
        name: learner.slice(0, cut),
        value: learner.slice(cut + 1),
        url: origin,
      },
    ]);
    await page.goto(
      origin +
        "/learn/classes/fde-class-a/sessions/" +
        x.sessions["d06-x02"] +
        "?enrollmentId=fde-class-a-e1",
    );
    await expect(
      page.getByText("D06 X02 时间冲突分支", { exact: false }).first(),
    ).toBeVisible();
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /场地C|会议室C|R01/,
    );
    await page.screenshot({ path: out + "/learner-x02.png", fullPage: true });
  } finally {
    await browser.close();
  }
  assert.equal(externalRequests, 0);
  await writeFile(
    out + "/receipt.json",
    JSON.stringify(
      {
        result: "PASS_LOCAL_EDITION_HTTP_BROWSER",
        verificationId: process.env.LEARN_VERIFICATION_ID ?? null,
        checks: [
          "F0702-HTTP D02 saved V0 then explicit M04; HEAD and Range",
          "F0702-HTTP X01 saved inquiry then R01; wrong branches HEAD denied",
          "F0702-HTTP D16 eleven current objects and independent native reviewer",
          "F0702-BROWSER real teacher checkpoint form and learner X02 isolated SSR/hydration",
        ],
        externalRequests,
        realCloudCalls: 0,
        teacherAttestation: "SYNTHETIC_LOCAL_ONLY",
        saved: [
          { file: "G-V0.md", sha256: sha(saved) },
          { file: "X01-inquiry.md", sha256: sha(r01Saved) },
        ],
      },
      null,
      2,
    ) + "\n",
  );
  console.log("F0702-HTTP PASS_LOCAL_EDITION_HTTP_BROWSER");
} finally {
  if (server) {
    server.kill("SIGTERM");
    await new Promise((r) =>
      server.exitCode !== null ? r() : server.once("exit", r),
    );
  }
  await writeFile(out + "/server.log", logs);
  await rm(directory, { recursive: true, force: true });
}
