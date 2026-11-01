import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { pkg, source, work, lock, nodeVersion, run, json, hash } from './common.mjs';
import { prepareSource } from './source.mjs';
nodeVersion();
prepareSource();
const core = path.join(source, 'packages/core');
const require = createRequire(path.join(core, 'package.json'));
const tsup = path.join(core, 'node_modules/tsup/dist/cli-default.js');
// Installation is a separate explicit preparation operation. This build has no network.
const dist = path.join(core, 'dist');
rmSync(dist, { recursive: true, force: true });
run(process.execPath, [tsup, 'src/index.ts', '--format', 'cjs,esm', '--dts'], { cwd: core, log: 'core-build.log' });
run(process.execPath, [tsup, 'src/server.ts', '--format', 'cjs,esm', '--dts'], { cwd: core, log: 'server-build.log' });
// Bundle the ESM server entry, retaining real upstream implementation; no SDK facade.
// Never bundle the browser/root CommonJS entry (Dexie interop/env-scanner side effects).
const esbuild = require('esbuild');
const result = await esbuild.build({ absWorkingDir: core, entryPoints: ['dist/server.js'], bundle: true,
  platform: 'node', target: 'node' + lock.node, format: 'cjs', mainFields: ['module', 'main'],
  write: false, metafile: true, legalComments: 'inline', sourcemap: false });
for (const output of Object.values(result.metafile.outputs))
  for (const item of output.imports)
    if (!item.external || !isBuiltin(item.path)) throw Error('NON_BUILTIN_RUNTIME_IMPORT:' + item.path);
const content = result.outputFiles[0].contents;
const bytes = gzipSync(content, { level: 9 });
const release = path.join(pkg, 'releases');
mkdirSync(release, { recursive: true });
const artifact = path.join(release, 'core.cjs.gz');
const inputs = {
  upstreamSha: lock.upstreamSha, coreTree: lock.coreTree, lockSha256: lock.lockSha256,
  patches: lock.patches, node: lock.node, pnpm: lock.pnpm,
  recipeSha256: hash(readFileSync(new URL('./build.mjs', import.meta.url))),
  tsup: require('tsup/package.json').version, esbuild: esbuild.version,
};
const buildId = 'po-' + lock.upstreamSha.slice(0, 12) + '-' + hash(JSON.stringify(inputs)).slice(0, 12);
const bundled = new Map();
for (const file of Object.keys(result.metafile.inputs)) {
  let dir = path.dirname(path.resolve(core, file));
  while (dir !== path.dirname(dir)) {
    try {
      const manifest = JSON.parse(readFileSync(path.join(dir, 'package.json')));
      if (manifest.name && manifest.name !== '@prompt-optimizer/core') bundled.set(manifest.name + '@' + manifest.version, { dir, manifest });
      break;
    } catch { dir = path.dirname(dir); }
  }
}
const notices = [{ name: '@prompt-optimizer/core', version: 'upstream-' + lock.upstreamSha,
  license: 'AGPL-3.0-only upstream notice; project-specific closed-source authorization recorded separately',
  text: readFileSync(path.join(source, 'LICENSE'), 'utf8') }];
for (const { dir, manifest } of [...bundled.values()].sort((a, b) => a.manifest.name.localeCompare(b.manifest.name))) {
  const files = readdirSync(dir).filter((f) => /^(?:LICENSE|LICENCE|COPYING|NOTICE)(?:\.|$)/i.test(f));
  if (!manifest.license || !files.length) throw Error('MISSING_THIRD_PARTY_LICENSE:' + manifest.name);
  notices.push({ name: manifest.name, version: manifest.version, license: manifest.license,
    text: files.map((f) => f + '\n' + readFileSync(path.join(dir, f), 'utf8')).join('\n') });
}
const manifest = { version: 1, buildId, ...inputs,
  scope: 'SERVER_PROMPT_TEMPLATE_CORE_ONLY; ILLMService bridge NOT_IMPLEMENTED_F10_02',
  artifact: 'core.cjs.gz', artifactSha256: hash(bytes), contentSha256: hash(content),
  typesSha256: hash(readFileSync(path.join(dist, 'server.d.ts'))),
  exports: ['ALL_TEMPLATES', 'MemoryStorageProvider', 'PromptService', 'TemplateLanguageService', 'TemplateManager', 'TemplateProcessor', 'createPromptService'],
  bundledDependencies: notices.slice(1).map(({ name, version, license }) => ({ name, version, license })),
  noticesSha256: hash(JSON.stringify(notices, null, 2) + '\n'),
  runtimeDependencies: 'self-contained; Node builtins only', externalPublication: false };
const expected = process.argv.slice(2);
if (expected.length && expected.join() !== '--verify') throw Error('UNKNOWN_BUILD_ARGUMENT');
if (expected.length) {
  if (hash(readFileSync(artifact)) !== hash(bytes) ||
      readFileSync(path.join(release, 'build.json'), 'utf8') !== JSON.stringify(manifest, null, 2) + '\n' ||
      hash(readFileSync(path.join(release, 'server.d.ts'))) !== manifest.typesSha256 ||
      hash(readFileSync(path.join(release, 'THIRD_PARTY_NOTICES.json'))) !== manifest.noticesSha256)
    throw Error('FROZEN_BUILD_REPRODUCIBILITY_MISMATCH');
} else {
  writeFileSync(artifact, bytes);
  json(path.join(release, 'build.json'), manifest);
  json(path.join(release, 'THIRD_PARTY_NOTICES.json'), notices);
  copyFileSync(path.join(dist, 'server.d.ts'), path.join(release, 'server.d.ts'));
}
const receipt = { result: expected.length ? 'PASS_FIXED_BUILD_REPRODUCED' : 'PASS_LOCAL_CORE_BUILD',
  ...manifest, outputDigests: readdirSync(dist).sort().map((file) => ({ file, sha256: hash(readFileSync(path.join(dist, file))) })),
  networkCalls: 0, credentialsInherited: false, modelCalls: 0, realCloudCalls: 0, gate: 'NOT_RUN' };
json(path.join(work, 'build-receipt.json'), receipt);
json(path.join(work, 'bundle-meta.json'), result.metafile);
console.log(JSON.stringify({ result: receipt.result, buildId, artifactSha256: manifest.artifactSha256 }));
