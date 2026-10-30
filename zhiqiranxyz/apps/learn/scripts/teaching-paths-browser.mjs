import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
const forbidden =
  /TEACHER_ONLY_SENTINEL|INTERNAL_ANSWER_SENTINEL|STAGED_ANSWER_SENTINEL|BLOCKED_PROMPT_SENTINEL|BLOCKED_STEP_ACTION_SENTINEL/;
export async function verifyTeachingPaths({
  call,
  origin,
  scope,
  flowA,
  flowB,
}) {
  const output = ".artifacts/teaching-paths";
  await mkdir(output, { recursive: true });
  const receipt = {
    result: "FAIL",
    checks: [],
    responses: [],
    browser: "",
    externalRequests: 0,
    errors: [],
  };
  const cookie = scope.cookie,
    csrf = scope.csrf;
  const get = async (url, actor = cookie) => {
    const r = await call(url, { headers: { cookie: actor } });
    assert.equal(r.status, 200);
    return (await r.json()).data;
  };
  const post = async (url, body) => {
    const r = await call(url, {
      method: "POST",
      headers: {
        cookie,
        origin,
        "content-type": "application/json",
        "x-csrf-token": csrf,
      },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, 200, await r.clone().text());
    return (await r.json()).data;
  };
  const people = async (body) => {
    const s = (await get("/api/manage/classes")).subjects.find(
      (s) => s.id === "sample-planning",
    );
    return post("/api/manage/classes", {
      subjectId: s.id,
      expectedRevision: s.revision,
      ...body,
    });
  };
  // Explicitly provision a separate learner-only identity through real fixture APIs.
  await people({
    action: "member",
    classId: "smoke-class-2",
    userId: "fixture-other",
    active: true,
    accessUntil: "2098-01-01T00:00:00Z",
  });
  const publication = "/api/manage/courses/sample-planning/publication",
    state = await get(publication),
    draft = await get("/api/manage/courses/sample-planning");
  const plan = structuredClone(scope.plan);
  plan.trialUsers.push({ userId: "fixture-other", surface: "learner" });
  const prepared = await post(publication, {
    action: "prepare",
    expectedDraftDigest: draft.draftDigest,
    expectedCurrentDigest: state.currentDigest,
    plan,
  });
  assert.equal(
    (
      await call(
        publication +
          "?" +
          new URLSearchParams({ ...prepared, view: "management" }),
        { headers: { cookie } },
      )
    ).status,
    200,
  );
  for (const kind of ["content", "safety"])
    await post(publication, {
      action: "review",
      ...prepared,
      kind,
      approved: true,
      evidence: "LOCAL_F0603_EXPLICIT_LEARNER_ONLY_AUDIENCE",
    });
  const candidate = (await get(publication)).candidates.find(
    (c) => c.id === prepared.candidateId,
  );
  await post(publication, {
    action: "publish",
    ...prepared,
    publishNonce: candidate.publishNonce,
    expectedDraftDigest: candidate.draftDigest,
    expectedCurrentDigest: candidate.baseDigest,
    expectedReviewRevision: candidate.reviewRevision,
  });
  const classApi = "/api/teacher/classes/smoke-class-2/classroom";
  let classroom = await get(classApi);
  await post(classApi, {
    action: "open_initial",
    sessionId: flowB,
    requestId: randomUUID(),
    expectedRevision: classroom.revision,
    expectedPolicy: classroom.policyFingerprint,
  });
  classroom = await get(classApi);
  await post(classApi, {
    action: "revoke_stage",
    stageKey: "practice",
    sessionId: flowB,
    requestId: randomUUID(),
    expectedRevision: classroom.revision,
    expectedPolicy: classroom.policyFingerprint,
  });
  const form = await call("/auth/fixture-login"),
    html = await form.text();
  const login = await call("/auth/fixture-login", {
    method: "POST",
    headers: { origin, cookie: form.headers.getSetCookie()[0].split(";")[0] },
    body: new URLSearchParams({
      csrfToken: html.match(/name="csrfToken" value="([^"]+)"/)[1],
      returnTo: "/workspace",
      accountId: "fixture-other",
    }),
  });
  assert.equal(login.status, 303);
  const learnerCookie = login.headers.getSetCookie()[0].split(";")[0];
  const classes = await get("/api/learner/classes", learnerCookie),
    enrollment = classes.learner.find(
      (c) => c.id === "smoke-class-2",
    ).enrollmentId;
  const context = {
    kind: "cohort",
    classId: "smoke-class-2",
    teachingSessionId: flowB,
    enrollmentId: enrollment,
  };
  const readingPath =
      "/learn/courses/sample-planning?" +
      new URLSearchParams({ context: JSON.stringify(context) }),
    teacherPath = "/teach/courses/sample-planning",
    projectionPath = `/present/classes/smoke-class/sessions/${flowA}`,
    presenterPath = `/teach/classes/smoke-class/sessions/${flowA}/presenter`;
  const teacherFile = scope.generated.find((d) => d.audience === "teacher"),
    reviews = "/api/manage/courses/sample-planning/file-reviews";
  const thumbnail = `${reviews}/${teacherFile.reviewId}/pages/1`;
  const download = (role, d, ctx) =>
    `/api/${role}/assets/${d.assetId}/download?` +
    new URLSearchParams({
      bindingId: d.bindingId,
      context: JSON.stringify(ctx),
    });
  const teacherDownload = download("teacher", teacherFile, {}),
    learnerTeacherDownload = download("learner", teacherFile, context);
  // SSR and direct routes, including a genuine image/preload request, use the same actor.
  const learnerSSR = await call(readingPath, {
    headers: { cookie: learnerCookie },
  });
  assert.equal(learnerSSR.status, 200);
  assert.equal(learnerSSR.headers.get("cache-control"), "private, no-store");
  assert.doesNotMatch(await learnerSSR.text(), forbidden);
  for (const url of [
    "/api/teacher/courses/sample-planning",
    `/api/presenter/classes/smoke-class/sessions/${flowA}`,
    `/api/projection/classes/smoke-class/sessions/${flowA}`,
    thumbnail,
    teacherDownload,
    learnerTeacherDownload,
  ]) {
    const r = await call(url, {
      headers: {
        cookie: learnerCookie,
        Purpose: "prefetch",
        "If-None-Match": "*",
        Accept: "image/png",
      },
    });
    assert.equal(r.status, 403, url);
    assert.doesNotMatch(await r.text(), forbidden);
    const anonymous = await call(url);
    assert.equal(anonymous.status, 401, url);
  }
  for (const pkg of scope.packages) {
    for (const method of ["GET", "HEAD"]) {
      const r = await call(pkg.url, {
        method,
        headers: { cookie: learnerCookie, Range: "bytes=0-3" },
      });
      assert.equal(r.status, 403);
    }
  }
  for (const url of [
    teacherPath,
    presenterPath,
    projectionPath,
    "/manage/courses/sample-planning/file-reviews",
  ]) {
    const r = await call(url, { headers: { cookie: learnerCookie } });
    assert.ok(r.status >= 400);
    assert.doesNotMatch(await r.text(), forbidden);
  }
  receipt.checks.push(
    "F0603-DIRECT learner-only and anonymous body/presenter/projection/preview/raw download/conditional-prefetch paths fail closed; learner SSR/hydration contains no private body",
  );
  const require = createRequire(
    path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
    ),
  );
  const { chromium, expect } = require("playwright/test"),
    browser = await chromium.launch({
      headless: true,
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    });
  receipt.browser = browser.version();
  try {
    async function surface(auth) {
      const c = await browser.newContext({
        permissions: ["clipboard-read", "clipboard-write"],
        serviceWorkers: "block",
        viewport: { width: 1366, height: 768 },
      });
      const cut = auth.indexOf("=");
      await c.addCookies([
        { name: auth.slice(0, cut), value: auth.slice(cut + 1), url: origin },
      ]);
      await c.route("**/*", (r) => {
        if (
          r
            .request()
            .url()
            .startsWith(origin + "/")
        )
          return r.continue();
        receipt.externalRequests++;
        return r.abort();
      });
      return c;
    }
    const learner = await surface(learnerCookie),
      teacher = await surface(cookie),
      checks = [];
    learner.on("response", (r) => {
      checks.push(
        (async () => {
          const type = r.headers()["content-type"] ?? "";
          if (!/text|json|javascript/.test(type)) return;
          const text = await r.text().catch(() => "");
          assert.doesNotMatch(text, forbidden, new URL(r.url()).pathname);
          receipt.responses.push({
            role: "learner",
            path: new URL(r.url()).pathname,
            status: r.status(),
            sha256: createHash("sha256").update(text).digest("hex"),
          });
        })(),
      );
    });
    const page = await learner.newPage();
    await page.goto(origin + readingPath);
    await expect(
      page.getByRole("button", { name: "查看本课演示" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "查看本课演示" }).click();
    await expect(page.getByLabel("当前演示页", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "返回目录", exact: true }).click();
    // Forced preloading is adversarial input, not a source of role authority.
    await page.evaluate(async () => {
      try {
        await window.__TSR_ROUTER__.preloadRoute({
          to: "/teach/courses/$subjectId",
          params: { subjectId: "sample-planning" },
        });
      } catch {}
    });
    const cached = await page.evaluate(() =>
      JSON.stringify(window.__TSR_ROUTER__.stores.cachedMatches.get()),
    );
    assert.doesNotMatch(cached, forbidden);
    await page.locator("main").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+A" : "Control+A",
    );
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+C" : "Control+C",
    );
    assert.doesNotMatch(
      await page.evaluate(() => navigator.clipboard.readText()),
      forbidden,
    );
    await page.getByRole("button", { name: "复制本步提示词" }).click();
    await expect(page.getByText("已复制当前获准提示词。")).toBeVisible();
    const prompt = await page.locator(".practice-prompt").first().textContent();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      prompt,
    );
    assert.doesNotMatch(prompt, forbidden);
    const imageError = await page.evaluate(
      async (url) =>
        new Promise((resolve) => {
          const image = new Image();
          image.alt = "越权缩略图反例";
          image.onload = () => resolve(false);
          image.onerror = () => resolve(true);
          image.src = url;
          document.body.append(image);
        }),
      origin + thumbnail,
    );
    assert.equal(imageError, true);
    await page
      .locator('img[alt="越权缩略图反例"]')
      .evaluate((el) => el.remove());
    await page.screenshot({
      path: output + "/learner-safe-copy.png",
      fullPage: true,
    });
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
    receipt.checks.push(
      "F0603-COPY/PREFETCH/THUMBNAIL actual hydrated learner selection and clipboard, forced teacher preload and forged img never expose private data; no CacheStorage",
    );
    const serverFunctions = new Map(),
      speaker = await teacher.newPage();
    speaker.on("request", (r) => {
      if (r.method() === "GET" && r.url().includes("/_serverFn/"))
        serverFunctions.set(r.url(), r.headers());
    });
    await speaker.goto(origin + teacherPath);
    await expect(speaker.locator(".course-reader")).toContainText(
      "TEACHER_ONLY_SENTINEL",
    );
    await speaker.evaluate(() => window.__TSR_ROUTER__.invalidate());
    await speaker.evaluate(
      async (search) =>
        window.__TSR_ROUTER__.navigate({
          to: "/learn/courses/$subjectId",
          params: { subjectId: "sample-planning" },
          search,
        }),
      { context: scope.context },
    );
    await expect(
      speaker.getByRole("button", { name: "查看本课演示" }),
    ).toBeVisible();
    await expect
      .poll(async () =>
        JSON.stringify(
          await speaker.evaluate(() =>
            window.__TSR_ROUTER__.stores.cachedMatches.get(),
          ),
        ).includes("TEACHER_ONLY_SENTINEL"),
      )
      .toBe(false);
    assert.doesNotMatch(await speaker.content(), forbidden);
    assert.doesNotMatch(
      await speaker.evaluate(() =>
        JSON.stringify({ ...localStorage, ...sessionStorage }),
      ),
      forbidden,
    );
    assert.ok(
      serverFunctions.size > 0,
      "Actual server function requests must be observed",
    );
    for (const [url, headers] of [...serverFunctions]) {
      const safeHeaders = Object.fromEntries(
        Object.entries(headers).filter(
          ([k]) =>
            k === "accept" || k.startsWith("x-tss") || k.startsWith("x-tsr"),
        ),
      );
      Object.assign(safeHeaders, { origin, "sec-fetch-site": "same-origin" });
      const authorized = await teacher.request.get(url, {
        headers: safeHeaders,
      });
      const control = await authorized.text();
      if (!forbidden.test(control)) {
        receipt.responses.push({
          role: "serverFn-control-no-private",
          path: new URL(url).pathname,
          status: authorized.status(),
          sha256: createHash("sha256").update(control).digest("hex"),
        });
        serverFunctions.delete(url);
        continue;
      }
      const r = await learner.request.get(url, { headers: safeHeaders }),
        body = await r.text();
      assert.doesNotMatch(body, forbidden);
      assert.match(body, /ACCESS_DENIED|AUTH_REQUIRED/);
      receipt.responses.push({
        role: "learner-serverFn-replay",
        path: new URL(url).pathname,
        status: r.status(),
      });
    }
    assert.ok(
      serverFunctions.size > 0,
      "At least one real authorized private serverFn was replayed",
    );
    receipt.checks.push(
      "F0603-CACHE actual teacher-to-learner client navigation discards inactive private loader data; actual captured teacher serverFn URLs replayed with learner cookie disclose no body",
    );
    const projector = await teacher.newPage();
    await projector.goto(origin + projectionPath);
    await expect(
      projector.getByLabel("当前演示页", { exact: true }),
    ).toBeVisible();
    assert.doesNotMatch(await projector.content(), forbidden);
    const manager = await teacher.newPage();
    await manager.goto(origin + "/manage/courses/sample-planning/file-reviews");
    await manager
      .getByRole("button", {
        name: "查看本次页面 " + teacherFile.assetId,
        exact: true,
      })
      .click();
    await expect(manager.getByAltText("审阅第 1 页")).toBeVisible();
    await expect
      .poll(() =>
        manager.getByAltText("审阅第 1 页").evaluate((i) => i.naturalWidth),
      )
      .toBeGreaterThan(0);
    await manager.screenshot({
      path: output + "/authorized-thumbnail.png",
      fullPage: true,
    });
    await speaker.goto(origin + teacherPath);
    await expect(speaker.locator(".course-reader")).toContainText(
      "TEACHER_ONLY_SENTINEL",
    );
    await people({
      action: "duty",
      userId: "fixture-learner",
      duty: "teacher",
      active: false,
      accessUntil: "2098-01-01T00:00:00Z",
    });
    assert.equal(
      (
        await call("/api/teacher/courses/sample-planning", {
          headers: { cookie },
        })
      ).status,
      403,
    );
    assert.equal(
      (await call(teacherDownload, { method: "HEAD", headers: { cookie } }))
        .status,
      403,
    );
    for (const p of [speaker, projector]) {
      await p.bringToFront();
      await p.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect
        .poll(async () => forbidden.test(await p.locator("body").innerText()))
        .toBe(false);
    }
    await expect(
      speaker.getByRole("heading", { name: "暂时无法读取页面" }),
    ).toBeVisible();
    assert.doesNotMatch(
      await speaker.evaluate(() =>
        JSON.stringify({
          matches: window.__TSR_ROUTER__.state.matches,
          cached: window.__TSR_ROUTER__.stores.cachedMatches.get(),
        }),
      ),
      forbidden,
      "Failed teacher loader must discard old private data",
    );
    // File review capability remains independent of teacher reading duties.
    assert.equal((await call(thumbnail, { headers: { cookie } })).status, 200);
    const logout = await call("/api/auth/logout", {
      method: "POST",
      headers: { cookie, origin },
      body: new URLSearchParams({ csrfToken: csrf }),
    });
    assert.equal(logout.status, 303);
    // Actual storage broadcast between windows rechecks the central authority.
    await manager.evaluate(() =>
      localStorage.setItem(
        "zhiqiranxyz.auth.frontchannel-logout",
        String(Date.now()),
      ),
    );
    for (const p of [speaker, manager]) {
      await p.bringToFront();
      await p.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect
        .poll(async () => forbidden.test(await p.locator("body").innerText()))
        .toBe(false);
      await expect(p.locator('img[src*="/pages/"]')).toHaveCount(0);
    }
    await speaker.goBack().catch(() => {});
    await expect
      .poll(async () => forbidden.test(await speaker.content()))
      .toBe(false);
    for (const url of [thumbnail, teacherDownload, ...serverFunctions.keys()]) {
      const target = new URL(url, origin);
      const r = await call(target.pathname + target.search, {
        headers: {
          cookie,
          "If-None-Match": "*",
          origin,
          "sec-fetch-site": "same-origin",
          ...(url.includes("/_serverFn/") ? { "x-tsr-serverFn": "true" } : {}),
        },
      });
      assert.doesNotMatch(await r.text(), forbidden);
      if (!url.includes("/_serverFn/")) assert.equal(r.status, 401);
    }
    assert.equal(
      (
        await call(
          "/api/learner/courses/sample-planning?" +
            new URLSearchParams({ context: JSON.stringify(context) }),
          { headers: { cookie: learnerCookie } },
        )
      ).status,
      200,
    );
    await speaker.goto(
      origin +
        "/auth/fixture-login?returnTo=" +
        encodeURIComponent(readingPath),
    );
    await speaker
      .locator('select[name="accountId"]')
      .selectOption("fixture-other");
    await speaker.getByRole("button", { name: "使用本地学习账号登录" }).click();
    await expect(
      speaker.getByRole("button", { name: "查看本课演示" }),
    ).toBeVisible();
    assert.doesNotMatch(await speaker.content(), forbidden);
    await speaker.goto(origin + teacherPath);
    assert.doesNotMatch(await speaker.content(), forbidden);
    receipt.checks.push(
      "F0603-ACCOUNT actual fixture login switches the same browser to learner-only identity; previous teacher route stays closed",
    );
    await speaker.screenshot({
      path: output + "/logged-out-view.png",
      fullPage: true,
    });
    await Promise.all(checks);
    assert.equal(receipt.externalRequests, 0);
    receipt.checks.push(
      "F0603-REVOKE course teacher revocation clears lecture/projection; reviewer capability stays distinct; central logout/storage broadcast/history return remove handout and thumbnail, old conditional byte links fail while independent learner remains valid",
    );
    receipt.result = "PASS_COMPLETE_LOCAL_PERMISSION_PATHS";
  } catch (e) {
    receipt.failure = e.message;
    throw e;
  } finally {
    await writeFile(
      output + "/receipt.json",
      JSON.stringify(receipt, null, 2) + "\n",
    );
    await browser.close();
  }
  console.log("F0603-BROWSER PASS_COMPLETE_LOCAL_PERMISSION_PATHS");
}
