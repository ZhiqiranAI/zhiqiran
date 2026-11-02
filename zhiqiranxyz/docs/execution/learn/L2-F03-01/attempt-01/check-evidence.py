# coding: utf-8
#!/usr/bin/env python3
"""Read-only functional receipt/hash/scope verification, plus a generated meta report."""
from pathlib import Path
import json,hashlib,subprocess,sys,tarfile
OUT=Path(__file__).resolve().parent;ROOT=OUT.parents[5];APP=ROOT/'zhiqiranxyz/apps/learn';checks=0
h=lambda b:hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def check(ok,note):
 global checks
 assert ok,note
 checks+=1
r=load(OUT/'receipt.json');check(r['task']=='L2-F03-01'and r['result']=='PASS_F_CONTROLLED'and r['sourceBound'],'source-bound task receipt');check(r['packageComplete']==False and r['nextTask']=='L2-F03-02'and r['gateResult']=='NOT_RUN','no package or gate promotion');check(r['node']=='v24.22.1'and r['adapterMode']=='fixture'and r['realCloudCalls']==0,'local runtime');check(len(r['commands'])==11 and all(c['exit']==0 and not c['signal']for c in r['commands']),'all formal commands passed');check(r['testCount']==571,'actual test count')
source=load(OUT/'source-inputs.json')
for item in source:
 path=(APP/item['file']).resolve();check(h(path.read_bytes())==item['sha256'],'source '+item['file']);check(h(subprocess.check_output(['git','show',r['sha']+':'+str(path.relative_to(ROOT))],cwd=ROOT))==item['sha256'],'committed source '+item['file'])
check(subprocess.run(['git','merge-base','--is-ancestor',r['sha'],'HEAD'],cwd=ROOT,stdout=subprocess.DEVNULL).returncode==0,'source commit ancestor')
report=load(OUT/'vitest.json');check(report['numTotalTests']==report['numPassedTests']==571 and report['numPendingTests']==0 and report['numFailedTests']==0,'full tests without skipped cases');check(len(report['testResults'])==63,'63 test files');names=[a['fullName']for f in report['testResults']for a in f['assertionResults']];required=load(OUT/'required-tests.json');check(len(required)==53 and len(set(required))==53,'53 distinct task cases')
for n in required:check(n in names,'required case '+n)
assertions=load(OUT/'assertions.json');check(len(assertions)==571 and len({a['caseId']for a in assertions})==571,'unique file and case IDs');check(sum(a['task']=='L2-F03-01'for a in assertions)==53,'new cases are separate from historical regressions')
for a in assertions:check(a['sha']==r['sha']and a['verificationId']==r['verificationId']and a['status']=='passed','case bound '+a['caseId'])
for name,result in [('self','PASS_L20101_SELF_ENTITLEMENTS_BROWSER'),('study','PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER'),('prerequisites','PASS_L20103_PREREQUISITE_BROWSER'),('goals','PASS_L20201_MANUAL_GOALS_BROWSER'),('continuation','PASS_L20202_ACCOUNT_CONTINUATION_BROWSER'),('recovery','PASS_L20203_CONTINUATION_RECOVERY_BROWSER'),('attempts','PASS_L20301_ATTEMPTS_BROWSER')]:
 p=load(OUT/(name+'-browser.json'));check(p['result']==result and p['verificationId']==r['verificationId'],'browser '+name);check(p['realCloudCalls']==p.get('modelCalls',p.get('realModelCalls'))==p['externalRequests']==0 and p['pageErrors']==[],'zero external/error '+name);check((OUT/(name+'-ledger.json')).is_file(),'database observer '+name)
