import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import Module from 'node:module';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const freeze = (value) => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};
export const engineBuild = freeze(JSON.parse(readFileSync(new URL('releases/build.json', root))));
export function assertEngineNode(version = process.versions.node) {
  if (version !== engineBuild.node) throw Error('ENGINE_NODE_VERSION_MISMATCH:' + version);
}
export function verifyArtifact(bytes, manifest = engineBuild) {
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  if (sha(bytes) !== manifest.artifactSha256) throw Error('ENGINE_ARTIFACT_DIGEST_MISMATCH');
  const content = gunzipSync(bytes, { maxOutputLength: 16 * 1024 * 1024 });
  if (sha(content) !== manifest.contentSha256) throw Error('ENGINE_CONTENT_DIGEST_MISMATCH');
  return content;
}
let loaded;
export function loadCore() {
  if (typeof window !== 'undefined') throw Error('ENGINE_SERVER_ONLY');
  assertEngineNode();
  if (loaded) return loaded;
  const bytes = readFileSync(new URL('releases/core.cjs.gz', root));
  const content = verifyArtifact(bytes);
  // The frozen self-contained CommonJS package has only Node builtin imports;
  // no temporary writable module path or registry resolution is needed at runtime.
  const filename = fileURLToPath(new URL('releases/core.cjs', root));
  const mod = new Module(filename);
  mod.filename = filename;
  mod.paths = [];
  mod.require = createRequire(import.meta.url);
  mod._compile(content.toString('utf8'), filename);
  loaded = Object.freeze(mod.exports);
  return loaded;
}
