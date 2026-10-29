import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

// Reuse the desktop's installed runtime. Never install a browser or contact a CDN.
export async function runReadingBrowser({
  origin,
  cookie,
  presenterPath,
  projectionPath,
  readingPath,
  entryPath,
  revokeTeacher,
}) {
  const require = createRequire(
    path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
    ),
  );
  const { chromium, expect } = require("playwright/test");
  const output = ".artifacts/reading-browser";
  await mkdir(output, { recursive: true });
  const receipt = {
    result: "FAIL",
    scope: "L1-F06-01",
    browser: "",
    checks: [],
    screenshots: [],
    externalServiceCalls: 0,
    mockedToolRequests: 0,
    viewports: [],
    errors: [],
  };
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  receipt.browser = browser.version();
  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      permissions: ["clipboard-read", "clipboard-write"],
      serviceWorkers: "block",
    });
    const split = cookie.indexOf("=");
    await context.addCookies([
      {
        name: cookie.slice(0, split),
        value: cookie.slice(split + 1),
        url: origin,
      },
    ]);
    await context.route("**/*", async (route) => {
      const url = route.request().url();
      if (url.startsWith(origin + "/")) return route.continue();
      if (url === "https://tools.example.invalid/editor") {
        receipt.mockedToolRequests++;
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: "<!doctype html><title>本地替身工具</title><h1>实际工具的本地替身</h1><p>未连接任何真实工具服务。</p>",
        });
      }
      receipt.errors.push("Blocked unexpected request: " + new URL(url).origin);
      return route.abort();
    });
    const mutations = [];
    context.on("request", (r) => {
      if (
        r.url().startsWith(origin + "/api/") &&
        !["GET", "HEAD"].includes(r.method())
      )
        mutations.push(new URL(r.url()).pathname);
    });
    context.on("page", (p) =>
      p.on("pageerror", (e) => receipt.errors.push(e.message)),
    );
    const teacher = await context.newPage();
    await teacher.goto(origin + presenterPath);
    const canvas = teacher.getByLabel("当前演示页", { exact: true });
    await expect(
      teacher.getByText("教师个人控制区", { exact: true }),
    ).toBeVisible();
    await expect(teacher.locator(".speaker-panel")).toContainText(
      "TEACHER_ONLY",
    );
    // Initial SSR may be visible before hydration; wait for an actual state change.
    await canvas.focus();
    await teacher.keyboard.press("End");
    await expect(teacher.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-2",
    );
    await teacher.keyboard.press("Home");
    await expect(teacher.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-1",
    );
    await teacher
      .getByRole("button", { name: "开始计时", exact: true })
      .click();
    await expect(
      teacher.getByRole("button", { name: "暂停计时", exact: true }),
    ).toBeVisible();
    await teacher.screenshot({
      path: output + "/presenter-1366.png",
      fullPage: true,
    });
    receipt.screenshots.push("presenter-1366.png");
    const popup = context.waitForEvent("page");
    await teacher.getByRole("link", { name: "打开独立投屏窗口" }).click();
    const projection = await popup;
    await projection.waitForURL(
      origin + projectionPath + "#sample-planning.slide-1",
    );
    await expect(
      projection.getByLabel("当前演示页", { exact: true }),
    ).toBeVisible();
    assert.equal(await projection.evaluate(() => window.opener), null);
    assert.doesNotMatch(
      await projection.content(),
      /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|BLOCKED_PROMPT|教师个人控制区/,
    );
    await projection.getByLabel("当前演示页", { exact: true }).focus();
    await projection.keyboard.press("PageDown");
    await expect(projection.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-2",
    );
    await teacher.bringToFront();
    await teacher.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(teacher.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-1",
    );
    receipt.checks.push(
      "separate noopener windows with independent stable page positions and private speaker notes",
    );
    await projection.bringToFront();
    await expect(projection.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-2",
    );
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ]) {
      await projection.setViewportSize(viewport);
      const bounds = await projection.locator(".slide-canvas").boundingBox();
      assert.ok(Math.abs(bounds.width / bounds.height - 16 / 9) < 0.01);
      assert.ok(bounds.y + bounds.height <= viewport.height);
      assert.ok(
        await projection.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const file = `projection-${viewport.width}.png`;
      await projection.screenshot({
        path: output + "/" + file,
        fullPage: true,
      });
      receipt.screenshots.push(file);
      receipt.viewports.push(viewport);
    }
    await projection.getByRole("button", { name: "全屏", exact: true }).click();
    await expect
      .poll(() => projection.evaluate(() => !!document.fullscreenElement))
      .toBe(true);
    await projection.keyboard.press("PageUp");
    await expect(projection.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-1",
    );
    await projection.keyboard.press("Space");
    await expect(projection.getByRole("combobox")).toHaveValue(
      "sample-planning.slide-2",
    );
    await projection.evaluate(() => document.exitFullscreen());
    receipt.checks.push(
      "keyboard End/Home/PageDown and actual fullscreen, 16:9 at 1366x768 and 1920x1080 without horizontal overflow",
    );
    await teacher.bringToFront();
    await expect(
      teacher.getByRole("link", { name: "讲义与实训定位" }),
    ).toBeVisible();
    const lecture = await context.newPage();
    await lecture.goto(
      origin +
        (await teacher
          .getByRole("link", { name: "讲义与实训定位" })
          .getAttribute("href")),
    );
    await expect(
      lecture.getByText("教师当前内容 · 讲义连续阅读", { exact: false }),
    ).toBeVisible();
    await expect(lecture.locator(".course-reader")).toContainText(
      "TEACHER_ONLY",
    );
    await expect(lecture.locator(".course-reader")).toContainText(
      "INTERNAL_ANSWER",
    );
    await lecture.screenshot({
      path: output + "/lecture-1366.png",
      fullPage: true,
    });
    receipt.screenshots.push("lecture-1366.png");
    await lecture.close();
    receipt.checks.push(
      "presenter lecture link opens current authorized continuous teacher reading with stable note anchor",
    );
    const learner = await context.newPage();
    await learner.setViewportSize({ width: 390, height: 844 });
    await learner.goto(origin + entryPath);
    const readingEntry = learner.getByRole("link", {
      name: "阅读本课目录、实训与项目续作",
    });
    assert.equal(await readingEntry.getAttribute("href"), readingPath);
    await readingEntry.click();
    await expect(
      learner.getByRole("heading", { name: "T01 · 实训指导" }),
    ).toBeVisible();
    await expect(learner.locator(".course-reader")).not.toContainText(
      "TEACHER_ONLY",
    );
    assert.ok(
      await learner.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await learner.getByRole("link", { name: "项目续作", exact: true }).click();
    await expect(
      learner.getByRole("heading", { name: "C01 · 资料核对续作" }),
    ).toBeVisible();
    await learner
      .getByRole("link", { name: "继续关联实训", exact: true })
      .click();
    const selfCheck = learner.getByRole("checkbox", {
      name: "个人自查：我已人工核对本步",
    });
    await selfCheck.check();
    await learner.getByRole("button", { name: "复制本步提示词" }).click();
    await expect(learner.getByText("已复制当前获准提示词。")).toBeVisible();
    const prompt = await learner
      .locator(".practice-prompt")
      .first()
      .textContent();
    assert.equal(
      await learner.evaluate(() => navigator.clipboard.readText()),
      prompt,
    );
    await learner.screenshot({
      path: output + "/learner-390.png",
      fullPage: true,
    });
    receipt.screenshots.push("learner-390.png");
    receipt.viewports.push({ width: 390, height: 844 });
    const toolTab = context.waitForEvent("page");
    await learner
      .getByRole("link", { name: "打开实际工具：合成实际工具入口" })
      .click();
    const tool = await toolTab;
    await expect(
      tool.getByRole("heading", { name: "实际工具的本地替身" }),
    ).toBeVisible();
    assert.equal(await tool.evaluate(() => window.opener), null);
    await tool.close();
    await learner.bringToFront();
    await learner.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(selfCheck).toBeChecked();
    await expect
      .poll(() => new URL(learner.url()).hash)
      .toBe("#sample-planning.step-1");
    await learner.reload();
    await expect(selfCheck).toBeChecked();
    const stored = await learner.evaluate(() => ({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }));
    assert.doesNotMatch(
      JSON.stringify(stored),
      /TEACHER_ONLY|INTERNAL_ANSWER|前提|仅依据|人工核对|SECOND_PUBLIC_SLIDE|smoke-input/,
    );
    await learner.getByRole("button", { name: "查看本课演示" }).click();
    await expect(
      learner.getByLabel("当前演示页", { exact: true }),
    ).toBeVisible();
    await learner
      .getByRole("button", { name: "返回目录", exact: true })
      .click();
    await expect(selfCheck).toBeChecked();
    assert.deepEqual(mutations, []);
    receipt.checks.push(
      "mobile directory/practice/project, exact approved prompt clipboard, mocked tool noopener return and reload resume, only IDs/digests/timer stored, zero business mutations",
    );
    await revokeTeacher();
    for (const page of [teacher, projection]) {
      await page.bringToFront();
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(page.getByLabel("当前演示页", { exact: true })).toHaveCount(
        0,
      );
      await expect
        .poll(async () =>
          /TEACHER_ONLY|INTERNAL_ANSWER/.test(
            await page.locator("body").innerText(),
          ),
        )
        .toBe(false);
    }
    receipt.checks.push(
      "live class-teacher revocation denies next API request and clears both windows on focus reauthorization",
    );
    assert.deepEqual(receipt.errors, []);
    receipt.result = "PASS_LOCAL_CHROMIUM_FIXTURE";
    console.log("F0601-BROWSER " + JSON.stringify(receipt));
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
}
