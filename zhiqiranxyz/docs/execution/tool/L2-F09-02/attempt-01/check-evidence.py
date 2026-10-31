#!/usr/bin/env python3
"""Read-only task proof audit. Not a stage runner or Gate signature."""
from pathlib import Path
import json,hashlib,subprocess,re
D=Path(__file__).resolve().parent;R=next(p for p in D.parents if (p/'.git').exists());A=R/'zhiqiranxyz/apps/tool'
read=lambda n:json.loads((D/n).read_text());sha=lambda b:hashlib.sha256(b).hexdigest();git=lambda *a:subprocess.check_output(['git',*a],cwd=R)
def check(ok,code):
 if not ok:raise AssertionError(code)
r=read('receipt.json');v=read('vitest.json');w=read('www-vitest.json');http=read('http-receipt.json');proc=read('process/receipt.json')
check(r['sha']=='5fcd9ac92b60f0234608554aac0a1c3e1e64bd12' and r['dirty'] is True,'SOURCE')
check(r['task']=='L2-F09-02' and r['result']=='PASS_F0902_CONTROLLED' and r['gate']=='NOT_RUN' and r['nextTask']=='L2-F09-03','TASK_BOUNDARY')
check([x['label'] for x in r['commands']]==['check','test','build','http','www','persistence'] and all(x['exit']==0 and x['signal'] is None for x in r['commands']),'COMMANDS')
for j,n,f in [(v,55,5),(w,21,11)]:
 check(j['success'] and j['numTotalTests']==j['numPassedTests']==n and len(j['testResults'])==f and not any(j.get(k,0) for k in ['numFailedTests','numPendingTests','numTodoTests']),'NONEMPTY_CURRENT_TESTS')
 check(all(x['assertionResults'] and all(a['status']=='passed' for a in x['assertionResults']) for x in j['testResults']),'SKIPPED_OR_FAILURE')
inputs=read('source-inputs.json');check(sha(json.dumps(inputs,ensure_ascii=False,separators=(',',':')).encode())==r['sourceDigest'],'SOURCE_DIGEST')
for x in inputs:
 f=(A/x['file']).resolve();p=str(f.relative_to(R));check(sha(f.read_bytes())==x['sha256']==sha(git('show',r['sha']+':'+p)),'STALE_INPUT:'+p)
check(sha((R/'pnpm-lock.yaml').read_bytes())==r['rootLockDigest']==sha(git('show','93b43f3:pnpm-lock.yaml')),'ROOT_LOCK')
check(sha((A/'pnpm-lock.yaml').read_bytes())==r['appLockDigest']==read('dependency-baseline.json')['appLockSha256'],'APP_LOCK')
check(http['verificationId']==r['verificationId'] and len(http['checks'])==7 and all(http[k]==0 for k in ['externalRequests','realCloudCalls','modelCalls']) and http['worker']['completedProbes']==1,'HTTP_CURRENT')
check(proc==read('persistence-receipt.json') and proc['verificationId']==r['verificationId'] and proc['result']=='PASS_F0902_DURABLE_PROCESS_RESTART' and proc['realCloudCalls']==proc['realModelCalls']==0,'PROCESS_CURRENT')
ps={p['phase']:p for p in proc['phases']};check(list(ps)==['create','complete','inspect','crash','recover','reconcile'],'PHASES')
check(ps['crash']['signal']=='SIGKILL' and ps['crash']['exit'] is None and ps['crash']['sendIntentDurable'] is True and ps['crash']['transportInvocations']==0,'REAL_LOCAL_CRASH')
check(ps['complete']['transportInvocations']==1 and ps['inspect']['successes']==ps['inspect']['attempts']==1,'DURABLE_SUCCESS_REPLAY')
check(ps['recover']['state']=='uncertain' and ps['recover']['providerSeats']==1 and not ps['recover']['successReserved'] and not ps['recover']['successCharged'],'UNRESOLVED_SEAT')
check(ps['reconcile']['state']=='uncertain' and ps['reconcile']['providerSeats']==0 and not ps['reconcile']['successCharged'] and 'fixture' in ps['reconcile']['evidenceSource'],'END_SEPARATE_PARENT')
check(all(p['exit']==0 and p['signal'] is None for p in proc['phases'] if p['phase']!='crash'),'PHASE_EXITS')
rows=read('assertions.json');check(len(rows)==38 and len({a['id'] for a in rows})==38,'DEFINITIONS');covered=set()
for row in rows:
 check(row['sourceCommit']==r['sha'] and row['verificationId']==r['verificationId'] and row['result']=='PASS_CURRENT_CONTROLLED','DEFINITION_BINDING')
 for x in row.get('tests',[]):
  check(any(x['test']==t['fullName'] and t['status']=='passed' for f in v['testResults'] if f['name']==str(R/x['file']) for t in f['assertionResults']),'UNPROVEN_TEST');covered.add(x['test'])
 for x in row.get('implementationRefs',[]):check(sha((R/x['file']).read_bytes())==x['sha256'],'IMPLEMENTATION_DIGEST')
