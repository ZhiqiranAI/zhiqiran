# coding: utf-8
"""Metadata/source/preservation audit only; never connects providers or accepts a Gate."""
from pathlib import Path
import json,hashlib,subprocess,re,tarfile,struct
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/learn'
load=lambda p:json.loads(p.read_text());sha=lambda b:hashlib.sha256(b).hexdigest();checks=[]
def check(name,value):
 if not value:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');meta=load(here/'acceptance.json');report=load(here/'vitest.json');required=load(here/'required-tests.json');mapping=load(here/'assertions.json')
check('source-bound F subtask only',r['task']=='L2-F01-01' and r['stage']=='F' and r['adapterMode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F_CONTROLLED' and r['packageComplete'] is False and r['gateResult']=='NOT_RUN' and r['nextTask']=='L2-F01-02' and r['node']=='v24.22.1')
check('five commands all exit0',[x['label'] for x in r['commands']]==['check','test','build','http','self-entitlements-browser'] and all(x['exit']==0 and x['signal'] is None for x in r['commands']))
check('379 tests49 files no skip/todo',report['success'] and report['numTotalTests']==report['numPassedTests']==379 and len(report['testResults'])==49 and not report['numFailedTests'] and not report['numPendingTests'] and not report['numTodoTests'])
names=[a['fullName'] for f in report['testResults'] for a in f['assertionResults']]
check('exact 21 applicable assertions',len(required)==len(set(required))==21 and set(required).issubset(names) and required==load(app/'acceptance/l20101-tests.json') and len(r['assertions'])==21 and set(r['assertions'])=={n.split(' ')[0] for n in required})
check('all tests mapped to same run and379 names',len(mapping)==len(names)==379 and len({x['caseId']for x in mapping})==379 and len(set(names))==375 and {x['testName']for x in mapping}==set(names) and all(x['status']=='passed' and x['sha']==r['sha'] and x['verificationId']==r['verificationId'] for x in mapping) and sum(x['task']=='L2-F01-01' for x in mapping)==21 and sum(x['task']=='L1_REGRESSION' for x in mapping)==358)
inputs=load(here/'source-inputs.json')
for x in inputs:
 p=(app/x['file']).resolve();check('current source:'+x['file'],sha(p.read_bytes())==x['sha256']);blob=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root);check('committed source:'+x['file'],sha(blob)==x['sha256'])
source=[x for x in inputs if x['file'] not in r['configDigests']];check('exact joined source digest',sha('\n'.join(x['file']+':'+x['sha256'] for x in source).encode())==r['sourceDigest'])
for f,d in r['configDigests'].items():check('config:'+f,sha((app/f).read_bytes())==d)
check('root lock unchanged',sha((root/'pnpm-lock.yaml').read_bytes())==r['lockDigest'])
gate=load(here/'predecessor-gate.json');pr=r['predecessor'];check('exact historical Gate predecessor',gate['sha']==pr['sha']=='039cd7331af6616e2c1eb9e3745164743489be14' and gate['result']==pr['result']=='PASS' and gate['admission']==pr['admission']=='READY' and sha((here/'predecessor-gate.json').read_bytes())==pr['sha256']=='1ebc7cd04f73dc8293785de2326159d883605b940ec992c0d2866438bf2183f0')
check('acceptance binding and no package promotion',meta['task']==r['task'] and meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'] and meta['packageComplete'] is False and meta['gate']=='NOT_RUN' and meta['nextTask']=='L2-F01-02')
check('SQL017 exact and additive',(here/'forward-017.sql').read_bytes()==(app/'db/initialization/017-self-entitlements.sql').read_bytes() and 'ADD COLUMN IF NOT EXISTS' in (here/'forward-017.sql').read_text() and 'learn_self_stop_jobs' in (here/'forward-017.sql').read_text())
p=load(here/'self-browser.json');ledger=load(here/'ledger.json');check('same-run actual browser proof',p['result']=='PASS_L20101_SELF_ENTITLEMENTS_BROWSER' and p['verificationId']==r['verificationId'] and len(p['checks'])==7 and not p['pageErrors'] and not p['externalRequests'] and p['gate']=='NOT_RUN')
check('two actual personal enrollments no class or session',len(ledger['enrollments'])==2 and len({e['id'] for e in ledger['enrollments']})==2 and ledger['classes']==ledger['sessions']==0 and all(e['class_id'] is None and e['mode']=='self_paced_online' and e['active'] for e in ledger['enrollments']))
audit={x['action']:x['n'] for x in ledger['audit']};check('no duplicate claim or replacement enrollment',audit=={'self.claim':2,'self.grant':1,'self.revoke':1} and sorted(e['self_revision']for e in ledger['enrollments'])==[1,3] and any(g['id']=='local-goal' and g['user_id']=='fixture-learner' for g in ledger['goals']))
check('controlled clock scope explicitly limited','owner-only' in meta['clockEvidence'] and 'Browser actual claims occur same day' in meta['clockEvidence'] and any(n.startswith('L20101-SEVEN-DAYS')for n in required) and any(n.startswith('L20101-SQL')for n in required))
for name,width in [('self-1366.png',1366),('self-390.png',390)]:
 b=(here/name).read_bytes();check('full actual screenshot:'+name,b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])[0]==width and struct.unpack('>II',b[16:24])[1]>=844)
