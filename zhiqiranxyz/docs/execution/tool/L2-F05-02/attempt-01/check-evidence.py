# coding: utf-8
"""Verify frozen inputs, local fixture results and the F05-02 evidence seal."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys
import tarfile
import zipfile

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[5]
APP=ROOT/'zhiqiranxyz/apps/tool'
checks=0
def digest(data):
    return hashlib.sha256(data).hexdigest()
def load(file):
    return json.loads((OUT/file).read_text())
def git(*args):
    return subprocess.check_output(['git',*args],cwd=ROOT)
def check(value, label):
    global checks
    assert value,label
    checks+=1

r=load('receipt.json')
sha,run=r['sha'],r['verificationId']
check(r['task']=='L2-F05-02' and r['stage']=='F' and r['mode']=='fixture','task scope')
check(r['sourceBound'] and r['result']=='PASS_F_CONTROLLED' and not r['packageComplete'],'controlled task accepted')
check(r['gate']=='NOT_RUN' and r['nextTask']=='L2-F05-03','gate and next task')
check(r['node']=='v24.22.1' and r['realCloudCalls']==r['modelCalls']==0,'environment')
check(len(r['commands'])==10 and all(c['exit']==0 and c['signal'] is None for c in r['commands']),'10 commands passed')
check(digest(git('show',sha+':pnpm-lock.yaml'))==r['rootLockDigest'],'root lock')
check(digest(git('show',sha+':zhiqiranxyz/apps/tool/pnpm-lock.yaml'))==r['appLockDigest'],'tool lock')
for entry in load('source-inputs.json'):
    file=str((APP/entry['file']).resolve().relative_to(ROOT))
    check(digest(git('show',sha+':'+file))==entry['sha256'],'frozen '+file)
case_map={}
for app,report_file,counter in [('tool','vitest.json','testCount'),('learn','learn-vitest.json','learnTestCount')]:
    v=load(report_file)
    check(v['numTotalTests']==v['numPassedTests']==r[counter] and v['numPendingTests']==v['numFailedTests']==v['numTodoTests']==0,app+' full suite')
    for f in v['testResults']:
        file='zhiqiranxyz/'+f['name'].split('/zhiqiranxyz/',1)[1]
        for i,test in enumerate(f['assertionResults']):
            case_map[file+'#'+str(i)]=test
assertions=load('assertions.json')
check(len(assertions)==23 and len({a['testName'] for a in assertions})==23,'23 distinct task and regression cases')
for a in assertions:
    found=case_map[a['caseId']]
    check(found['status']=='passed' and found['fullName']==a['testName'] and a['sha']==sha and a['verificationId']==run,a['caseId'])
check(r['selectedSubtasks']==['L2-F05-02'],'single task selection')
check(sum(a['testName'].startswith('F0502-') for a in assertions)==4,'four F0502 assertions')
check((OUT/'learn-027.sql').read_bytes()==git('show',sha+':zhiqiranxyz/apps/learn/db/initialization/027-owner-evidence-export.sql'),'SQL027')
sample=OUT/'owner-evidence-sample.zip'
check(digest(sample.read_bytes())==r['ownerExportSampleSha256'],'bound synthetic ZIP bytes')
with zipfile.ZipFile(sample) as archive:
    check(archive.testzip() is None,'ZIP CRC')
    metadata=json.loads(archive.read('manifest.json'))
    check(metadata['schema']=='learn-owner-evidence-v1','manifest schema')
    check(archive.namelist()==[e['path'] for e in metadata['entries']]+['manifest.json'],'exact manifest inventory')
    check({e['origin'] for e in metadata['entries']}=={'learn_record','owner_upload','tool_artifact'},'three provenance categories')
    for entry in metadata['entries']:
        raw=archive.read(entry['path'])
        check(len(raw)==entry['size'] and digest(raw)==entry['sha256'],entry['path'])
    check({'category':'uploads','reason':'restricted_or_unavailable:1'} in metadata['omissions'],'restricted file omitted')
    check('受限正文不进入归档' not in ''.join(archive.read(name).decode() for name in archive.namelist()),'no excluded source bytes')
browser=load('document-qa-browser.json')
check(browser['verificationId']==run and browser['result']=='PASS_F0401_DOCUMENT_QA_BROWSER' and len(browser['checks'])==4,'current dual-app browser')
check(browser['externalRequests']==browser['realCloudCalls']==browser['modelCalls']==0 and not browser['pageErrors'],'browser isolation')
http=load('tool-http.json')
check(http['verificationId']==run and http['result'].startswith('PASS') and http['externalRequests']==http['realCloudCalls']==http['modelCalls']==0,'current tool HTTP')
ledger=load('ledger.json')
check(ledger['objects']==ledger['dispatches']==[],'objects reclaimed and no dispatch')
sources={s['kind']:s for s in ledger['sources']}
runs={s['id']:s for s in ledger['runs']}
check(set(sources)=={'asset','course'} and len(runs)==2,'actual own and course source rows')
check(runs[sources['asset']['run_id']]['error_code']=='AUTHORIZATION_REVOKED','dependent run revoked')
check(runs[sources['course']['run_id']]['state']=='queued' and runs[sources['course']['run_id']]['owner_id']=='fixture-learner','authorized current learn reference queued')
execution=load('document-qa-execution.json')
check(execution['verificationId']==run and execution['result']=='PASS_F0402_DOCUMENT_QA_WORKER' and len(execution['checks'])==5,'current worker browser')
check(execution['fixtureCalls']==r['fixtureProviderCalls']==2,'two loopback provider calls')
check(execution['artifactRouteChecks']==3,'three built artifact route checks')
check(execution['ownerExportRoute']=='AUTH_REQUIRED','built export route denies unsigned requests')
check(execution['externalRequests']==execution['realCloudCalls']==execution['modelCalls']==0 and not execution['pageErrors'],'worker isolation')
execution_ledger=load('execution-ledger.json')
check(len(execution_ledger['dispatches'])==2 and not execution_ledger['objects'],'worker dispatches and object reclamation')
check(len(execution_ledger['runs'])==2 and all(r['state']=='succeeded' for r in execution_ledger['runs']),'durable success')
for item in load('predecessors.json'):
    file=OUT/item['sealedFile']
    check(digest(file.read_bytes())==item['sha256'] and json.loads(file.read_text())['sha']==item['sha'],item['task'])
gates=load('gates.json')
check(gates['L1-G-F']['scopeSha']=='039cd7331af6616e2c1eb9e3745164743489be14' and all(s=='NOT_RUN' for k,s in gates.items() if k!='L1-G-F'),'phase boundaries')
client=load('client-boundary.json')
check(client['sha']==sha and client['verificationId']==run and client['files'] and all(not f['forbiddenMatches'] for f in client['files']),'bundle isolation')
with tarfile.open(OUT/'raw-logs.tar.gz') as archive:
    names=archive.getnames()
    check(sum(n.startswith('formal/') and n.endswith('.log') for n in names)==14,'command and dual-server logs')
    old=[n for n in names if n.startswith('prior-formal/') and n.endswith('/receipt.json')]
    check(any(json.load(archive.extractfile(n))['result']=='FAIL' for n in old),'initial failed run preserved')
manifest=load('manifest.json')['files']
check({x['file'] for x in manifest}=={p.name for p in OUT.iterdir() if p.is_file() and p.name not in ('manifest.json','meta-checks.json')},'manifest inventory')
for entry in manifest:
    check(digest((OUT/entry['file']).read_bytes())==entry['sha256'],entry['file'])
changed=load('changed-files.json')
check(all(x.startswith('zhiqiranxyz/') for x in changed['files']),'allowed scope')
if '--index' in sys.argv:
    actual=git('diff','--cached','--name-only','-z',changed['baselineSha']).decode().strip('\0').split('\0')
    check(set(actual)==set(changed['files']),'exact committed and staged scope')
    check(not any('/docs/execution/' in x and not x.startswith('zhiqiranxyz/docs/execution/tool/L2-F05-02/') for x in actual),'historical evidence unchanged')
    for item in load('task-document-inputs.json'):
        check(digest(git('show',':'+item['file']))==item['candidateSha256'],item['file'])
    plan=git('show',':zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').decode()
    check(len(re.findall(r'^- \[x\] <a id="task-l[123]-[fip][0-9]{2}-[0-9]{2}"',plan,re.M))==47,'47 completed subtasks')
    block=plan.split('#### L2-F05：',1)[1].split('<a id="task-l2-f06"',1)[0]
    check('task_status：`IN_PROGRESS`' in block and '- [x] <a id="task-l2-f05-01"' in block and
          '- [x] <a id="task-l2-f05-02"' in block and '- [ ] <a id="task-l2-f05-03"' in block,'F05 package status')
result={'result':'PASS_TASK_EVIDENCE_ONLY','checks':checks,'sha':sha,'verificationId':run,
        'manifestSha256':digest((OUT/'manifest.json').read_bytes())}
if '--write' in sys.argv:
    (OUT/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
