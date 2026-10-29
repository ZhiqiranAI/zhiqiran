import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdtemp,
  writeFile,
  readFile,
  readdir,
  rm,
  mkdir,
  realpath,
  stat,
} from "node:fs/promises";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { DataError } from "./platform/database.server";
const run = promisify(execFile);
export const PDF = "application/pdf",
  DOCX =
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export type PreviewPage = { png: Buffer; width: number; height: number };
export type PreviewOutput = { pages: PreviewPage[]; converter: string };
export type PreviewInput = { bytes: Buffer; mime: string };
const fail = () => {
  throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
};
// ZIP central/local headers are checked before decompression or LibreOffice.
export function validateDocx(bytes: Buffer) {
  if (bytes.length > 5 * 1024 * 1024 || bytes.length < 22) fail();
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (bytes.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (
    eocd < 0 ||
    eocd + 22 + bytes.readUInt16LE(eocd + 20) !== bytes.length ||
    bytes.readUInt16LE(eocd + 4) !== 0 ||
    bytes.readUInt16LE(eocd + 6) !== 0
  )
    fail();
  const count = bytes.readUInt16LE(eocd + 10),
    offset = bytes.readUInt32LE(eocd + 16),
    size = bytes.readUInt32LE(eocd + 12);
  if (
    count < 3 ||
    count > 2000 ||
    offset + size !== eocd ||
    count !== bytes.readUInt16LE(eocd + 8)
  )
    fail();
  let cursor = offset,
    total = 0;
  const names = new Set<string>();
  let document = false,
    types = false;
  const text = new TextDecoder("utf-8", { fatal: true });
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > eocd || bytes.readUInt32LE(cursor) !== 0x02014b50) fail();
    const flags = bytes.readUInt16LE(cursor + 8),
      method = bytes.readUInt16LE(cursor + 10),
      packed = bytes.readUInt32LE(cursor + 20),
      unpacked = bytes.readUInt32LE(cursor + 24),
      len = bytes.readUInt16LE(cursor + 28),
      extra = bytes.readUInt16LE(cursor + 30),
      comment = bytes.readUInt16LE(cursor + 32),
      local = bytes.readUInt32LE(cursor + 42);
    if (
      cursor + 46 + len + extra + comment > eocd ||
      flags & 1 ||
      ![0, 8].includes(method) ||
      unpacked > 20 * 1024 * 1024 ||
      unpacked > Math.max(1, packed) * 100
    )
      fail();
    const name = text.decode(bytes.subarray(cursor + 46, cursor + 46 + len));
    if (
      names.has(name) ||
      name.startsWith("/") ||
      name.includes("\\") ||
      name.split("/").includes("..") ||
      !/\.(?:xml|rels|png|jpe?g)$/i.test(name) ||
      /embeddings|activeX|vbaProject|macros/i.test(name)
    )
      fail();
    names.add(name);
    total += unpacked;
    if (
      total > 20 * 1024 * 1024 ||
      local + 30 > offset ||
      bytes.readUInt32LE(local) !== 0x04034b50
    )
      fail();
    const ll = bytes.readUInt16LE(local + 26),
      le = bytes.readUInt16LE(local + 28),
      start = local + 30 + ll + le;
    if (
      bytes.readUInt16LE(local + 8) !== method ||
      text.decode(bytes.subarray(local + 30, local + 30 + ll)) !== name ||
      start + packed > offset
    )
      fail();
    const data =
      method === 0
        ? bytes.subarray(start, start + packed)
        : inflateRawSync(bytes.subarray(start, start + packed), {
            maxOutputLength: 20 * 1024 * 1024,
          });
    if (data.length !== unpacked) fail();
    if (/\.(?:xml|rels)$/i.test(name)) {
      const xml = text.decode(data);
      if (
        xml.includes("\u0000") ||
        /<!DOCTYPE|<!ENTITY|DDEAUTO|INCLUDETEXT|INCLUDEPICTURE|altChunk|macroEnabled/i.test(
          xml,
        )
      )
        fail();
      const decoded = xml
        .replace(/&#x([a-f0-9]+);/gi, (_, n) =>
          String.fromCodePoint(parseInt(n, 16)),
        )
        .replace(/&#([0-9]+);/g, (_, n) => String.fromCodePoint(Number(n)));
      if (
        /TargetMode\s*=\s*["']External["']/i.test(decoded) ||
        /<(?:\w+:)?fldSimple\b/i.test(decoded)
      )
        fail();
    }
    document ||= name === "word/document.xml";
    types ||= name === "[Content_Types].xml";
    cursor += 46 + len + extra + comment;
  }
  if (cursor !== eocd || !document || !types) fail();
}
export function pngPage(png: Buffer): PreviewPage {
  if (
    png.length < 33 ||
    !png.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ||
    png.toString("ascii", 12, 16) !== "IHDR"
  )
    return fail();
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  if (
    width < 1 ||
    height < 1 ||
    width > 1600 ||
    height > 1600 ||
    png.length > 8 * 1024 * 1024
  )
    return fail();
  return { png, width, height };
}
export function converterSandboxProfile(dir: string, bundle: string) {
  const allowed = [
    "/System",
    "/usr",
    "/bin",
    "/sbin",
    "/Library/Fonts",
    bundle,
    dir,
  ]
    .map((p) => `(subpath ${JSON.stringify(p)})`)
    .join(" ");
  return `(version 1)(allow default)(deny network*)(deny file-read-data (subpath "/Users") (subpath "/Volumes") (subpath "/private") (subpath "/tmp"))(allow file-read-data ${allowed} (subpath "/private/etc") (subpath "/private/var/db/dyld"))(deny file-write*)(allow file-write* (subpath ${JSON.stringify(dir)}) (literal "/dev/null"))`;
}
export async function convertDocument(
  input: PreviewInput,
): Promise<PreviewOutput> {
  if (
    ![PDF, DOCX].includes(input.mime) ||
    input.bytes.length > 5 * 1024 * 1024 ||
    !input.bytes.length
  )
    throw new DataError("DOCUMENT_UNSUPPORTED");
  if (input.mime === DOCX) {
    try {
      validateDocx(input.bytes);
    } catch {
      return fail();
    }
  } else if (input.bytes.toString("ascii", 0, 5) !== "%PDF-") return fail();
  if (process.platform !== "darwin")
    throw new DataError("CONVERTER_NOT_CONFIGURED");
  const bundle = path.join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies",
  );
  const tools = {
    python: path.join(bundle, "python/bin/python3"),
    info: path.join(bundle, "native/poppler/bin/pdfinfo"),
    raster: path.join(bundle, "native/poppler/bin/pdftoppm"),
    office: path.join(
      bundle,
      "native/libreoffice-headless/libreoffice/LibreOfficeDev.app/Contents/MacOS/soffice",
    ),
  };
  let dir = await mkdtemp(
    path.join(process.platform === "darwin" ? "/private/tmp" : tmpdir(), "lr-"),
  );
  dir = await realpath(dir);
  try {
    for (const tool of Object.values(tools)) await stat(tool);
    const home = path.join(dir, "home");
    await mkdir(home);
    const source = path.join(
      dir,
      input.mime === PDF ? "source.pdf" : "source.docx",
    );
    await writeFile(source, input.bytes, { mode: 0o600 });
    const profile = converterSandboxProfile(dir, bundle);
    const profileFile = path.join(dir, "profile.sb");
    await writeFile(profileFile, profile);
    const fonts = path.join(dir, "fonts.conf");
    await writeFile(
      fonts,
      `<?xml version="1.0"?><fontconfig><dir>/System/Library/Fonts</dir><dir>${bundle}/native/libreoffice-headless/libreoffice/LibreOfficeDev.app/Contents/Resources/fonts/truetype</dir><cachedir>${dir}/font-cache</cachedir></fontconfig>`,
    );
    const env = {
      FONTCONFIG_FILE: fonts,
      PATH: "/usr/bin:/bin",
      HOME: home,
      TMPDIR: dir,
      LANG: "en_US.UTF-8",
    };
    async function command(binary: string, args: string[]) {
      return run(
        tools.python,
        [
          path.resolve("scripts/preview-resource-exec.py"),
          "/usr/bin/sandbox-exec",
          "-f",
          profileFile,
          binary,
          ...args,
        ],
        {
          cwd: dir,
          env,
          timeout: 25000,
          maxBuffer: 1024 * 1024,
          killSignal: "SIGKILL",
        },
      );
    }
    let pdf = source;
    if (input.mime === DOCX) {
      await command(tools.office, [
        "-env:UserInstallation=" +
          new URL("file://" + path.join(dir, "office-profile")).toString(),
        "--headless",
        "--nologo",
        "--nodefault",
        "--nofirststartwizard",
        "--convert-to",
        "pdf:writer_pdf_Export",
        "--outdir",
        dir,
        source,
      ]);
      pdf = path.join(dir, "source.pdf");
    }
    const info = await command(tools.info, [pdf]);
    const pages = Number(info.stdout.match(/^Pages:\s+(\d+)/m)?.[1]);
    if (
      !Number.isInteger(pages) ||
      pages < 1 ||
      pages > 12 ||
      !/^Encrypted:\s+no\s*$/m.test(info.stdout)
    )
      return fail();
    await command(tools.raster, [
      "-png",
      "-r",
      "96",
      "-scale-to",
      "1400",
      "-f",
      "1",
      "-l",
      String(pages),
      pdf,
      path.join(dir, "page"),
    ]);
    const names = (await readdir(dir))
      .filter((n) => /^page-\d+\.png$/.test(n))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
    if (names.length !== pages) return fail();
    const output: PreviewPage[] = [];
    let total = 0;
    for (const name of names) {
      const size = (await stat(path.join(dir, name))).size;
      total += size;
      if (total > 8 * 1024 * 1024) return fail();
      output.push(pngPage(await readFile(path.join(dir, name))));
    }
    return {
      pages: output,
      converter: "Poppler raster 96dpi; LibreOffice PDF export; policy v1",
    };
  } catch (error) {
    if (error instanceof DataError) throw error;
    const blocked = new DataError("DOCUMENT_CONVERSION_BLOCKED");
    Object.defineProperty(blocked, "cause", { value: error });
    throw blocked;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