check(covered=={t['fullName'] for f in v['testResults'] for t in f['assertionResults']},'OMITTED_TEST_MAPPING')
old=read('preserved-inputs.json');check(old['count']==len(old['files'])==1669,'LEGACY_COUNT')
for x in old['files']:
 b=(R/x['path']).read_bytes();check(sha(b)==x['sha256'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==x['gitBlob'],'LEGACY_CHANGED:'+x['path'])
check(read('prior-attempt/receipt.json')['result']=='FAIL' and read('prior-attempt/receipt.json')['failure']=='COMMAND_FAILED:http','FAILURE_PRESERVED')
check(read('prior-candidate/receipt.json')['sha']=='8c8bd1f1233000d9e562558aa988a9efb7bc770c' and read('prior-candidate/receipt.json')['result']=='PASS_F0902_CONTROLLED' and 'ORIGINAL_SCOPE_ONLY' in (D/'prior-candidate/scope.txt').read_text(),'PRIOR_SCOPE_PRESERVED')
check(read('unverified.json')['status']=='NOT_RUN' and len(read('unverified.json')['items'])==8,'HANDOFF')
for x in read('task-document-inputs.json'):check(sha(git('show',':'+x['file']))==x['sha256'],'STAGED_TASK_DOC:'+x['file'])
plan=git('show',':zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').decode();check('v2.3.32' in plan.splitlines()[2] and '26个子任务DONE' in plan and '88个子任务NOT_STARTED' in plan and len(re.findall(r'^- \[x\] <a id="task-',plan,re.M))==26,'PLAN_COUNTS')
card=plan.split('#### L2-F09：',1)[1].split('<a id="task-l2-f10">',1)[0];check('task_status：`IN_PROGRESS`' in card and all('- [x] <a id="task-l2-f09-'+n+'">' in card for n in ['01','02']) and '- [ ] <a id="task-l2-f09-03">' in card,'F09_NOT_DONE')
check(sha((R/'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md').read_bytes())=='b87390390278761227088289793ef139f99eab3b3dea026b2f43081fb0191fa2','PARALLEL_PRD_PRESERVED')
check(all(p.startswith('zhiqiranxyz/') for p in git('diff','--name-only','-z','93b43f3').decode().split('\0') if p),'SCOPE')
for x in read('evidence-files.json'):check(sha((D/x['file']).read_bytes())==x['sha256'],'EVIDENCE_CHANGED:'+x['file'])
for link in re.findall(r'\]\(([^)]+)\)',(D/'review.md').read_text()):
 if not link.startswith(('http','#')):check((D/link.split('#')[0]).exists(),'BROKEN_LINK:'+link)
print(json.dumps({'result':'PASS_TASK_EVIDENCE_ONLY','task':'L2-F09-02','source':r['sha'],'verificationId':r['verificationId'],'toolTests':55,'wwwTests':21,'httpGroups':7,'processPhases':6,'definitions':38,'preservedFiles':1669,'cloudCalls':0,'gate':'NOT_RUN','next':'L2-F09-03'}))
