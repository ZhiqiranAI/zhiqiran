import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, loadCatalog, syntheticBinding, validateSynthetic } from '../../../../admission/l1-i02-03/first-batch-minimum-v1/verify-package-admission.mjs';

const entry = fileURLToPath(new URL('../../../../admission/l1-i02-03/first-batch-minimum-v1/verify-package-admission.mjs', import.meta.url));
const catalog = loadCatalog();
const output = process.argv[2];
assert.ok(output && process.argv.length === 3, 'Pass an output receipt path');
const receipt = {
  task: 'L1-I02-03', result: 'PASS_LOCAL_OFFLINE_PACKAGE_ADMISSION',
  manifestSha256: catalog.manifestSha256, d02ChangeSha256: catalog.changeSha256,
  node: process.version, actualIssued: 'NOT_RUN', l1Gi: 'NOT_RUN', rv01Rv02: 'PAUSED',
  existingLedger: {}, syntheticPositive: [], syntheticNegative: [],
};

function runCli(args, status) {
  const run = spawnSync(process.execPath, [entry, ...args], { encoding: 'utf8', timeout: 10000 });
  assert.ifError(run.error);
  assert.equal(run.status, status, run.stderr || run.stdout);
  assert.equal(run.stderr, '');
  return JSON.parse(run.stdout);
}

function makeRequest(key) {
  const { members, ...group } = catalog.groups.get(key);
  const context = { ...group, courseId: 'synthetic-course', classId: 'synthetic-class-a',
    teachingSessionId: `synthetic-${group.lesson}`, classStatus: 'ACTIVE', candidateSha: '1'.repeat(40),
    targetFingerprint: digest('synthetic-target'), bindingId: 'synthetic-binding-id', artifactGeneration: 1 };
  const first = catalog.materials.get(members[0].asset);
  const { releaseCondition } = first.uses.get(key);
  const bindingSha256 = syntheticBinding(context, members);
  const proof = (name) => ({ bindingSha256, evidenceSha256: digest(`synthetic-${name}`) });
  return { scope: 'SYNTHETIC_OFFLINE', context, members: structuredClone(members), evidence: {
    distributionPermission: proof('permission'), schedule: { ...proof('schedule'), lessonOpen: true },
    targetApproval: proof('approval'), release: {
      ...proof('release'), teacherExplicitRelease: true, classId: context.classId,
      teachingSessionId: context.teachingSessionId, checkpoint: releaseCondition.checkpoint,
      registeredJudgmentAndInquiry: true, asset: first.id, fileName: first.fileName, fileSha256: first.fileSha256,
    },
  } };
}

const initialD02 = 'd02/initial/learner';
const r01 = 'd06-x01/d06-r01/learner';
const reviewD16 = 'd16/d16-review/learner';
function reject(name, key, alter, reason) {
  const request = makeRequest(key);
  alter(request);
  const result = validateSynthetic(catalog, request);
  assert.deepEqual(result, { result: 'DENIED', reason }, name);
  receipt.syntheticNegative.push({ name, group: key, reason });
}
const inject = (asset) => ({ members }) => {
  const material = catalog.materials.get(asset);
  members.push({ asset, fileSha256: material.fileSha256, sourceSha256: material.sourceSha256 });
};

