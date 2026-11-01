// Explicit dependency preparation; ordinary F/build never invokes this command.
import path from 'node:path';
import { nodeVersion, work, lock, run, cleanEnv, verifyFile, json } from './common.mjs';
import { prepareSource } from './source.mjs';
nodeVersion();
const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--registry')) throw Error('UNKNOWN_INSTALL_ARGUMENT');
prepareSource();
verifyFile(path.join(work, 'tooling/pnpm-10.6.1.tgz'), lock.pnpmTarSha256);
// The verified archive, rather than an independently mutable extracted executable,
// is the authority for the package manager used for this preparation operation.
run('tar', ['-xzf', path.join(work, 'tooling/pnpm-10.6.1.tgz'), '-C', path.join(work, 'tooling')]);
const pnpm = path.join(work, 'tooling/package/bin/pnpm.cjs');
if (run(process.execPath, [pnpm, '--version']) !== lock.pnpm) throw Error('ENGINE_PNPM_VERSION_MISMATCH');
run(process.execPath, [pnpm, 'install', '--frozen-lockfile', '--ignore-scripts', '--store-dir', '../store',
  '--registry', 'https://registry.npmjs.org', ...(args.length ? [] : ['--offline'])],
  { env: cleanEnv(!args.length), log: args.length ? 'install-registry.log' : 'install-offline.log' });
json(path.join(work, 'install-receipt.json'), { result: 'PASS_FROZEN_CORE_DEPENDENCY_INSTALL', node: process.versions.node,
  pnpm: lock.pnpm, registry: args.length ? 'https://registry.npmjs.org' : null,
  offline: !args.length, scripts: false, credentialsInherited: false, lockSha256: lock.lockSha256 });
