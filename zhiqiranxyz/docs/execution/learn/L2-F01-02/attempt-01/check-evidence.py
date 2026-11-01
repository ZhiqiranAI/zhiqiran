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
check('source-bound F subtask only',r['task']=='L2-F01-02' and r['stage']=='F' and r['adapterMode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F_CONTROLLED' and r['packageComplete'] is False and r['gateResult']=='NOT_RUN' and r['nextTask']=='L2-F01-03' and r['node']=='v24.22.1')
check('six commands all exit0',[x['label'] for x in r['commands']]==['check','test','build','http','self-entitlements-browser','study-media-browser'] and all(x['exit']==0 and x['signal'] is None for x in r['commands']))
check('401 tests51 files no skip/todo',report['success'] and report['numTotalTests']==report['numPassedTests']==401 and len(report['testResults'])==51 and not report['numFailedTests'] and not report['numPendingTests'] and not report['numTodoTests'])
names=[a['fullName'] for f in report['testResults'] for a in f['assertionResults']]
check('exact 22 applicable assertions',len(required)==len(set(required))==22 and set(required).issubset(names) and required==load(app/'acceptance/l20102-tests.json') and len(r['assertions'])==22 and set(r['assertions'])=={n.split(' ')[0] for n in required})
check('all tests mapped to same run and401 cases',len(mapping)==len(names)==401 and len({x['caseId']for x in mapping})==401 and len(set(names))==397 and {x['testName']for x in mapping}==set(names) and all(x['status']=='passed' and x['sha']==r['sha'] and x['verificationId']==r['verificationId'] for x in mapping) and sum(x['task']=='L2-F01-02' for x in mapping)==22 and sum(x['task']=='PREVIOUS_REGRESSION' for x in mapping)==379)
inputs=load(here/'source-inputs.json')
for x in inputs:
 p=(app/x['file']).resolve();check('current source:'+x['file'],sha(p.read_bytes())==x['sha256']);blob=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root);check('committed source:'+x['file'],sha(blob)==x['sha256'])
source=[x for x in inputs if x['file'] not in r['configDigests']];check('exact joined source digest',sha('\n'.join(x['file']+':'+x['sha256'] for x in source).encode())==r['sourceDigest'])
for f,d in r['configDigests'].items():check('config:'+f,sha((app/f).read_bytes())==d)
check('root lock unchanged',sha((root/'pnpm-lock.yaml').read_bytes())==r['lockDigest'])
gate=load(here/'predecessor-gate.json');pr=r['predecessor'];check('exact historical Gate predecessor',gate['sha']==pr['sha']=='039cd7331af6616e2c1eb9e3745164743489be14' and gate['result']==pr['result']=='PASS' and gate['admission']==pr['admission']=='READY' and sha((here/'predecessor-gate.json').read_bytes())==pr['sha256']=='1ebc7cd04f73dc8293785de2326159d883605b940ec992c0d2866438bf2183f0')
check('acceptance binding and no package promotion',meta['task']==r['task'] and meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'] and meta['packageComplete'] is False and meta['gate']=='NOT_RUN' and meta['nextTask']=='L2-F01-03')
check('SQL018 exact and additive',(here/'forward-018.sql').read_bytes()==(app/'db/initialization/018-study-media.sql').read_bytes() and 'CREATE TABLE IF NOT EXISTS' in (here/'forward-018.sql').read_text() and 'learn_study_invalidate' in (here/'forward-018.sql').read_text())
p=load(here/'self-browser.json');ledger=load(here/'self-ledger.json');check('same-run actual entitlement browser proof',p['result']=='PASS_L20101_SELF_ENTITLEMENTS_BROWSER' and p['verificationId']==r['verificationId'] and len(p['checks'])==7 and not p['pageErrors'] and not p['externalRequests'] and p['gate']=='NOT_RUN')
check('two actual personal enrollments no class or session',len(ledger['enrollments'])==2 and len({e['id'] for e in ledger['enrollments']})==2 and ledger['classes']==ledger['sessions']==0 and all(e['class_id'] is None and e['mode']=='self_paced_online' and e['active'] for e in ledger['enrollments']))
audit={x['action']:x['n'] for x in ledger['audit']};check('no duplicate claim or replacement enrollment',audit=={'self.claim':2,'self.grant':1,'self.revoke':1} and sorted(e['self_revision']for e in ledger['enrollments'])==[1,3] and any(g['id']=='local-goal' and g['user_id']=='fixture-learner' for g in ledger['goals']))
study=load(here/'study-browser.json');media=load(here/'ledger.json')
check('same-run actual media browser',study['result']=='PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER' and study['verificationId']==r['verificationId'] and len(study['checks'])==7 and not study['pageErrors'] and not study['externalRequests'] and not study['realCloudCalls'] and not study['realModelCalls'] and study['gate']=='NOT_RUN')
check('three validated maps four explicit validations no outcomes no downloads',len(media['maps'])==3 and {m['lesson_id']for m in media['maps']}=={'study.text','study.video','study.mixed'} and media['audit']==[{'action':'study.validate','n':4}] and media['taskOutcomes']==media['downloads']==0)
check('actual protected parts requested',all(any(x['path'].endswith('/'+p)for x in study['mediaRequests'])for p in ['segment-0','segment-1','caption-0','caption-1','poster']))
prior=load(here/'entitlement-predecessor.json');ep=r['entitlementPredecessor']
check('exact previous source-bound entitlement receipt',prior['sourceBound'] and prior['result']=='PASS_F_CONTROLLED' and prior['sha']==ep['sha']=='1a13d191609eabba59e5bccd9c542d6678a8a883' and prior['verificationId']==ep['verificationId'] and sha((here/'entitlement-predecessor.json').read_bytes())==ep['sha256']=='3b822df2c72e869d5472055b079575111ed1f289f805609815b6abde2f03db02')
provenance=load(here/'media-provenance.json');check('five synthetic media parts registered',len(provenance['files'])==5 and sum(x.get('durationMs') or 0 for x in provenance['files'])==4000)
for asset in provenance['files']:check('actual fixture bytes:'+asset['file'],sha((app/'content/fixtures/study-media'/asset['file']).read_bytes())==asset['sha256'])
client=load(here/'client-boundary.json');check('static client boundary same source',client['result']=='PASS_STATIC_CLIENT_BOUNDARY_ONLY' and client['sha']==r['sha'] and client['verificationId']==r['verificationId'] and len(client['files'])>0 and all(not x['forbiddenMatches'] for x in client['files']))
for item in client['files']:check('built client bytes:'+item['file'],sha((app/item['file']).read_bytes())==item['sha256'])
for name,width in [('study-1366.png',1366),('study-390.png',390)]:
 b=(here/name).read_bytes();check('full actual screenshot:'+name,b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])[0]==width and struct.unpack('>II',b[16:24])[1]>=844)
