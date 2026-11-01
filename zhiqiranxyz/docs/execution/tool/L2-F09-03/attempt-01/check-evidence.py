#!/usr/bin/env python3
"""Read-only verification of this source-bound F09 receipt; never executes cloud/tests."""
from pathlib import Path
import collections
import hashlib
import json
import re
import subprocess
import tarfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
APP = ROOT / 'zhiqiranxyz/apps/tool'
SHA = 'b7f48ced589c996ac91e8372e2bb82a91c4cb46f'
VID = '9cc0ac98-2304-4c3c-b2f2-479583f121e4'
CANDIDATE = '86bb580235317457828ca62208294fe411bb12fdf5c1328e9504aacf18d25b2f'
BASE = '18c13285b2bb6b3e918f49ae4f5f555c37060aee'

def digest(data):
    return hashlib.sha256(data).hexdigest()

def load(name):
    return json.loads((HERE / name).read_text())

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

def tree(sha):
    result = {}
    for line in git('ls-tree', '-r', '-z', sha).split(b'\0'):
        if line:
            meta, name = line.split(b'\t', 1)
            result[name.decode()] = meta.split()[2].decode()
    return result

def report(name, count, files):
    data = load(name)
    assert data['success'] and data['numTotalTests'] == count == data['numPassedTests']
    assert all(data[key] == 0 for key in ('numFailedTests', 'numPendingTests', 'numTodoTests'))
    assert len(data['testResults']) == files
    rows = [test for file in data['testResults'] for test in file['assertionResults']]
    assert len(rows) == count and all(row['status'] == 'passed' for row in rows)
    names = [row['fullName'] for row in rows]
    assert len(set(names)) == count
    return names

receipt = load('receipt.json')
assert (receipt['sha'], receipt['verificationId'], receipt['stage'], receipt['mode']) == (SHA, VID, 'F', 'fixture')
assert receipt['result'] == 'PASS_F_CONTROLLED' and receipt['sourceBound'] is True
assert receipt['packageComplete'] and receipt['gate'] == 'NOT_RUN'
assert receipt['selectedSubtasks'] == ['L2-F09-01', 'L2-F09-02', 'L2-F09-03']
assert receipt['testCount'] == 80 and receipt['workerModelCalls'] == receipt['realCloudCalls'] == 0
assert receipt['nextTask'] == 'L2-F10-01'
assert [row['label'] for row in receipt['commands']] == ['check', 'test', 'build', 'http', 'www', 'persistence', 'control-http', 'deployment']
assert all(row['exit'] == 0 and row['signal'] is None for row in receipt['commands'])
subprocess.run(['git', 'merge-base', '--is-ancestor', SHA, 'HEAD'], cwd=ROOT, check=True)

inputs = load('source-inputs.json')
assert digest(json.dumps(inputs, ensure_ascii=False, separators=(',', ':')).encode()) == receipt['sourceDigest']
assert len(inputs) == len({row['file'] for row in inputs})
for row in inputs:
    f = (APP / row['file']).resolve()
    assert f.is_relative_to(ROOT / 'zhiqiranxyz')
    assert digest(f.read_bytes()) == row['sha256'] == digest(git('show', SHA + ':' + f.relative_to(ROOT).as_posix()))
assert digest((ROOT / 'pnpm-lock.yaml').read_bytes()) == receipt['rootLockDigest']
assert digest((APP / 'pnpm-lock.yaml').read_bytes()) == receipt['appLockDigest']
assert git('diff', BASE, '--', 'zhiqiranxyz/packages/ai-execution') == b''

names = report('vitest.json', 80, 8)
report('www-vitest.json', 21, 11)
manifest = json.loads((APP / 'acceptance/f09-tests.json').read_text())
assert [len(manifest[task]) for task in receipt['selectedSubtasks']] == [19, 36, 25]
assert set(names) == {name for rows in manifest.values() for name in rows}
assert len(receipt['assertions']) == 3
for row in receipt['assertions']:
    assert row['verificationId'] == VID and row['result'] == 'PASS_CURRENT_CONTROLLED'
    assert set(row['tests']) == set(manifest[row['task']])
