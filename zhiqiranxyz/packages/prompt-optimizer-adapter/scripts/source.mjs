import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { vendor, work, source, lock, run, json, verifyFile } from './common.mjs';
export function prepareSource() {
  mkdirSync(work, { recursive: true });
  verifyFile(path.join(vendor, 'upstream.bundle'), lock.bundleSha256);
  verifyFile(path.join(vendor, 'upstream-pnpm-lock.yaml'), lock.lockSha256);
  for (const patch of lock.patches) verifyFile(path.join(vendor, patch.file), patch.sha256);
  const mirror = path.join(work, 'mirror.git');
  if (!existsSync(mirror)) run('git', ['clone', '--mirror', path.join(vendor, 'upstream.bundle'), mirror], { cwd: work });
  // Complete object/history check is local only; never fetch the network upstream.
  run('git', ['--git-dir', mirror, 'bundle', 'verify', path.join(vendor, 'upstream.bundle')], { cwd: work, log: 'bundle-verify.log' });
  run('git', ['--git-dir', mirror, 'fsck', '--full'], { cwd: work, log: 'mirror-fsck.log' });
  if (!existsSync(source)) {
    run('git', ['clone', '--no-checkout', mirror, source], { cwd: work });
    run('git', ['checkout', '--detach', lock.upstreamSha]);
    run('git', ['remote', 'rename', 'origin', 'bundle']);
    run('git', ['remote', 'add', 'upstream', lock.upstreamUrl]);
    run('git', ['remote', 'set-url', '--push', 'upstream', 'DISABLED_LOCAL_MIRROR_ONLY']);
    for (const patch of lock.patches) run('git', ['apply', path.join(vendor, patch.file)]);
  }
  if (run('git', ['rev-parse', 'HEAD']) !== lock.upstreamSha) throw Error('ENGINE_SOURCE_SHA_CHANGED');
  if (run('git', ['remote', 'get-url', 'upstream']) !== lock.upstreamUrl) throw Error('UPSTREAM_SOURCE_URL_CHANGED');
  run('git', ['remote', 'set-url', '--push', 'upstream', 'DISABLED_LOCAL_MIRROR_ONLY']);
  if (run('git', ['rev-parse', 'HEAD:packages/core']) !== lock.coreTree) throw Error('ENGINE_CORE_TREE_CHANGED');
  verifyFile(path.join(source, 'pnpm-lock.yaml'), lock.lockSha256);
  // Compare every tracked byte and the exact one added entry. Reject stale or extra patches.
  const changes = run('git', ['diff', '--name-only']).split('\n').filter(Boolean);
  if (changes.join() !== 'pnpm-workspace.yaml') throw Error('UNREGISTERED_UPSTREAM_PATCH');
  if (readFileSync(path.join(source, 'pnpm-workspace.yaml'), 'utf8') !== 'packages:\n  - packages/core\n') throw Error('ENGINE_WORKSPACE_CHANGED');
  verifyFile(path.join(source, 'packages/core/src/server.ts'), lock.serverEntrySha256);
  const added = run('git', ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
  if (added.join() !== 'packages/core/src/server.ts') throw Error('UNREGISTERED_UPSTREAM_FILE');
  const commits = Number(run('git', ['rev-list', '--count', 'HEAD']));
  if (commits !== lock.commitCount) throw Error('UPSTREAM_HISTORY_INCOMPLETE');
  const receipt = { result: 'PASS_LOCAL_HISTORY_AND_PINNED_SOURCE', upstreamSha: lock.upstreamSha,
    coreTree: lock.coreTree, commits, bundleSha256: lock.bundleSha256, lockSha256: lock.lockSha256,
    patches: lock.patches, upstreamUrl: lock.upstreamUrl, networkFetches: 0 };
  json(path.join(work, 'source-receipt.json'), receipt);
  return receipt;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(prepareSource()));