for f,expected in [('edition-http.json','PASS_LOCAL_EDITION_HTTP_BROWSER'),('teaching-http.json','PASS_LOCAL_TEACHING_HTTP_BROWSER'),('f0801-http.json','PASS_LOCAL_OPERATIONS_HTTP_BROWSER')]:
 q=load(here/f);check('legacy actual HTTP:'+f,q['verificationId']==r['verificationId'] and q['result']==expected and not q.get('realCloudCalls'))
check('no true clouds or models',not r['realCloudCalls'] and not p['modelCalls'] and not p['realCloudCalls'] and not ledger['modelCalls'] and not ledger['realCloudCalls'] and not meta['modelCalls'] and not meta['realCloudCalls'])
env=load(here/'environment.json');check('SDK recovery not clean target install',env['networkCalls']==0 and env['cleanInstall']=='NOT_RUN' and env['nativePostgres']=='NOT_RUN' and env['sdkMainVersions']=={'ali-oss':'6.23.0','@alicloud/credentials':'2.4.5','@types/ali-oss':'6.23.3'})
handoff=load(here/'handoff.json');check('remaining work not promoted',handoff['gate']=='NOT_RUN' and len(handoff['items'])==6 and all(x['status']=='NOT_RUN' for x in handoff['items']))
old=load(here/'preserved-inputs.json');check('1741 pre-task inputs',len(old['inputs'])==1741)
for x in old['inputs']:check('old bytes:'+x['file'],sha((root/x['file']).read_bytes())==x['sha256'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F01：')[1].split('<a id="task-l2-f02">')[0]
check('task card only01 DONE', '- task_status：`IN_PROGRESS`' in card and '"L2-F01-01":"DONE"' in card and '- [x] <a id="task-l2-f01-01">' in card and all('"L2-F01-0'+str(i)+'":"NOT_STARTED"' in card and '- [ ] <a id="task-l2-f01-0'+str(i)+'">' in card for i in [2,3]) and '下一可执行 **L2-F01-02**' in plan)
check('current parallel-draft counters','34个子任务DONE' in plan and '92个子任务NOT_STARTED' in plan and '42个工作包' in plan and '126个执行子任务' in plan and 'L2-F01一包IN_PROGRESS、其余30包NOT_STARTED' in plan)
for d in load(here/'task-document-inputs.json'):check('current document:'+d['file'],sha((root/d['file']).read_bytes())==d['worktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz') as archive:
 entries=archive.getnames();check('all formal and development raw logs',all('formal/'+x['label']+'.log' in entries for x in r['commands']) and 'self-browser/server.log' in entries and 'development/l20101-tests1.log' in entries)
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('review link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('authorized task scope only',all(f.startswith('zhiqiranxyz/') for f in changed['files']) and 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md' not in changed['files'])
manifest=load(here/'manifest.json');check('all sealed evidence enumerated',{x['file']for x in manifest['files']}=={p.name for p in here.iterdir()if p.is_file()and p.name not in ['manifest.json','meta-checks.json']})
for x in manifest['files']:check('sealed file:'+x['file'],sha((here/x['file']).read_bytes())==x['sha256'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':379,'taskTests':21,'packageComplete':False,'preservedFiles':len(old['inputs']),'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN'}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