assertions = load('assertions.json')
assert len(assertions) == 80 and len({row['assertionId'] for row in assertions}) == 80
assert {row['sourceDefinition'] for row in assertions} == set(names)
assert collections.Counter(row['task'] for row in assertions) == {task: len(rows) for task, rows in manifest.items()}
for row in assertions:
    assert row['sha'] == SHA and row['verificationId'] == VID
    assert row['result'] == 'PASS_CURRENT_CONTROLLED' and row['proof']['status'] == 'passed'
    assert row['proof']['test'] == row['sourceDefinition']
    for ref in row['implementationRefs']:
        assert digest((ROOT / ref['file']).read_bytes()) == ref['sha256']
matrix = load('acceptance-matrix.json')
assert matrix['sha'] == SHA and matrix['verificationId'] == VID
assert len(matrix['standards']) == 12
assert {key for group in matrix['standards'] for key in group.get('tests', [])} == {row['assertionId'] for row in assertions}

candidate = load('f09-candidate.json')
assert digest((HERE / 'f09-candidate.json').read_bytes()) == receipt['candidateSha256'] == CANDIDATE
for key in ('sha', 'verificationId', 'sourceDigest', 'rootLockDigest', 'appLockDigest'):
    assert candidate[key] == receipt[key]
assert candidate['inputs'] == inputs
assert candidate['scope'] == 'F09_COMMON_PACKAGE_ONLY'
assert candidate['result'] == 'FROZEN_F09_CONTROLLED_CANDIDATE_ONLY' and candidate['gate'] == 'NOT_RUN'
handoff = load('handoff.json')
assert handoff['gate'] == 'NOT_RUN' and len(handoff['items']) == 8
assert candidate['pending'] == handoff['items']
assert all(row['status'] == 'NOT_RUN' for row in handoff['items'])
review = load('package-review.json')
assert review['sha'] == SHA and review['verificationId'] == VID and review['candidateSha256'] == CANDIDATE
assert review['taskStatus'] == review['packageStatus'] == 'DONE'
assert review['nextAdmission'] == 'READY_F_ONLY' and review['gate'] == 'NOT_RUN'
assert review['productionCredentialsUsed'] is False and review['externalPublication'] == 'NOT_RUN'

for name in ('http-receipt.json', 'control-http-receipt.json'):
    data = load(name)
    assert data['verificationId'] == VID and data['result'].startswith('PASS_')
    assert len(data['checks']) == 7
    assert data['externalRequests'] == data['modelCalls'] == data['realCloudCalls'] == 0
control = load('control-http-receipt.json')['counts']
assert control['attempts'] == control['successes'] == control['transportInvocations'] == 2
assert load('http-receipt.json')['worker']['completedProbes'] == 1
process = load('persistence-receipt.json')
assert process['verificationId'] == VID and process['gate'] == 'NOT_RUN'
assert process['realCloudCalls'] == process['realModelCalls'] == 0
phases = process['phases']
assert [row['phase'] for row in phases] == ['create', 'complete', 'inspect', 'crash', 'recover', 'reconcile']
assert phases[3]['signal'] == 'SIGKILL' and phases[3]['sendIntentDurable']
assert phases[4]['state'] == phases[5]['state'] == 'uncertain'
assert phases[4]['providerSeats'] == 1 and phases[5]['providerSeats'] == 0
assert not phases[4]['successCharged'] and not phases[5]['successCharged']
assert load('process/receipt.json') == process
static = load('deployment-receipt.json')
assert static['verificationId'] == VID and static['result'] == 'PASS_STATIC_CONFIGURATION_ONLY'
assert static['cloudCalls'] == 0 and static['gate'] == 'NOT_RUN'
assert static['enabled'] is static['imageBuilt'] is static['automaticDDL'] is False

