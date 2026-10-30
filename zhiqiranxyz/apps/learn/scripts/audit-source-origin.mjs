// Explicit read-only comparison against the user's local source directory.
// Normal F verification consumes only the pinned repository snapshot.
import { readFile, realpath, stat, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const app = fileURLToPath(new URL("../", import.meta.url));
const rootArg = process.argv[2];
if (!rootArg || !path.isAbsolute(rootArg) || process.argv.length !== 3)
  throw new Error("LOCAL_SOURCE_ROOT_REQUIRED");
const root = await realpath(rootArg),
  base = path.join(app, "content/private/fde-samples");
const raw = await readFile(path.join(base, "manifest.json")),
  manifest = JSON.parse(raw),
  sha = (b) => createHash("sha256").update(b).digest("hex");
const files = [],
  references = [],
  imported = new Set(manifest.files.map((f) => f.path));
for (const f of manifest.files) {
  const source = await realpath(path.join(root, f.path));
  if (!source.startsWith(root + path.sep))
    throw new Error("SOURCE_ORIGIN_ESCAPE");
  const bytes = await readFile(source);
  if (bytes.length !== f.size || sha(bytes) !== f.sha256)
    throw new Error("SOURCE_ORIGIN_CHANGED:" + f.id);
  files.push({
    id: f.id,
    path: f.path,
    size: bytes.length,
    sha256: sha(bytes),
    matchesImportedSnapshot: true,
    changedSincePrior: f.priorSnapshot
      ? f.priorSnapshot.sha256 !== f.sha256
      : null,
  });
  if (f.mime !== "text/markdown") continue;
  for (const m of bytes
    .toString("utf8")
    .matchAll(/\[[^\]]*\]\((<[^>]+>|[^)\n]+)\)/g)) {
    const target = m[1].replace(/^<|>$/g, "");
    if (target.startsWith("#")) continue;
    if (/^[a-z]+:/i.test(target)) {
      references.push({
        fileId: f.id,
        target,
        state: "EXTERNAL_REFERENCE_NOT_RECHECKED",
      });
      continue;
    }
    const local = path.posix.normalize(
      path.posix.join(
        path.posix.dirname(f.path),
        decodeURIComponent(target.split("#")[0]),
      ),
    );
    if (imported.has(local)) {
      references.push({
        fileId: f.id,
        target,
        path: local,
        state: "IMPORTED_SOURCE",
      });
      continue;
    }
    let exists = false;
    if (!local.startsWith("../") && !path.isAbsolute(local))
      exists = await stat(path.join(root, local))
        .then((s) => s.isFile() || s.isDirectory())
        .catch(() => false);
    references.push({
      fileId: f.id,
      target,
      path: local,
      state: exists
        ? "OUT_OF_SCOPE_SOURCE_EXISTS"
        : "UNRESOLVED_SOURCE_REFERENCE",
    });
  }
}
const out = path.join(app, ".artifacts/source-import");
await mkdir(out, { recursive: true });
const result = {
  result: "PASS_LOCAL_SOURCE_ORIGIN_COMPARISON",
  manifestDigest: sha(raw),
  sourceRoot: root,
  sourceModified: false,
  externalRequests: 0,
  files,
  references,
  referenceCounts: Object.fromEntries(
    [...new Set(references.map((r) => r.state))].map((state) => [
      state,
      references.filter((r) => r.state === state).length,
    ]),
  ),
};
await writeFile(
  path.join(out, "origin-audit.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    result: result.result,
    files: files.length,
    changedSincePrior: files.filter((f) => f.changedSincePrior).length,
    references: result.referenceCounts,
    sourceModified: false,
    externalRequests: 0,
  }),
);
