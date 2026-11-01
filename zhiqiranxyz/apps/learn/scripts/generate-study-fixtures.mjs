// Offline synthetic functional samples. Not the ten-minute720p performance/teaching sample.
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const require = createRequire(
    path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
    ),
  ),
  { chromium } = require("playwright");
const folder = fileURLToPath(
  new URL("../content/fixtures/study-media", import.meta.url),
);
mkdirSync(folder, { recursive: true });
function vint(bytes, pos, id = false) {
  const first = bytes[pos];
  let len = 1;
  while (len <= 8 && !(first & (1 << (8 - len)))) len++;
  if (len > 8) throw Error("EBML");
  let value = id ? BigInt(first) : BigInt(first & ((1 << (8 - len)) - 1));
  for (let i = 1; i < len; i++) value = (value << 8n) | BigInt(bytes[pos + i]);
  return { len, value };
}
function size(n) {
  for (let len = 1; len <= 8; len++)
    if (BigInt(n) < (1n << BigInt(7 * len)) - 1n) {
      let v = BigInt(n) | (1n << BigInt(7 * len)),
        b = Buffer.alloc(len);
      for (let i = len - 1; i >= 0; i--) {
        b[i] = Number(v & 255n);
        v >>= 8n;
      }
      return b;
    }
  throw Error("EBML_SIZE");
}
function duration(bytes) {
  let p = 0;
  while (p < bytes.length) {
    const tag = vint(bytes, p, true),
      sz = vint(bytes, p + tag.len);
    const start = p + tag.len + sz.len;
    if (tag.value === 0x18538067n) {
      p = start;
      continue;
    }
    if (tag.value === 0x1549a966n) {
      const end = start + Number(sz.value),
        body = bytes.subarray(start, end),
        d = Buffer.alloc(11);
      d.set([0x44, 0x89, 0x88]);
      d.writeDoubleBE(2000, 3);
      return Buffer.concat([
        bytes.subarray(0, p + tag.len),
        size(body.length + d.length),
        body,
        d,
        bytes.subarray(end),
      ]);
    }
    p = start + Number(sz.value);
  }
  throw Error("WEBM_INFO_MISSING");
}
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.route("**/*", (r) => r.abort());
const files = [];
try {
  for (let i = 1; i <= 2; i++) {
    const data = await page.evaluate(async (i) => {
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = 270;
      const ctx = c.getContext("2d"),
        stream = c.captureStream(10),
        recorder = new MediaRecorder(stream, {
          mimeType: "video/webm;codecs=vp8",
        }),
        chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const done = new Promise((resolve) => (recorder.onstop = resolve));
      recorder.start();
      for (let frame = 0; frame < 20; frame++) {
        ctx.fillStyle = i === 1 ? "#164d63" : "#366345";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "#fff";
        ctx.font = "24px sans-serif";
        ctx.fillText("Local controlled sample " + i, 30, 90);
        ctx.fillText("Frame " + frame + " / 20", 30, 150);
        await new Promise((r) => setTimeout(r, 100));
      }
      recorder.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      return {
        bytes: Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())),
        poster: c.toDataURL("image/png").split(",")[1],
      };
    }, i);
    const bytes = duration(Buffer.from(data.bytes)),
      name = "segment-" + i + ".webm";
    writeFileSync(path.join(folder, name), bytes);
    files.push({
      file: name,
      mime: "video/webm",
      durationMs: 2000,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      size: bytes.length,
    });
    if (i === 1) {
      const png = Buffer.from(data.poster, "base64");
      writeFileSync(path.join(folder, "poster.png"), png);
      files.push({
        file: "poster.png",
        mime: "image/png",
        durationMs: null,
        sha256: createHash("sha256").update(png).digest("hex"),
        size: png.length,
      });
    }
    const caption = Buffer.from(
      "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n受控片段" +
        i +
        "：核对输入、操作与结果。\n",
    );
    const cap = "caption-" + i + ".vtt";
    writeFileSync(path.join(folder, cap), caption);
    files.push({
      file: cap,
      mime: "text/vtt",
      durationMs: null,
      sha256: createHash("sha256").update(caption).digest("hex"),
      size: caption.length,
    });
  }
  writeFileSync(
    path.join(folder, "manifest.json"),
    JSON.stringify(
      {
        scope:
          "synthetic four-second functional clip only; performance/teaching NOT_RUN",
        producer:
          "Chromium MediaRecorder over locally generated2D canvas; own captions/poster",
        realCloudCalls: 0,
        files,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    JSON.stringify({ result: "GENERATED_LOCAL_MEDIA", files: files.length }),
  );
} finally {
  await browser.close();
}
