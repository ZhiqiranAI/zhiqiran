import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  realpath,
  stat,
  copyFile,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import type { DocumentModel } from "@zhiqiranxyz/core/courses/documents";
import { DataError } from "./platform/database.server";
import { runIsolatedNative } from "./converter-isolation.server";
import { runContainerNative } from "./converter-container.server";
import { validateDocx } from "./document-converter.server";
export async function renderCourseDocument(
  model: DocumentModel,
): Promise<Buffer> {
  if (Buffer.byteLength(JSON.stringify(model)) > 640000)
    throw new DataError("DOCUMENT_LIMIT");
  const bundle = path.join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies",
  );
  const dir = await realpath(
    await mkdtemp(
      path.join(
        process.platform === "darwin" ? "/private/tmp" : tmpdir(),
        "ld-",
      ),
    ),
  );
  try {
    await mkdir(path.join(dir, "home"));
    await writeFile(path.join(dir, "source.json"), JSON.stringify(model), {
      mode: 0o600,
    });
    const docx = model.kind === "template_docx",
      name = docx ? "source.docx" : "source.pdf";
    const script = path.resolve("scripts/render-course-document.py");
    await copyFile(script, path.join(dir, "render.py"));
    if (process.platform === "darwin") {
      const python = path.join(bundle, "python/bin/python3");
      await stat(python);
      await runIsolatedNative(dir, bundle, python, [
        path.join(dir, "render.py"),
        path.join(dir, "source.json"),
        path.join(dir, name),
        "/System/Library/Fonts/STHeiti Medium.ttc",
      ]);
    } else if (process.platform === "linux") {
      await runContainerNative(dir, "/usr/bin/python3", [
        "/job/render.py",
        "/job/source.json",
        "/job/" + name,
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
      ]);
    } else throw new DataError("CONVERTER_NOT_CONFIGURED");
    const bytes = await readFile(path.join(dir, name));
    if (!bytes.length || bytes.length > 5 * 1024 * 1024)
      throw new DataError("DOCUMENT_LIMIT");
    if (docx) validateDocx(bytes);
    else if (bytes.toString("ascii", 0, 5) !== "%PDF-")
      throw new DataError("INVALID_DOCUMENT_OUTPUT");
    return bytes;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
