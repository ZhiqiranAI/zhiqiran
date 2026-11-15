import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(directory, '../../../../..');
const manifestSha256 = '9f46d2e211395f9a49161fc01f674361d7bb1f4c27ab5db445ce3177e76f689d';
const changeSha256 = '7e9588cddd5b33897214a2e85a6a9067a013ad306ab2b7e712895269ec1e85cc';
const scope = 'SYNTHETIC_OFFLINE';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
}
export const digest = (value) => sha256(JSON.stringify(canonical(value)));
const groupKey = ({ lesson, stage, audience }) => `${lesson}/${stage}/${audience}`;
const isSha256 = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const testId = (value) => typeof value === 'string' && /^synthetic-[a-z\d-]+$/.test(value);
const groupIdentity = ({ lesson, stage, audience }) => ({ lesson, stage, audience });

function index(rows, keyFor) {
  const entries = new Map(rows.map((row) => [keyFor(row), row]));
  assert.equal(entries.size, rows.length, 'Duplicate catalog key');
  return entries;
}

function checkFile(reference) {
  assert.ok(reference.path && isSha256(reference.sha256), 'Missing file binding');
  const file = realpathSync(path.resolve(workspace, reference.path));
  assert.ok(file.startsWith(realpathSync(workspace) + path.sep), 'Catalog path outside workspace');
  const bytes = readFileSync(file);
  assert.equal(bytes.length, reference.bytes, `Byte count: ${reference.path}`);
  assert.equal(sha256(bytes), reference.sha256, `SHA-256: ${reference.path}`);
}

export function loadCatalog() {
  const bytes = readFileSync(path.join(directory, 'manifest.json'));
  assert.equal(sha256(bytes), manifestSha256, 'Frozen v1 digest');
  const manifest = JSON.parse(bytes);
  const ledger = JSON.parse(readFileSync(path.join(directory, 'evidence-readback.json')));
  assert.equal(ledger.freeze.sha256, manifestSha256);
  assert.equal(ledger.firstBatchDecisions.manifestSha256, manifestSha256);
  assert.equal(ledger.firstBatchDecisions.archivedClassEntitlements.state, 'DISABLED_FOR_FIRST_BATCH');
  assert.deepEqual(ledger.firstBatchDecisions.archivedClassEntitlements.eligibleClassIds, []);
  const { proposedChange, reviewReceipt, changeSha256: ledgerChangeSha256 } = ledger.d02ReplacementChange;
  assert.equal(digest(proposedChange), changeSha256, 'D02 supplemental change digest');
  assert.equal(ledgerChangeSha256, changeSha256);
  assert.equal(proposedChange.baseManifestSha256, manifestSha256);
  assert.equal(reviewReceipt.changeSha256, changeSha256);
  assert.equal(reviewReceipt.baseManifestSha256, manifestSha256);
  assert.equal(reviewReceipt.reviewer, 'Howell');
  assert.equal(reviewReceipt.scope, 'D02_REPLACEMENT_FILES_AND_PROPOSED_USES');

  const replacements = index(proposedChange.items, ({ assetId }) => assetId);
  const replacementGroups = index(proposedChange.proposedPackageMembership, groupKey);
  const reviewedGroups = index(reviewReceipt.groups, groupKey);
  assert.equal(replacements.size, 8);
  assert.equal(replacementGroups.size, 4);
  assert.equal(reviewedGroups.size, 4);
  for (const [key, group] of replacementGroups) {
    assert.deepEqual(reviewedGroups.get(key).assetIds,
      group.proposedMembers.filter(({ asset }) => replacements.has(asset)).map(({ asset }) => asset));
  }

  const materials = index(manifest.proposedFiles.map((material) => {
    const replacement = replacements.get(material.id);
    if (replacement) {
      assert.equal(material.day, 'D02');
      assert.equal(replacement.replacesFileSha256, material.file.sha256);
    }
    const file = replacement ? replacement.file : material.file;
    const source = replacement ? replacement.source : material.source;
    const sources = Array.isArray(source) ? source : [source];
    checkFile(file);
    sources.forEach(checkFile);
    return {
      id: material.id, day: material.day, fileName: path.basename(file.path), fileSha256: file.sha256,
      sourceSha256: Array.isArray(source) ? digest(source) : source.sha256,
      uses: index(replacement ? replacement.uses : material.proposedUses, groupKey),
    };
  }), ({ id }) => id);
  const groups = index(manifest.proposedPackageMembership.map((base) => {
    const { proposedMembers } = replacementGroups.get(groupKey(base)) ?? base;
    const key = groupKey(base);
    const expected = [...materials.values()].filter((item) => item.uses.has(key));
    assert.deepEqual(proposedMembers.map(({ asset }) => asset).sort(), expected.map(({ id }) => id).sort());
    const members = proposedMembers.map(({ asset, fileSha256 }) => {
      const material = materials.get(asset);
      assert.equal(fileSha256, material.fileSha256, `${key} ${asset}`);
      return { asset, fileSha256, sourceSha256: material.sourceSha256 };
    });
    return { ...groupIdentity(base), members };
  }), groupKey);
  assert.equal(materials.size, 36);
  assert.equal(groups.size, 14);
  assert.equal([...groups.values()].reduce((sum, group) => sum + group.members.length, 0), 44);
  return { groups, materials, ledger, manifestSha256, changeSha256 };
}

