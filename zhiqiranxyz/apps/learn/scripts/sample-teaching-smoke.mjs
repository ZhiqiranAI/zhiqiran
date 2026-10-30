import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { setTimeout as pause } from "node:timers/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import * as api from "../.output/package-worker/publication.mjs";
import { setupEdition } from "./sample-edition-fixture.mjs";
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw Error("FIXTURE_ONLY");
const origin = "http://127.0.0.1:3020",
  directory = await mkdtemp(path.join(tmpdir(), "f0703-http-")),
  out = path.resolve(".artifacts/teaching-http");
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
    loadEdition: api.readSamplePublication,
    openSessions: false,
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
  const material = (key) =>
    get(
      "/api/learner/classes/fde-class-a/sessions/" +
        x.sessions[key] +
        "?enrollmentId=fde-class-a-e1",
      learner,
    );
  assert.equal(
    (await command({ action: "open_initial", sessionId: x.sessions.d02 }))
      .status,
    200,
  );
  const project =
    "/api/projection/classes/fde-class-a/sessions/" + x.sessions.d02;
  const initial = await get(project, teacher);
  assert.equal(initial.slides.length, 26);
  assert.equal(initial.notes, undefined);
  assert.ok(!initial.slides.some((s) => s.blockId.endsWith("p28")));
  const late = x.edition.publication.files.find(
      (f) => f.kind === "slides_pdf" && f.stageKey === "d02-m04",
    ),
    lateBinding = x.receipt.reviews.find((r) => r.assetId === late.id),
    url = (asset, binding, ctx, role = "learner") =>
      "/api/" +
      role +
      "/assets/" +
      asset +
      "/download?" +
      new URLSearchParams({ bindingId: binding, context: JSON.stringify(ctx) });
  assert.equal(
    (
      await call(url(late.id, lateBinding.bindingId, x.context("d02")), {
        method: "HEAD",
        headers: { cookie: learner },
      })
    ).status,
    403,
  );
  const saved = Buffer.from("LOCAL_SYNTHETIC_F0703_V0_SAVED_BEFORE_M04");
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
  const pdf = await call(
    url(late.id, lateBinding.bindingId, x.context("d02")),
    { headers: { cookie: learner } },
  );
  assert.equal(pdf.status, 200);
  const bytes = Buffer.from(await pdf.arrayBuffer());
  assert.equal(sha(bytes), late.sha256);
  await writeFile(out + "/D02-M04-slides.pdf", bytes);
  const handout = x.edition.publication.files.find((f) =>
      f.id.endsWith("d02.handout"),
    ),
    hb = x.receipt.reviews.find((r) => r.assetId === handout.id);
  assert.equal(
    (
      await call(url(handout.id, hb.bindingId, x.context("d02")), {
        method: "HEAD",
        headers: { cookie: learner },
      })
    ).status,
    403,
  );
  const teacherPdf = await call(url(handout.id, hb.bindingId, {}, "teacher"), {
    headers: { cookie: teacher },
  });
  assert.equal(teacherPdf.status, 200);
  assert.equal(
    sha(Buffer.from(await teacherPdf.arrayBuffer())),
    handout.sha256,
  );
  assert.equal(
    (await command({ action: "open_initial", sessionId: x.sessions.d16 }))
      .status,
    200,
  );
  assert.equal(
    (
      await command({
        action: "release_stage",
        sessionId: x.sessions.d16,
        stageKey: "d16-review",
      })
    ).status,
    200,
  );
  assert.equal((await material("d16")).delivery.items.length, 17);
  const require = createRequire(
      path.join(
        homedir(),
        ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
      ),
    ),
    { chromium, expect } = require("playwright/test"),
    browser = await chromium.launch({
      headless: true,
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    });
  let jobId;
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 960 },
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
    const add = async (cookie) => {
      await ctx.clearCookies();
      const n = cookie.indexOf("=");
      await ctx.addCookies([
        { name: cookie.slice(0, n), value: cookie.slice(n + 1), url: origin },
      ]);
    };
    await add(teacher);
    const presenter = await ctx.newPage(),
      projection = await ctx.newPage();
    await presenter.goto(
      origin +
        "/teach/classes/fde-class-a/sessions/" +
        x.sessions.d02 +
        "/presenter",
    );
    await projection.goto(
      origin + "/present/classes/fde-class-a/sessions/" + x.sessions.d02,
    );
    await expect(
      presenter.getByRole("heading", { name: "当前页备注", exact: true }),
    ).toBeVisible();
    await expect(
      projection.getByRole("heading", { name: "当前页备注", exact: true }),
    ).toHaveCount(0);
    await projection.locator("body").click({ position: { x: 20, y: 20 } });
    await projection.keyboard.press("ArrowRight");
    await expect(
      projection.getByRole("heading", { name: /D02 P02/, level: 1 }),
    ).toBeVisible();
    await expect(
      presenter.getByRole("heading", { name: /D02 P01/, level: 1 }),
    ).toBeVisible();
    await presenter.screenshot({
      path: out + "/presenter-private-notes.png",
      fullPage: true,
    });
    await projection.screenshot({
      path: out + "/projection-screen-only.png",
      fullPage: true,
    });
    await presenter.close();
    await projection.close();
    await add(learner);
    const page = await ctx.newPage();
    await page.goto(
      origin +
        "/learn/classes/fde-class-a/sessions/" +
        x.sessions.d16 +
        "?enrollmentId=fde-class-a-e1",
    );
    await expect(page.getByRole("checkbox")).toHaveCount(17);
    const create = page.getByRole("button", {
      name: "创建 ZIP 作业",
      exact: true,
    });
    await expect(create).toBeDisabled();
    await page.getByRole("checkbox").last().uncheck();
    await expect(create).toBeEnabled();
    const created = page.waitForResponse(
      (r) =>
        r.url() === origin + "/api/learner/packages" &&
        r.request().method() === "POST",
    );
    await create.click();
    const response = await created;
    assert.equal(response.status(), 202);
    jobId = (await response.json()).data.id;
    await page.screenshot({
      path: out + "/d16-select-sixteen.png",
      fullPage: true,
    });
    await ctx.close();
  } finally {
    await browser.close();
  }
  let readyPackage = false;
  for (let i = 0; i < 100; i++) {
    const status = await get("/api/learner/packages/" + jobId, learner);
    if (status.state === "succeeded") {
      readyPackage = true;
      break;
    }
    assert.ok(!["failed", "canceled"].includes(status.state));
    await pause(100);
  }
  assert.ok(readyPackage);
  const zip = await call("/api/learner/packages/" + jobId + "/download", {
    headers: { cookie: learner },
  });
  assert.equal(zip.status, 200);
  const zipBytes = Buffer.from(await zip.arrayBuffer());
  await writeFile(out + "/D16-selected-sixteen.zip", zipBytes);
  const { execFileSync } = await import("node:child_process"),
    manifest = JSON.parse(
      execFileSync(
        "/usr/bin/unzip",
        ["-p", out + "/D16-selected-sixteen.zip", "manifest.json"],
        { encoding: "utf8" },
      ),
    );
  assert.equal(manifest.files.length, 16);
  for (const f of manifest.files)
    assert.equal(
      sha(
        execFileSync("/usr/bin/unzip", [
          "-p",
          out + "/D16-selected-sixteen.zip",
          f.name,
        ]),
      ),
      f.sha256,
    );
  assert.equal(externalRequests, 0);
  await writeFile(
    out + "/receipt.json",
    JSON.stringify(
      {
        result: "PASS_LOCAL_TEACHING_HTTP_BROWSER",
        verificationId: process.env.LEARN_VERIFICATION_ID ?? null,
        checks: [
          "F0703-HTTP actual late PDF stays denied until saved V0 then explicit M04 release; exact original hash",
          "F0703-HTTP teacher handout remains private under fixed routes",
          "F0703-BROWSER two actual windows show source slides, isolated private notes and independent keyboard position",
          "F0703-SELECT seventeen actual D16 files require explicit bounded selection; real background ZIP/unzip sixteen originals",
        ],
        externalRequests,
        realCloudCalls: 0,
        realToolCalls: 0,
        teacherTrial: "NOT_RUN",
        package: { jobId, sha256: sha(zipBytes), files: manifest.files },
      },
      null,
      2,
    ) + "\n",
  );
  console.log("F0703-HTTP PASS_LOCAL_TEACHING_HTTP_BROWSER");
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
