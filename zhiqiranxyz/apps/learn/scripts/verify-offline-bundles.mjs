import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  copyFile,
  rm,
  realpath,
} from "node:fs/promises";
import { homedir } from "node:os";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import path from "node:path";
const run = promisify(execFile),
  sha = (b) => createHash("sha256").update(b).digest("hex");
export async function verifyOfflineBundles(origin) {
  const { convertDocument, converterSandboxProfile } =
    await import("../.output/package-worker/document.mjs");
  const bundle = path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies",
    ),
    python = path.join(bundle, "python/bin/python3");
  const output = path.resolve(".artifacts/offline-acceptance");
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  assert.equal(
    (await fetch(origin + "/api/health")).status,
    200,
    "Local online control remains reachable",
  );
  const require = createRequire(path.join(bundle, "node/package.json")),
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
  const receipt = {
    result: "FAIL",
    networkBoundary:
      "Chromium offline plus native sandbox network deny; host connection unchanged",
    browser: browser.version(),
    onlineControlBefore: 200,
    offlineHealthFailures: 0,
    archives: [],
    externalServiceCalls: 0,
    notClaimed: [
      "entire website offline",
      "offline AI tools",
      "host WiFi unplugging",
      "real Word/browser/device matrix",
      "teaching or performance acceptance",
    ],
  };
  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      serviceWorkers: "block",
    });
    await context.setOffline(true);
    const probe = await context.newPage();
    await assert.rejects(
      probe.goto(origin + "/api/health"),
      /ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_FAILED/,
    );
    receipt.offlineHealthFailures++;
    for (const [group, role, source] of [
      [
        "complete",
        "learner",
        ".artifacts/generated-documents/learner-package.zip",
      ],
      [
        "complete",
        "teacher",
        ".artifacts/generated-documents/teacher-package.zip",
      ],
      [
        "http",
        "learner",
        ".artifacts/generated-documents-http/learner-package.zip",
      ],
      [
        "http",
        "teacher",
        ".artifacts/generated-documents-http/teacher-package.zip",
      ],
    ]) {
      const dir = await realpath(await mkdtemp("/private/tmp/learn-offline-"));
      try {
        const data = await readFile(source),
          profile = path.join(dir, "offline.sb");
        await writeFile(path.join(dir, "archive.zip"), data);
        await writeFile(profile, converterSandboxProfile(dir, bundle));
        const script = `import socket,json,zipfile,hashlib,re,io,sys\nfrom pathlib import Path\nfrom pypdf import PdfReader\nfrom docx import Document\nroot=Path(sys.argv[1]);role=sys.argv[2]\ntry:\n socket.create_connection(('127.0.0.1',3020),timeout=2).close();raise RuntimeError('OFFLINE_BOUNDARY_FAILED')\nexcept PermissionError as e: network={'result':'DENIED_BY_SANDBOX','errno':e.errno}\nz=zipfile.ZipFile(root/'archive.zip');assert z.testzip() is None;m=json.loads(z.read('manifest.json'));assert 1<=len(m['files'])<=16;assert set(z.namelist())==set([f['name'] for f in m['files']]+['manifest.json']);files=[];total=0\nfor f in m['files']:\n name=f['name'];assert re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}',name);b=z.read(name);total+=len(b);assert total<=64*1024*1024;assert len(b)==f['size'];assert hashlib.sha256(b).hexdigest()==f['sha256'];assert f['distribution']['audience']==role\n (root/name).write_bytes(b)\n if name.endswith('.pdf'):\n  doc=PdfReader(io.BytesIO(b));text='\\n'.join(p.extract_text() or '' for p in doc.pages);mime='application/pdf';edited=False\n elif name.endswith('.docx'):\n  doc=Document(io.BytesIO(b));text='\\n'.join(p.text for p in doc.paragraphs)+'\\n'+'\\n'.join(c.text for t in doc.tables for row in t.rows for c in row.cells);mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';edited=False\n  if doc.tables:\n   doc.tables[0].rows[1].cells[-1].text='离线续作检查';doc.save(root/'edit-check.docx');assert Document(root/'edit-check.docx').tables[0].rows[1].cells[-1].text=='离线续作检查';edited=True\n else: raise RuntimeError('UNEXPECTED_OFFLINE_FORMAT')\n if role=='learner':assert not any(v in text for v in ['TEACHER_ONLY_SENTINEL','INTERNAL_ANSWER_SENTINEL','STAGED_ANSWER_SENTINEL']);assert f['distribution']['classification']=='learner'\n else:assert f['distribution']['mayDistributeToLearner'] is False\n files.append({'name':name,'sha256':f['sha256'],'size':len(b),'mime':mime,'nativeTextReadable':True,'wordEditedOffline':edited,'distribution':f['distribution']})\nprint(json.dumps({'network':network,'files':files},ensure_ascii=False))`;
        await writeFile(path.join(dir, "open.py"), script);
        const opened = await run(
          "/usr/bin/sandbox-exec",
          ["-f", profile, python, path.join(dir, "open.py"), dir, role],
          {
            cwd: dir,
            env: {
              PATH: "/usr/bin:/bin",
              HOME: dir,
              TMPDIR: dir,
              LANG: "en_US.UTF-8",
            },
            timeout: 30000,
            maxBuffer: 1024 * 1024,
          },
        );
        const inspected = JSON.parse(opened.stdout);
        assert.equal(inspected.network.result, "DENIED_BY_SANDBOX");
        const destination = path.join(output, group + "-" + role);
        await mkdir(destination, { recursive: true });
        await writeFile(path.join(destination, "archive.zip"), data);
        const images = [];
        for (const file of inspected.files) {
          const bytes = await readFile(path.join(dir, file.name));
          await writeFile(path.join(destination, file.name), bytes);
          // Poppler / LibreOffice open the real extracted bytes in the same enforced
          // no-network native isolation used by the production converter.
          const rendered = await convertDocument({ bytes, mime: file.mime });
          assert.ok(rendered.pages.length > 0);
          file.renderedPages = rendered.pages.length;
          for (let n = 0; n < rendered.pages.length; n++) {
            const name = file.name + `-page-${n + 1}.png`;
            await writeFile(
              path.join(destination, name),
              rendered.pages[n].png,
            );
            images.push(name);
          }
        }
        const html =
          '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>离线备用包实际打开</title><style>body{font:18px system-ui;margin:24px;background:#eee}img{display:block;max-width:100%;height:auto}figure{margin:24px 0;background:white;padding:16px}h1{font-size:26px}</style><h1>' +
          group +
          " " +
          role +
          " 离线备用包</h1><p>只打开此前已获准下载的本地文件。离线文件不能远程撤回；联网后重新核对许可与当前清单。</p>" +
          images
            .map(
              (name) =>
                "<figure><figcaption>" +
                name +
                '</figcaption><img src="' +
                name +
                '" alt="实际文件渲染页"></figure>',
            )
            .join("") +
          "</html>";
        const viewer = path.join(destination, "open.html");
        await writeFile(viewer, html);
        const page = await context.newPage();
        await page.goto(pathToFileURL(viewer).href);
        await expect(page.locator("img")).toHaveCount(images.length);
        assert.equal(
          await page
            .locator("img")
            .evaluateAll((imgs) =>
              imgs.every((i) => i.complete && i.naturalWidth > 0),
            ),
          true,
        );
        const shot = group + "-" + role + ".png";
        await page.screenshot({
          path: path.join(output, shot),
          fullPage: true,
        });
        await assert.rejects(
          probe.goto(origin + "/api/health"),
          /ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_FAILED/,
        );
        receipt.offlineHealthFailures++;
        receipt.archives.push({
          group,
          role,
          source,
          sha256: sha(data),
          nativeNetwork: inspected.network,
          files: inspected.files,
          screenshot: shot,
          result: "PASS_OPENED_WITH_ENFORCED_NETWORK_OFF",
        });
        await page.close();
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
    assert.equal(receipt.offlineHealthFailures, 5);
    assert.equal((await fetch(origin + "/api/health")).status, 200);
    receipt.onlineControlAfter = 200;
    receipt.result = "PASS_ACTUAL_PROCESS_OFFLINE_BUNDLES";
    console.log("F0603-OFFLINE " + receipt.result);
  } catch (e) {
    receipt.failure = e.message;
    throw e;
  } finally {
    await writeFile(
      path.join(output, "receipt.json"),
      JSON.stringify(receipt, null, 2) + "\n",
    );
    await browser.close();
  }
}