export function inspectLedger(catalog) {
  const { ledger, groups, materials } = catalog;
  const items = index(ledger.items, ({ assetId }) => assetId);
  const replacementRights = index(ledger.d02ReplacementChange.firstBatchPermissionReadback.items, ({ assetId }) => assetId);
  const results = [...groups.values()].map((group) => {
    const chapter = ledger.courseAndScheduleReadback.chapters[materials.get(group.members[0].asset).day];
    const reasons = [];
    const withoutPermission = group.members.filter(({ asset, fileSha256, sourceSha256 }) => {
      const replacement = replacementRights.get(asset);
      if (replacement) {
        assert.equal(replacement.fileSha256, fileSha256);
        assert.equal(replacement.sourceSha256, sourceSha256);
        return !replacement.distributionPermissionEvidence;
      }
      const item = items.get(asset);
      assert.equal(item.file.sha256, fileSha256);
      return !item.firstBatch.distributionPermission;
    });
    if (withoutPermission.length) reasons.push('MISSING_DISTRIBUTION_PERMISSION');
    if (!chapter.actualCourseId || !chapter.actualClassIds?.length || !chapter.actualTeachingSessionIds?.length) {
      reasons.push('MISSING_SCHEDULE');
    }
    if (!ledger.firstBatchDecisions.independentReview.targetApprovalReceipt) reasons.push('MISSING_TARGET_APPROVAL');
    if (!reasons.length) reasons.push('FORMAL_ADMISSION_REVIEW_REQUIRED');
    return { ...groupIdentity(group), reasons, missingPermissionCount: withoutPermission.length };
  });
  return { result: 'DENIED', scope: 'EXISTING_LEDGER', manifestSha256, changeSha256, groupCount: results.length, groups: results };
}

export function syntheticBinding(context, members) {
  return digest({ scope, manifestSha256, changeSha256, context, members });
}

export function validateSynthetic(catalog, request) {
  const denied = (reason) => ({ result: 'DENIED', reason });
  if (request?.scope !== scope) return denied('SYNTHETIC_SCOPE_REQUIRED');
  const { context, evidence, members } = request;
  if (!context) return denied('MISSING_SCHEDULE');
  const key = groupKey(context);
  const group = catalog.groups.get(key);
  if (!group) return denied('UNREGISTERED_GROUP');
  if (!Array.isArray(members)) return denied('MEMBER_SET_MISMATCH');
  const requested = new Map();
  for (const member of members) {
    const material = catalog.materials.get(member?.asset);
    if (!material?.uses.has(key)) return denied('MEMBER_OUTSIDE_REGISTERED_USE');
    if (member.fileSha256 !== material.fileSha256 || member.sourceSha256 !== material.sourceSha256) {
      return denied('MEMBER_DIGEST_MISMATCH');
    }
    if (requested.has(member.asset)) return denied('MEMBER_SET_MISMATCH');
    requested.set(member.asset, member);
  }
  if (requested.size !== group.members.length) return denied('MEMBER_SET_MISMATCH');

  const { courseId, classId, teachingSessionId, candidateSha, targetFingerprint, bindingId, artifactGeneration } = context;
  if (![courseId, classId, teachingSessionId].every(testId) || context.classStatus !== 'ACTIVE') {
    return denied('MISSING_OR_INELIGIBLE_SCHEDULE');
  }
  if (!/^[a-f0-9]{40}$/.test(candidateSha ?? '') || !isSha256(targetFingerprint) || !testId(bindingId) ||
    !Number.isSafeInteger(artifactGeneration) || artifactGeneration < 1) return denied('MISSING_TARGET_BINDING');
  const bindingSha256 = syntheticBinding(context, group.members);
  const binds = (record) => record?.bindingSha256 === bindingSha256 && isSha256(record.evidenceSha256);
  if (!binds(evidence?.distributionPermission)) return denied('MISSING_OR_MISMATCHED_DISTRIBUTION_PERMISSION');
  if (!binds(evidence?.schedule)) return denied('MISSING_OR_MISMATCHED_SCHEDULE');
  if (!binds(evidence?.targetApproval)) return denied('MISSING_OR_MISMATCHED_TARGET_APPROVAL');

  for (const { asset, fileSha256 } of group.members) {
    const material = catalog.materials.get(asset);
    const condition = material.uses.get(key).releaseCondition;
    if (condition.currentLessonOpen && evidence.schedule.lessonOpen !== true) return denied('LESSON_NOT_OPEN');
    const release = evidence.release;
    if (condition.teacherExplicitRelease && (!binds(release) || release.teacherExplicitRelease !== true)) {
      return denied('TEACHER_RELEASE_REQUIRED');
    }
    if (condition.checkpoint && release.checkpoint !== condition.checkpoint) return denied('CHECKPOINT_REQUIRED');
    if (condition.sameClassAndTeachingSession &&
      (release.classId !== classId || release.teachingSessionId !== teachingSessionId)) return denied('CHECKPOINT_SCOPE_MISMATCH');
    if (condition.fileNameAndSha256 && (release.asset !== asset || release.fileName !== material.fileName ||
      release.fileSha256 !== fileSha256)) {
      return denied('RELEASE_FILE_MISMATCH');
    }
    if (condition.registeredJudgmentAndInquiry && release.registeredJudgmentAndInquiry !== true) {
      return denied('JUDGMENT_AND_INQUIRY_REQUIRED');
    }
  }
  return { members: group.members, sha256: digest(group.members) };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const args = process.argv.slice(2);
    const catalog = loadCatalog();
    let result;
    if (args.length === 0) result = inspectLedger(catalog);
    else if (args.length === 2 && args[0] === '--synthetic') {
      result = validateSynthetic(catalog, JSON.parse(readFileSync(args[1])));
    } else throw new Error('Usage: node verify-package-admission.mjs [--synthetic request.json]');
    console.log(JSON.stringify(result, null, 2));
    if (result.result === 'DENIED') process.exitCode = 1;
  } catch (error) {
    console.error(JSON.stringify({ result: 'DENIED', reason: error.message }));
    process.exitCode = 1;
  }
}
