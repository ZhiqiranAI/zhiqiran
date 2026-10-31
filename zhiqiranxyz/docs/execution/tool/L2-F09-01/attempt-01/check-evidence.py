#!/usr/bin/env python3
"""Read-only task-scoped evidence audit; not an L2 Gate or stage runner."""
from pathlib import Path
import hashlib,json,subprocess,re
D=Path(__file__).resolve().parent
R=next(p for p in D.parents if (p/'.git').exists())
A=R/'zhiqiranxyz/apps/tool'
read=lambda name:json.loads((D/name).read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
git=lambda *args:subprocess.check_output(['git',*args],cwd=R)
def require(ok,code):
 if not ok:raise AssertionError(code)
receipt=read('receipt.json');v=read('vitest.json');www=read('www-vitest.json');http=read('http-receipt.json')
require(receipt['result']=='PASS_F0901_CONTROLLED' and receipt['task']=='L2-F09-01','TASK_RECEIPT')
require(receipt['sha']=='28104f40990c48c9fb8f86d9adea7fb35530056b' and receipt['dirty'] is True,'SOURCE_BINDING')
require(receipt['gate']=='NOT_RUN' and receipt['nextTask']=='L2-F09-02','BOUNDARY')
require([c['label'] for c in receipt['commands']]==['check','test','build','http','www'] and all(c['exit']==0 and c['signal'] is None for c in receipt['commands']),'COMMANDS')
for report,count,files in [(v,19,4),(www,21,11)]:
 require(report['success'] and report['numTotalTests']==count==report['numPassedTests'] and not any(report.get(k,0) for k in ['numFailedTests','numPendingTests','numTodoTests']) and len(report['testResults'])==files,'NONEMPTY_TESTS')
 require(all(f['assertionResults'] and all(t['status']=='passed' for t in f['assertionResults']) for f in report['testResults']),'SKIP_OR_FAILURE')
require(http['verificationId']==receipt['verificationId'] and http['result']=='PASS_TOOL_F0901_LOCAL_HTTP_BROWSER_WORKER' and len(http['checks'])==7,'HTTP')
require(all(http[k]==0 for k in ['externalRequests','modelCalls','realCloudCalls']) and http['worker']['completedProbes']==1 and http['worker']['modelCalls']==0 and http['worker']['realCloudCalls']==0 and http['worker']['cookiesRetained'] is False,'ZERO_CLOUD_MODEL_WORKER')
inputs=read('source-inputs.json')
require(sha(json.dumps(inputs,ensure_ascii=False,separators=(',',':')).encode())==receipt['sourceDigest'],'SOURCE_INVENTORY_DIGEST')
for item in inputs:
 f=(A/item['file']).resolve();p=str(f.relative_to(R));data=f.read_bytes()
 require(sha(data)==item['sha256'] and sha(git('show',receipt['sha']+':'+p))==item['sha256'],'SOURCE_CHANGED:'+p)
require(sha((R/'pnpm-lock.yaml').read_bytes())==receipt['rootLockDigest']==sha(git('show','8b226c30:pnpm-lock.yaml')),'ROOT_LOCK_CHANGED')
require(sha((A/'pnpm-lock.yaml').read_bytes())==receipt['appLockDigest']==read('dependency-baseline.json')['appLockSha256'],'APP_LOCK_CHANGED')
assertions=read('assertions.json');require(len(assertions)==15 and len({a['id'] for a in assertions})==15,'ASSERTIONS')
for a in assertions:
 require(a['verificationId']==receipt['verificationId'] and a['sourceCommit']==receipt['sha'] and a['status']=='PASS_CURRENT_CONTROLLED','ASSERTION_BINDING')
 for i in a['implementations']:require(sha((R/i['file']).read_bytes())==i['sha256'],'IMPLEMENTATION_CHANGED')
 for t in a['tests']:
  report=read(t['report']);require(any(x['fullName']==t['test'] and x['status']=='passed' for f in report['testResults'] if f['name']==str(R/t['file']) for x in f['assertionResults']),'UNPROVEN_BRANCH')
 require(all(c in http['checks'] for c in a['httpChecks']),'UNPROVEN_HTTP')
old=read('preserved-inputs.json');require(old['count']==len(old['files'])==1640,'LEGACY_COUNT')
for x in old['files']:
 data=(R/x['path']).read_bytes()
 require(sha(data)==x['sha256'] and hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==x['gitBlob'],'LEGACY_CHANGED:'+x['path'])
require(read('prior-attempt/receipt.json')['result']=='FAIL' and read('prior-attempt/receipt.json')['failure']=='MISSING_CURRENT_HTTP_WORKER_EVIDENCE','OLD_FAILURE_LOST')
require(read('unverified.json')['status']=='NOT_RUN' and len(read('unverified.json')['items'])==8,'HANDOFF')
require('NOT_COMPLETED' in read('dependency-baseline.json')['packageManagerCheck'] and read('toolchain.json')['upstreamCore']['sourceImported'] is False,'INSTALL_OR_CORE_OVERCLAIM')
# Document hashes use the task-only Git index (also equals HEAD after evidence commit).
documents=read('task-document-inputs.json')
for x in documents:require(sha(git('show',':'+x['file']))==x['sha256'],'TASK_DOC_INDEX_CHANGED:'+x['file'])
plan=git('show',':zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').decode()
require('v2.3.31' in plan.splitlines()[2] and '25个子任务DONE' in plan and '89个子任务NOT_STARTED' in plan,'TASK_COUNTS')
require(len(re.findall(r'^- \[x\] <a id="task-',plan,re.M))==25,'CHECKBOX_COUNT')
card=plan.split('#### L2-F09：',1)[1].split('<a id="task-l2-f10">',1)[0]
require('task_status：`IN_PROGRESS`' in card and '- [x] <a id="task-l2-f09-01">' in card and all('- [ ] <a id="task-l2-f09-'+n+'">' in card for n in ['02','03']),'F09_STATUS')
require(sha((R/'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md').read_bytes())=='b87390390278761227088289793ef139f99eab3b3dea026b2f43081fb0191fa2','PARALLEL_PRD_CHANGED')
require(all(p.startswith('zhiqiranxyz/') for p in git('diff','--name-only','-z','8b226c30').decode().split('\0') if p),'SCOPE')
for x in read('evidence-files.json'):
 require(sha((D/x['file']).read_bytes())==x['sha256'],'EVIDENCE_CHANGED:'+x['file'])
for doc in ['review.md']:
 for link in re.findall(r'\]\(([^)]+)\)',(D/doc).read_text()):
  if not link.startswith(('http','#')):require((D/link.split('#')[0]).exists(),'BROKEN_LINK:'+link)
print(json.dumps({'result':'PASS_TASK_EVIDENCE_ONLY','source':receipt['sha'],'verificationId':receipt['verificationId'],'toolTests':19,'wwwTests':21,'httpGroups':7,'mappedDefinitions':15,'preservedFiles':1640,'realCloudCalls':0,'gate':'NOT_RUN','nextTask':'L2-F09-02'}))