preserved = load('preserved-inputs.json')
assert preserved['base'] == BASE and preserved['count'] == len(preserved['files']) == 1711
old_tree, current_tree = tree(BASE), tree('HEAD')
for row in preserved['files']:
    assert old_tree[row['file']] == current_tree[row['file']] == row['gitBlob']
    assert digest((ROOT / row['file']).read_bytes()) == row['sha256']
prior = load('prior-development/receipt.json')
assert prior['sourceBound'] is False and prior['testCount'] == 79
assert 'candidateSha256' not in prior
assert 'ORIGINAL_SCOPE_ONLY' in (HERE / 'prior-development/scope.txt').read_text()
assert len(tarfile.open(HERE / 'raw-development-and-final-logs.tar.gz').getmembers()) == 59
built = load('built-artifacts.json')
assert built['sha'] == SHA and built['verificationId'] == VID and not built['imageBuilt']
assert len(built['files']) == 99
for row in built['files']:
    f = ROOT / row['file']
    assert f.stat().st_size == row['bytes'] and digest(f.read_bytes()) == row['sha256']

for row in load('task-document-inputs.json'):
    assert row['file'] != 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md'
    assert digest(git('show', ':' + row['file'])) == row['sha256']
plan = git('show', ':zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').decode()
assert '**版本：** v2.3.33' in plan and '27个子任务DONE' in plan and '87个子任务NOT_STARTED' in plan
assert len(re.findall(r'^- \[x\] <a id="task-', plan, re.M)) == 27
assert '- [x] <a id="task-l2-f09-03"' in plan
f09 = plan.split('#### L2-F09：', 1)[1].split('#### L2-F10：', 1)[0]
assert 'task_status：`DONE`' in f09
f10 = plan.split('#### L2-F10：', 1)[1].split('#### L2-F11：', 1)[0]
assert 'task_status：`NOT_STARTED`' in f10 and 'stage_admission：`READY`' in f10
assert digest((ROOT / 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md').read_bytes()) == 'b87390390278761227088289793ef139f99eab3b3dea026b2f43081fb0191fa2'
assert b'zhiqiranxyz/docs/ZhiqiranXYZ\xe5\xb9\xb3\xe5\x8f\xb0PRD.md\0' not in git('diff', '--cached', '--name-only', '-z')
for command in [('diff', BASE, 'HEAD', '--name-only', '-z'), ('diff', '--cached', '--name-only', '-z'), ('diff', '--name-only', '-z')]:
    assert all(f.startswith(b'zhiqiranxyz/') for f in git(*command).split(b'\0') if f)
for target in re.findall(r'\]\(([^)]+)\)', (HERE / 'review.md').read_text()):
    assert (HERE / target.split('#')[0]).resolve().exists(), target
inventory = load('evidence-files.json')
actual = sorted(f.relative_to(HERE).as_posix() for f in HERE.rglob('*') if f.is_file() and f.name not in ('evidence-files.json', 'meta-checks.json'))
assert sorted(row['file'] for row in inventory) == actual
for row in inventory:
    assert digest((HERE / row['file']).read_bytes()) == row['sha256']
print(json.dumps({'result': 'PASS_TASK_EVIDENCE_ONLY', 'sha': SHA, 'verificationId': VID, 'candidateSha256': CANDIDATE, 'sourceInputs': len(inputs), 'tests': 80, 'wwwTests': 21, 'standards': 12, 'legacyFilesPreserved': 1711, 'builtFiles': 99, 'evidenceFiles': len(inventory), 'rawLogs': 59, 'gate': 'NOT_RUN', 'nextTask': 'L2-F10-01', 'nextAdmission': 'READY_F_ONLY', 'scope': 'read-only metadata verification; original execution not rebound'}, ensure_ascii=False, indent=2))