for f,expected in [('edition-http.json','PASS_LOCAL_EDITION_HTTP_BROWSER'),('teaching-http.json','PASS_LOCAL_TEACHING_HTTP_BROWSER'),('f0801-http.json','PASS_LOCAL_OPERATIONS_HTTP_BROWSER')]:
 q=load(here/f);check('legacy actual HTTP:'+f,q['verificationId']==r['verificationId'] and q['result']==expected and not q.get('realCloudCalls'))
check('no true clouds or models',not r['realCloudCalls'] and not p['modelCalls'] and not p['realCloudCalls'] and not ledger['modelCalls'] and not ledger['realCloudCalls'] and not meta['modelCalls'] and not meta['realCloudCalls'])
env=load(here/'environment.json');check('controlled local scope not clean target install',env['mode']=='fixture' and not env['credentialSourcesLoaded'] and env['cleanInstall']=='NOT_RUN' and env['nativePostgres']=='NOT_RUN' and not env['dependencyChanges'])
handoff=load(here/'handoff.json');check('remaining work not promoted',handoff['gate']=='NOT_RUN' and len(handoff['items'])==6 and all(x['status']=='NOT_RUN' for x in handoff['items']))
old=load(here/'preserved-inputs.json');check('1769 pre-task inputs',len(old['inputs'])==1769)
for x in old['inputs']:check('old bytes:'+x['file'],sha((root/x['file']).read_bytes())==x['sha256'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F01：')[1].split('<a id="task-l2-f02">')[0]
check('task card only01/02 DONE', '- task_status：`IN_PROGRESS`' in card and all('"L2-F01-0'+str(i)+'":"DONE"' in card and '- [x] <a id="task-l2-f01-0'+str(i)+'">' in card for i in [1,2]) and '"L2-F01-03":"NOT_STARTED"' in card and '- [ ] <a id="task-l2-f01-03">' in card and '下一可执行 **L2-F01-03**' in plan)
check('current parallel-draft counters','35个子任务DONE' in plan and '91个子任务NOT_STARTED' in plan and '42个工作包' in plan and '126个执行子任务' in plan and 'L2-F01一包IN_PROGRESS、其余30包NOT_STARTED' in plan)
for d in load(here/'task-document-inputs.json'):check('current document:'+d['file'],sha((root/d['file']).read_bytes())==d['worktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz') as archive:
 entries=archive.getnames();check('all formal and development raw logs',all('formal/'+x['label']+'.log' in entries for x in r['commands']) and 'self-browser/server.log' in entries and 'study-browser/server.log' in entries and 'development/l20102-tests2.log' in entries)
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('review link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('authorized task scope only',all(f.startswith('zhiqiranxyz/') for f in changed['files']) and 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md' not in changed['files'])
manifest=load(here/'manifest.json');check('all sealed evidence enumerated',{x['file']for x in manifest['files']}=={p.name for p in here.iterdir()if p.is_file()and p.name not in ['manifest.json','meta-checks.json']})
for x in manifest['files']:check('sealed file:'+x['file'],sha((here/x['file']).read_bytes())==x['sha256'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':401,'taskTests':22,'packageComplete':False,'preservedFiles':len(old['inputs']),'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN'}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
