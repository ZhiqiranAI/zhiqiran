import { createServer } from "node:http";
import { once } from "node:events";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { writeFile } from "node:fs/promises";
const require = createRequire(homedir() + "/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json");
const { chromium } = require("playwright/test");
const results = [];
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (req.url === "/private") res.setHeader("Cache-Control", "private, no-store");
  if (req.url === "/rotate") res.setHeader("Set-Cookie", "rv_local=rotated; HttpOnly; Path=/");
  res.end("<!doctype html><title>Local BFCache control</title><main>Local control</main>");
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({
    channel: "chromium", headless: true,
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
    args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  for (const test of [
    { name: "public", target: "/public", rotate: false },
    { name: "private-no-store", target: "/private", rotate: false },
    { name: "private-no-store-cookie-change", target: "/private", rotate: true },
  ]) {
    const ctx = await browser.newContext({ serviceWorkers: "block" });
    try {
      await ctx.addInitScript(() => {
        window.__shows = [];
        window.addEventListener("pageshow", (event) => window.__shows.push(event.persisted));
      });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Page.enable");
      const reasons = [];
      cdp.on("Page.backForwardCacheNotUsed", ({ notRestoredExplanations }) => {
        reasons.push(...notRestoredExplanations.map(({ reason }) => reason));
      });
      await page.goto(origin + test.target);
      await page.waitForFunction(() => window.__shows.length > 0);
      await page.goto(origin + "/other");
      if (test.rotate) {
        const rotate = await ctx.newPage();
        await rotate.goto(origin + "/rotate");
        await rotate.close();
      }
      const returned = await page.goBack({ waitUntil: "commit" });
      await page.waitForFunction(() => window.__shows?.length > 0);
      results.push({ ...test, persisted: await page.evaluate(() => window.__shows.at(-1)), httpResponse: returned?.status() ?? null, reasons });
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser?.close();
  const version = browser?.version();
  const closed = once(server, "close");
  server.close();
  await closed;
  await writeFile(process.argv[2], JSON.stringify({ version, channel: "chromium", results, cleanup: "PASS" }, null, 2) + "\n");
}