const directory = mkdtempSync(path.join(tmpdir(), 'learn-v1-admission-'));
try {
  const existing = runCli([], 1);
  assert.equal(existing.result, 'DENIED');
  assert.equal(existing.groupCount, 14);
  const missingReasons = ['MISSING_DISTRIBUTION_PERMISSION', 'MISSING_SCHEDULE', 'MISSING_TARGET_APPROVAL'];
  for (const group of existing.groups) {
    assert.deepEqual(group.reasons, missingReasons);
    assert.equal(group.missingPermissionCount, catalog.groups.get(`${group.lesson}/${group.stage}/${group.audience}`).members.length);
    assert.equal(Object.hasOwn(group, 'members'), false);
  }
  const count = existing.groups.reduce((sum, group) => sum + group.missingPermissionCount, 0);
  assert.equal(count, 44);
  receipt.existingLedger = { result: existing.result, groupCount: existing.groupCount, blockedUseCount: count, groups: existing.groups };

  const fixture = path.join(directory, 'request.json');
  for (const [key, group] of catalog.groups) {
    const request = makeRequest(key);
    const expected = { members: group.members, sha256: digest(group.members) };
    const result = validateSynthetic(catalog, request);
    assert.deepEqual(result, expected, key);
    receipt.syntheticPositive.push({ group: key, memberCount: result.members.length, sha256: result.sha256 });
  }
  const cliRequest = makeRequest(initialD02);
  writeFileSync(fixture, JSON.stringify(cliRequest));
  assert.deepEqual(runCli(['--synthetic', fixture], 0), validateSynthetic(catalog, cliRequest));
  receipt.syntheticCliOutputKeys = ['members', 'sha256'];

  reject('许可缺失', initialD02, ({ evidence }) => delete evidence.distributionPermission, 'MISSING_OR_MISMATCHED_DISTRIBUTION_PERMISSION');
  reject('排课缺失', initialD02, ({ evidence }) => delete evidence.schedule, 'MISSING_OR_MISMATCHED_SCHEDULE');
  reject('目标审批缺失', initialD02, ({ evidence }) => delete evidence.targetApproval, 'MISSING_OR_MISMATCHED_TARGET_APPROVAL');
  reject('审批代次不符', initialD02, (request) => {
    request.context.artifactGeneration++;
    const updated = syntheticBinding(request.context, request.members);
    request.evidence.distributionPermission.bindingSha256 = updated;
    request.evidence.schedule.bindingSha256 = updated;
  }, 'MISSING_OR_MISMATCHED_TARGET_APPROVAL');
  reject('课次不符', initialD02, (request) => {
    request.context.teachingSessionId = 'synthetic-unapproved-session';
    request.evidence.distributionPermission.bindingSha256 = syntheticBinding(request.context, request.members);
  }, 'MISSING_OR_MISMATCHED_SCHEDULE');
  reject('结课班', initialD02, ({ context }) => { context.classStatus = 'ARCHIVED'; }, 'MISSING_OR_INELIGIBLE_SCHEDULE');
  for (const old of catalog.ledger.d02ReplacementChange.proposedChange.items) {
    const { lesson, stage, audience } = old.uses[0];
    reject(`旧 D02 成品 ${old.assetId}`, `${lesson}/${stage}/${audience}`, ({ members }) => {
      members.find(({ asset }) => asset === old.assetId).fileSha256 = old.replacesFileSha256;
    }, 'MEMBER_DIGEST_MISMATCH');
  }
  reject('源摘要不符', initialD02, ({ members }) => { members[0].sourceSha256 = '0'.repeat(64); }, 'MEMBER_DIGEST_MISMATCH');
  reject('重复成员', initialD02, ({ members }) => { members[1] = members[0]; }, 'MEMBER_SET_MISMATCH');
  reject('教师件混入学员包', initialD02, inject('D02-HANDOUT'), 'MEMBER_OUTSIDE_REGISTERED_USE');
  for (const lesson of ['d06', 'd06-x01', 'd06-x02', 'd06-x03']) {
    reject(`R01 混入 ${lesson} 初始包`, `${lesson}/initial/learner`, inject('D06-X01-R01'), 'MEMBER_OUTSIDE_REGISTERED_USE');
  }
  reject('R01 缺教师显式发放', r01, ({ evidence }) => { evidence.release.teacherExplicitRelease = false; }, 'TEACHER_RELEASE_REQUIRED');
  reject('R01 缺检查点', r01, ({ evidence }) => delete evidence.release.checkpoint, 'CHECKPOINT_REQUIRED');
  reject('R01 检查点跨班', r01, ({ evidence }) => { evidence.release.classId = 'synthetic-class-b'; }, 'CHECKPOINT_SCOPE_MISMATCH');
  reject('R01 核验文件名不符', r01, ({ evidence }) => { evidence.release.fileName = 'other.txt'; }, 'RELEASE_FILE_MISMATCH');
  reject('D16 复盘件提前入包', 'd16/initial/learner', inject('D16-SLIDES-REVIEW'), 'MEMBER_OUTSIDE_REGISTERED_USE');
  reject('D16 复盘件未发放', reviewD16, ({ evidence }) => delete evidence.release, 'TEACHER_RELEASE_REQUIRED');
  delete cliRequest.evidence.targetApproval;
  writeFileSync(fixture, JSON.stringify(cliRequest));
  assert.deepEqual(runCli(['--synthetic', fixture], 1), { result: 'DENIED', reason: 'MISSING_OR_MISMATCHED_TARGET_APPROVAL' });
  assert.deepEqual(readdirSync(directory), ['request.json']);
  receipt.generatedArchives = 0;
} catch (error) {
  receipt.result = 'FAIL';
  receipt.error = String(error.stack ?? error);
  throw error;
} finally {
  rmSync(directory, { recursive: true, force: true });
  assert.throws(() => readdirSync(directory), { code: 'ENOENT' });
  receipt.cleanup = 'PASS';
  receipt.entrySha256 = createHash('sha256').update(readFileSync(entry)).digest('hex');
  writeFileSync(output, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' });
}
