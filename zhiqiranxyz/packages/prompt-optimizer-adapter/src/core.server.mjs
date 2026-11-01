import { manifest, packed } from "./frozen-core.server.mjs";
import {
  manifest as manifestB,
  packed as packedB,
} from "./frozen-candidate-b.server.mjs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import Module from "node:module";
import { fileURLToPath } from "node:url";
const freeze = (value) => {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};
export const engineBuild = freeze(manifest);
export const engineBuilds = freeze({
  [manifest.buildId]: manifest,
  [manifestB.buildId]: manifestB,
});
export function resolveEngine(buildId = engineBuild.buildId) {
  if (!Object.hasOwn(engineBuilds, buildId))
    throw Error("ENGINE_BUILD_NOT_REGISTERED");
  return engineBuilds[buildId];
}
export function assertEngineNode(
  version = process.versions.node,
  buildId = engineBuild.buildId,
) {
  if (version !== resolveEngine(buildId).node)
    throw Error("ENGINE_NODE_VERSION_MISMATCH:" + version);
}
export function verifyArtifact(bytes, manifest = engineBuild) {
  const sha = (b) => createHash("sha256").update(b).digest("hex");
  if (sha(bytes) !== manifest.artifactSha256)
    throw Error("ENGINE_ARTIFACT_DIGEST_MISMATCH");
  const content = gunzipSync(bytes, { maxOutputLength: 16 * 1024 * 1024 });
  if (sha(content) !== manifest.contentSha256)
    throw Error("ENGINE_CONTENT_DIGEST_MISMATCH");
  return content;
}
const loaded = new Map();
export function loadCore(buildId = engineBuild.buildId) {
  if (typeof window !== "undefined") throw Error("ENGINE_SERVER_ONLY");
  const selected = resolveEngine(buildId);
  assertEngineNode(process.versions.node, buildId);
  if (loaded.has(buildId)) return loaded.get(buildId);
  const bytes = Buffer.from(
    buildId === engineBuild.buildId ? packed : packedB,
    "base64",
  );
  const content = verifyArtifact(bytes, selected);
  // The frozen self-contained CommonJS package has only Node builtin imports;
  // no temporary writable module path or registry resolution is needed at runtime.
  const filename = fileURLToPath(new URL("./frozen-core.cjs", import.meta.url));
  const mod = new Module(filename);
  mod.filename = filename;
  mod.paths = [];
  mod.require = createRequire(import.meta.url);
  mod._compile(content.toString("utf8"), filename);
  const core = Object.freeze(mod.exports);
  if (Object.keys(core).sort().join() !== selected.exports.join())
    throw Error("ENGINE_EXPORT_CONTRACT_MISMATCH");
  loaded.set(buildId, core);
  return core;
}
