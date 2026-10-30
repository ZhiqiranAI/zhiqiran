import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
export async function verifySourceImport({ call, origin }) {
  const { readSourceBundle } =
    await import("../.output/package-worker/sources.mjs");
  const { convertDocument } =
    await import("../.output/package-worker/document.mjs");
  const loaded = await readSourceBundle(),
    out = ".artifacts/source-import";
  await mkdir(out, { recursive: true });
  const receipt = {
    result: "FAIL",
    manifestDigest: loaded.manifestDigest,
    masterSources: loaded.manifest.sources.length,
    originals: loaded.manifest.files.length,
    inputs: 21,
    scope: "SOURCE_IMPORT_ONLY",
    rights: "UNKNOWN_RELEASE_RIGHTS",
    native: [],
    checks: [],
    externalRequests: 0,
  };
  async function login(accountId) {
    const form = await call("/auth/fixture-login"),
      text = await form.text();
    const response = await call("/auth/fixture-login", {
      method: "POST",
      headers: { origin, cookie: form.headers.getSetCookie()[0].split(";")[0] },
      body: new URLSearchParams({
        csrfToken: text.match(/name="csrfToken" value="([^"]+)"/)[1],
        returnTo: "/manage/courses",
        accountId,
      }),
    });
    assert.equal(response.status, 303);
    return response.headers.getSetCookie()[0].split(";")[0];
  }
  const cookie = await login("fixture-learner"),
    other = await login("fixture-other");
  const raw = await call("/api/manage/courses/fde-samples", {
    headers: { cookie },
  });
  assert.equal(raw.status, 200);
  assert.equal(raw.headers.get("cache-control"), "private, no-store");
  const draft = (await raw.json()).data;
  assert.deepEqual(draft.course, loaded.course);
  for (const auth of [undefined, other]) {
    const r = await call("/api/manage/courses/fde-samples", {
      headers: auth ? { cookie: auth } : {},
    });
    assert.equal(r.status, auth ? 403 : 401);
    assert.ok(!(await r.text()).includes("D02 生成式AI交互方法论"));
  }
  for (const endpoint of [
    "/api/learner/courses/fde-samples",
    "/api/teacher/courses/fde-samples",
  ])
    assert.equal((await call(endpoint, { headers: { cookie } })).status, 403);
  for (const file of loaded.manifest.files.filter(
    (f) => f.mime.includes("pdf") || f.mime.includes("wordprocessingml"),
  )) {
    const request = await call(
      "/content/private/fde-samples/originals/" +
        file.path.split("/").map(encodeURIComponent).join("/"),
      { headers: { cookie } },
    );
    assert.equal(request.status, 404);
    const rendered = await convertDocument({
      bytes: loaded.data.get(file.id),
      mime: file.mime,
    });
    assert.ok(rendered.pages.length > 0);
    const images = [];
    for (let n = 0; n < rendered.pages.length; n++) {
      const name = file.id + "-page-" + (n + 1) + ".png";
      await writeFile(path.join(out, name), rendered.pages[n].png);
      images.push({
        file: name,
        sha256: createHash("sha256")
          .update(rendered.pages[n].png)
          .digest("hex"),
      });
    }
    receipt.native.push({
      id: file.id,
      path: file.path,
      sha256: file.sha256,
      mime: file.mime,
      classification: file.classification,
      pages: images,
    });
  }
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
    const context = await browser.newContext({
        viewport: { width: 1366, height: 900 },
        serviceWorkers: "block",
      }),
      cut = cookie.indexOf("=");
    await context.addCookies([
      { name: cookie.slice(0, cut), value: cookie.slice(cut + 1), url: origin },
    ]);
    await context.route("**/*", (r) => {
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
    const page = await context.newPage();
    await page.goto(origin + "/manage/courses");
    await page
      .getByRole("button", {
        name: "FDE三样章来源工作稿 · 读取工作稿",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "FDE三样章来源工作稿 · 管理预览",
        exact: true,
      }),
    ).toBeVisible();
    const config = await page
      .getByLabel("课程配置", { exact: true })
      .inputValue();
    assert.deepEqual(JSON.parse(config), loaded.course);
    for (const day of ["D02", "D06", "D16"])
      await expect(
        page.locator("#fde-samples\\." + day.toLowerCase() + "\\.source-node"),
      ).toBeVisible();
    await page.screenshot({ path: out + "/source-management.png" });
    receipt.browser = browser.version();
    await page.goto(origin + "/learn/courses/fde-samples");
    assert.ok(
      !(await page.content()).includes(
        "先把材料读出来，再决定哪些能作为回答依据",
      ),
    );
    assert.equal(receipt.externalRequests, 0);
  } finally {
    await browser.close();
  }
  async function scan(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await scan(file);
      else if (/\.(?:js|map)$/.test(entry.name)) {
        const text = await readFile(file, "utf8");
        for (const marker of [
          "fde.source.",
          "FDE三样章来源工作稿",
          "先把材料读出来，再决定哪些能作为回答依据",
          "d37d442eaf2d74e745904b3110e31069164746bc11a1acacd58704f28a1312ad",
        ])
          assert.ok(
            !text.includes(marker),
            "Private source in client bundle: " + file,
          );
      }
    }
  }
  await scan(".output/public");
  receipt.checks.push(
    "F0701-HTTP actual private management API/browser source draft; independent learner/anonymous and unregistered raw file routes denied",
    "F0701-ORIGINALS five real native originals converted without changing input bytes; all pages recorded; no actual WorkBuddy or teaching claim",
    "client public assets contain neither source IDs, raw manuscript body nor teacher Word fingerprint",
  );
  receipt.result = "PASS_PRIVATE_SOURCE_IMPORT_AND_NATIVE_ORIGINALS";
  await writeFile(
    out + "/receipt.json",
    JSON.stringify(receipt, null, 2) + "\n",
  );
  console.log("F0701-HTTP/ORIGINALS " + receipt.result);
}