browser=load(OUT/'attempts-browser.json');check(len(browser['checks'])==7,'seven new browser checks');ledger=load(OUT/'attempts-ledger.json');check(len(ledger['attempts'])==4 and len(ledger['receipts'])==1 and ledger['receipts'][0]['kind']=='submission'and ledger['outcomes']==[],'independent practice and course submission preserve pending rule/mentor');check(all(a['state']=='submitted'for a in ledger['attempts']),'actual immutable submissions');check(any(a['task_id']is None for a in ledger['attempts']),'no invented enrollment for personal practice');check(ledger['files'][0]['state']=='ready','verified stored source attachment')
for name in ['edition-http','teaching-http','f0801-http']:check(load(OUT/(name+'.json'))['verificationId']==r['verificationId'],'current original HTTP '+name)
prior=load(OUT/'predecessor-full-f02.json');candidate=load(OUT/'predecessor-f02-candidate.json');check(prior['sha']=='85ce60e8ee9f71b882386c7904268b7aa28f8b19'and prior['sourceBound']and prior['packageComplete']and prior['result']=='PASS_F_CONTROLLED','full F02 prerequisite');check(candidate['sha']==prior['sha']and candidate['verificationId']==prior['verificationId']and candidate['gate']=='NOT_RUN','F02 candidate scope');check(h((OUT/'predecessor-full-f02.json').read_bytes())==r['attemptPredecessor']['sha256'],'exact predecessor receipt');check(h((OUT/'predecessor-f02-candidate.json').read_bytes())==r['attemptPredecessor']['candidateSha256'],'exact predecessor candidate')
for x in load(OUT/'preserved-inputs.json')['inputs']:check(h((ROOT/x['file']).read_bytes())==x['sha256'],'preserved historical input '+x['file'])
for x in load(OUT/'task-document-inputs.json'):
 candidate=subprocess.check_output(['git','show',':'+x['file']],cwd=ROOT);check(h(candidate)==x['taskOnlyCandidateSha256'],'only task document changes staged '+x['file'])
plan=subprocess.check_output(['git','show',':zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md'],cwd=ROOT).decode();import re
check(len(re.findall(r'^- \[x\] <a id="task-l[123]-[fip][0-9]{2}-[0-9]{2}"',plan,re.M))==40,'40 completed subtasks in task-only plan');check('- [x] <a id="task-l2-f03-01"'in plan and '- [ ] <a id="task-l2-f03-02"'in plan and '- [ ] <a id="task-l2-f03-03"'in plan,'only01 complete');block=plan[plan.index('### L2-F03：'):plan.index('<a id="task-l2-f04"')];check('task_status：`IN_PROGRESS`'in block,'F03 remains in progress')
check(h((APP/'db/initialization/023-personal-attempts.sql').read_bytes())==h((OUT/'forward-023.sql').read_bytes()),'explicit migration copied exactly');check(load(OUT/'handoff.json')['nextTask']=='L2-F03-02'and not load(OUT/'handoff.json')['packageComplete'],'handoff boundary');gates=load(OUT/'gates.json');check(gates['L1-G-F']['scopeSha']=='039cd7331af6616e2c1eb9e3745164743489be14'and all(v=='NOT_RUN'for k,v in gates.items()if k!='L1-G-F'),'original gate only')
client=load(OUT/'client-boundary.json');check(client['sha']==r['sha']and client['verificationId']==r['verificationId']and client['files']and all(not f['forbiddenMatches']for f in client['files']),'private server code absent from final client bundle')
with tarfile.open(OUT/'raw-logs.tar.gz')as a:
 members=a.getnames();check(sum(n.startswith('formal/')and n.endswith('.log')for n in members)>=18,'formal and browser raw logs retained');check(any(n.startswith('failed-or-interrupted/')for n in members),'failures not overwritten');check('development/l20301-regression.json'in members,'initial three failed regressions retained')
for item in load(OUT/'manifest.json')['files']:check(h((OUT/item['file']).read_bytes())==item['sha256'],'sealed evidence '+item['file'])
changed=load(OUT/'changed-files.json');check(all(p.startswith('zhiqiranxyz/')for p in changed['files']),'allowed path boundary');actual=subprocess.check_output(['git','diff','--cached','--name-only','-z',changed['baseline']],cwd=ROOT).decode().strip('\0').split('\0');check(set(actual)==set(changed['files']),'all and only recorded task changes in index')
result={'result':'PASS_TASK_EVIDENCE_ONLY','checks':checks,'sha':r['sha'],'verificationId':r['verificationId'],'manifestSha256':h((OUT/'manifest.json').read_bytes()),'scope':'Receipt,case IDs,hashes,source/observer bindings,scope and preserved-input checks; not independent functional tests or a new Gate'}
if '--write'in sys.argv:(OUT/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
