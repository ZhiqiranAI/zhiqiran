import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
export const pkg = fileURLToPath(new URL('../', import.meta.url));
export const vendor = path.resolve(pkg, '../../vendor/prompt-optimizer');
export const work = path.join(pkg, '.artifacts');
export const source = path.join(work, 'source');
export const lock = JSON.parse(readFileSync(path.join(vendor, 'source-lock.json')));
export const hash = (b) => createHash('sha256').update(b).digest('hex');
export const json = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
export function nodeVersion(version = process.versions.node) {
  if (version !== lock.node) throw Error('ENGINE_NODE_VERSION_MISMATCH:' + version);
}
// No project env, npm user config, credentials, NODE_OPTIONS or provider settings.
export function cleanEnv(guard = false) {
  return {
    PATH: path.dirname(process.execPath) + path.delimiter + '/usr/bin:/bin',
    TMPDIR: process.env.TMPDIR ?? '/tmp', CI: 'true', LANG: 'C',
    npm_config_userconfig: '/dev/null', npm_config_globalconfig: '/dev/null',
    npm_config_manage_package_manager_versions: 'false',
    ...(guard ? { NODE_OPTIONS: '--import=' + path.resolve(pkg, '../../apps/tool/scripts/fixture-guard.mjs') } : {}),
  };
}
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: source, env: cleanEnv(true), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    timeout: 180000, ...options,
  });
  if (options.log) {
    mkdirSync(work, { recursive: true });
    writeFileSync(path.join(work, options.log), (result.stdout ?? '') + (result.stderr ?? ''));
  }
  if (result.error || result.status !== 0)
    throw Error('ENGINE_COMMAND_FAILED:' + args.join(' ') + ':' + (result.stderr ?? '').slice(-2000));
  return result.stdout.trim();
}
export function verifyFile(file, expected) {
  if (hash(readFileSync(file)) !== expected) throw Error('ENGINE_INPUT_DIGEST_MISMATCH:' + file);
}
