import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";

if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw new Error("ONLINE_READER_BROWSER_FIXTURE_ONLY");

const origin = "http://127.0.0.1:3020";
const catalog = "/courses/prompt-basics";
const [first, paid, third] = [
  "what-is-a-prompt",
  "model-demo",
  "rewrite-a-prompt",
].map((id) => catalog + "/lessons/prompt-basics." + id);
await mkdir(".artifacts", { recursive: true });
const directory = await mkdtemp(path.resolve(".artifacts/online-reader-"));
const require = createRequire(
  path.join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
  ),
);
const { chromium, expect } = require("playwright/test");
const server = spawn(process.execPath, [".output/server/index.mjs"], {
  env: {
    ...process.env,
    LEARN_MARKDOWN_READER: "1",
    LEARN_FIXTURE_DIRECTORY: path.join(directory, "db"),
    NODE_OPTIONS: process.env.NODE_OPTIONS + " --import=tsx",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "",
  browser;
for (const stream of [server.stdout, server.stderr])
  stream.on("data", (chunk) => {
    logs += chunk;
  });

try {
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null || attempt === 100)
      throw new Error("Learn server unavailable");
    try {
      if ((await fetch(origin + "/api/health")).ok) break;
    } catch {}
    await pause(100);
  }

  browser = await chromium.launch({
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
    ],
  });
  const guest = await browser.newContext({
    baseURL: origin,
    serviceWorkers: "block",
  });
  await guest.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
  const page = await guest.newPage();
  const requests = [];
  page.on("request", (request) =>
    requests.push(new URL(request.url()).pathname),
  );
  const html = async (relative, status = 200) => {
    const response = await guest.request.get(relative);
    assert.equal(response.status(), status);
    assert.match(response.headers()["cache-control"] ?? "", /no-store/);
    return response.text();
  };
  const assertNoPrivate = (body) => {
    for (const secret of [
      "PRIVATE_PAID_LESSON_FIXTURE",
      "PRIVATE_TEACHER_FIXTURE",
      "learn/prompt-basics",
      "objectKey",
    ])
      assert.ok(!body.includes(secret), `Unexpected content: ${secret}`);
  };

  const outline = await html(catalog);
  assert.match(outline, /提示词基础/);
  assert.doesNotMatch(outline, /用同一段会议记录运行原版与改写版/);
  assertNoPrivate(outline);
  await page.goto(catalog);
  await page.getByRole("link", { name: "什么是提示词" }).click();
  await expect(page.getByText(/只根据下面的会议记录列出待办/)).toBeVisible();
  await page.waitForLoadState("networkidle");
  const documentToken = await page.evaluate(() => {
    const token = crypto.randomUUID();
    document.documentElement.dataset.readerDocument = token;
    return token;
  });
  const next = page.getByRole("link", { name: /下一节.*用同一组输入比较输出/ });
  const hoverStart = requests.length;
  await next.hover();
  await page.waitForTimeout(175);
  assert.equal(
    requests.slice(hoverStart).filter(
      (p) =>
        p === paid || p.startsWith("/api" + paid) || p.includes("/_serverFn/"),
    ).length,
    0,
  );
  const navigationLoad = page.waitForResponse((response) =>
    new URL(response.url()).pathname.startsWith("/_serverFn/"),
  );
  await next.click();
  await expect(
    page.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.readerDocument), documentToken);
  const navigationResponse = await navigationLoad;
  assert.match(navigationResponse.headers()["cache-control"] ?? "", /no-store/);
  assertNoPrivate(await navigationResponse.text());
  assertNoPrivate(await html(paid));
  assertNoPrivate(await page.content());
  assertNoPrivate(await (await guest.request.get("/api" + paid)).text());
  const prefetch = await guest.request.get(paid, {
    headers: { "Sec-Purpose": "prefetch" },
  });
  assertNoPrivate(await prefetch.text());
  await page.waitForLoadState("networkidle");
  const loaderResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.startsWith("/_serverFn/"),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const reloaded = await loaderResponse;
  assert.match(reloaded.headers()["cache-control"] ?? "", /no-store/);
  assertNoPrivate(await reloaded.text());

  await page.getByRole("link", { name: /下一节.*改写一条提示词/ }).click();
  await expect(
    page.getByText(/用同一段会议记录运行原版与改写版/),
  ).toBeVisible();

  await page.goto(paid);
  await expect(
    page.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "登录查看课程权益" }).click();
  await page.getByLabel("合成账号").selectOption("fixture-other");
  await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
  await expect(page).toHaveURL(origin + paid);
  await expect(
    page.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "登录查看课程权益" }),
  ).toHaveCount(0);
  assertNoPrivate(await page.content());

  await guest.clearCookies();
  await page.goto(paid);
  await page.getByRole("link", { name: "登录查看课程权益" }).click();
  await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
  await expect(page).toHaveURL(origin + paid);
  await expect(
    page.getByRole("heading", { name: "教学前置尚未满足" }),
  ).toBeVisible();
  assertNoPrivate(await page.content());

  await guest.clearCookies();
  assert.match(
    await html(
      "/courses/prompt-basics-public/lessons/prompt-basics-public.what-is-a-prompt",
    ),
    /只根据下面的会议记录列出待办/,
  );
  assert.match(
    await html(
      "/courses/prompt-basics-paid/lessons/prompt-basics-paid.what-is-a-prompt",
    ),
    /本课节需开通课程/,
  );
  const draft = await html(
    "/courses/prompt-basics-draft/lessons/prompt-basics-draft.what-is-a-prompt",
    404,
  );
  assert.match(draft, /课节尚未正式发布/);
  assert.doesNotMatch(draft, /PRIVATE_DRAFT_TITLE|什么是提示词/);
  const withdrawn = await html(
    "/courses/prompt-basics-paid/lessons/prompt-basics-paid.retired",
    410,
  );
  assert.match(withdrawn, /内容已撤下/);
  assert.doesNotMatch(withdrawn, /用同一组输入比较输出/);

  const output = process.env.LEARN_FIRST_BATCH_EVIDENCE;
  if (output)
    await writeFile(
      path.join(output, "course-reader-browser.json"),
      JSON.stringify(
        {
          verificationId: process.env.LEARN_VERIFICATION_ID,
          result: "PASS_COURSE_READER_BROWSER_FIXTURE",
          scope: "fixture",
          checked: [
            "SSR and locked HTML/loader/prefetch",
            "same-document lesson navigation with fresh access check",
            "anonymous lesson text",
            "login return",
            "public, paid, draft and withdrawn",
          ],
        },
        null,
        2,
      ) + "\n",
    );
  console.log(
    "PASS online course SSR, locked HTML/loader/prefetch, anonymous lesson text, login return and publication states",
  );
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await Promise.race([
    new Promise((done) => server.once("close", done)),
    pause(3000),
  ]);
  if (server.exitCode === null && server.signalCode === null)
    server.kill("SIGKILL");
}
