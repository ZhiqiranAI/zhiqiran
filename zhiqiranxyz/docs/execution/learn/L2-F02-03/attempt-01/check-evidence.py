# coding: utf-8
"""Source/receipt/byte consistency only; not target environment or Gate acceptance."""
from pathlib import Path
import json,hashlib,subprocess,re,struct,tarfile
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/learn';load=lambda p:json.loads(p.read_text());h=lambda b:hashlib.sha256(b).hexdigest();checks=[]
def check(name,v):
 if not v:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');fr=load(here/'full-f02/receipt.json');meta=load(here/'acceptance.json')
check('same frozen source distinct source-bound invocations',r['sha']==fr['sha']==meta['sha']=='85ce60e8ee9f71b882386c7904268b7aa28f8b19'and r['sourceDigest']==fr['sourceDigest']==meta['sourceDigest']and r['verificationId']!=fr['verificationId']and meta['verificationId']==r['verificationId']and meta['fullVerificationId']==fr['verificationId'])
labels=['check','test','build','http','self-entitlements-browser','study-media-browser','prerequisites-browser','personal-goals-browser','account-continuation-browser','continuation-recovery-browser']
expectedBrowsers=[('recovery','PASS_L20203_CONTINUATION_RECOVERY_BROWSER'),('continuation','PASS_L20202_ACCOUNT_CONTINUATION_BROWSER'),('goals','PASS_L20201_MANUAL_GOALS_BROWSER'),('self','PASS_L20101_SELF_ENTITLEMENTS_BROWSER'),('study','PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER'),('prerequisites','PASS_L20103_PREREQUISITE_BROWSER')]
for task,dest,rr,count,complete,nextTask in [('L2-F02-03',here,r,38,False,'L2-F02'),('L2-F02',here/'full-f02',fr,94,True,'L2-F03-01')]:
 check('controlled scope:'+task,rr['task']==task and rr['stage']=='F'and rr['adapterMode']=='fixture'and rr['result']=='PASS_F_CONTROLLED'and rr['sourceBound']and rr['packageComplete']==complete and rr['gateResult']=='NOT_RUN'and rr['nextTask']==nextTask and rr['node']=='v24.22.1')
 check('ten actual commands:'+task,[x['label']for x in rr['commands']]==labels and all(x['exit']==0 and x['signal']is None for x in rr['commands']))
 report=load(dest/'vitest.json');required=load(dest/'required-tests.json');mapping=load(dest/'assertions.json');names=[a['fullName']for f in report['testResults']for a in f['assertionResults']]
 check('all518 and60 files:'+task,report['success']and report['numTotalTests']==report['numPassedTests']==rr['testCount']==518 and len(report['testResults'])==60 and not report['numFailedTests']and not report['numPendingTests']and not report['numTodoTests'])
 currentRequired=load(app/'acceptance/l20203-tests.json')if not complete else[n for s in['1','2','3']for n in load(app/('acceptance/l2020'+s+'-tests.json'))]
 check('exact applicable assertion union:'+task,len(required)==len(set(required))==count and required==currentRequired and set(required).issubset(names)and set(rr['assertions'])=={n.split(' ')[0]for n in required})
 check('unique source-bound cases:'+task,len(mapping)==len({x['caseId']for x in mapping})==518 and len(set(names))==514 and all(x['status']=='passed'and x['sha']==rr['sha']and x['verificationId']==rr['verificationId']for x in mapping)and sum(x['task']==task for x in mapping)==count)
 inputs=load(dest/'source-inputs.json')
 for x in inputs:
  p=(app/x['file']).resolve();check('current source:'+task+':'+x['file'],h(p.read_bytes())==x['sha256']);check('committed source:'+task+':'+x['file'],h(subprocess.check_output(['git','show',rr['sha']+':'+str(p.relative_to(root))],cwd=root))==x['sha256'])
 src=[x for x in inputs if x['file']not in rr['configDigests']];check('exact source digest:'+task,h('\n'.join(x['file']+':'+x['sha256']for x in src).encode())==rr['sourceDigest'])
 for f,d in rr['configDigests'].items():check('config:'+task+':'+f,h((app/f).read_bytes())==d)
 check('unchanged lock:'+task,h((root/'pnpm-lock.yaml').read_bytes())==rr['lockDigest'])
 for name,expected in expectedBrowsers:
  p=load(dest/(name+'-browser.json'));check('actual browser:'+task+':'+name,p['result']==expected and p['verificationId']==rr['verificationId']and len(p['checks'])==7 and not p['pageErrors']and not p['externalRequests']and not p.get('modelCalls')and not p.get('realModelCalls')and not p['realCloudCalls']and p['gate']=='NOT_RUN')
 before=load(dest/'before-restart.json');reopened=load(dest/'reopened.json');final=load(dest/'recovery-ledger.json');posts=load(dest/'observed-posts.json')
 check('exact originals survive actual process reopen:'+task,before['continuations']==reopened['continuations']==final['continuations']and before['lifecycle']==reopened['lifecycle']and len(final['continuations'])==1 and final['continuations'][0]['enrollment_id']=='study-u1'and final['continuations'][0]['lesson_id']=='study.text'and final['continuations'][0]['revision']==6 and final['continuations'][0]['draft']=='未到达服务器的填写，恢复后仍保留')
 check('paused3 resumes active4 no result:'+task,before['lifecycle'][0]['state']=='paused'and before['lifecycle'][0]['revision']==3 and final['lifecycle'][0]['state']=='active'and final['lifecycle'][0]['revision']==4 and len(final['requests'])==8 and final['continuationCommands']==[{'actor_id':'fixture-learner','enrollment_id':'study-u1','n':6}]and not final['receipts']and final['legacyRows']==final['downloads']==final['realCloudCalls']==final['modelCalls']==0)
 actions=[x['response']['action']for x in final['requests']];check('six checkpoints eight accepted actions:'+task,actions.count('save')==4 and actions.count('pause')==actions.count('resume')==2)
 committed=[p for p in posts if p['payload'].get('draft','').startswith('已经提交但响应丢失')];unsent=[p for p in posts if p['payload'].get('draft')=='未到达服务器的填写，恢复后仍保留'and p['payload']['action']=='save'];check('lost response query and explicit exact retry:'+task,len(committed)==1 and len(unsent)==2 and unsent[0]['body']==unsent[1]['body'])
 for name,width in [('recovery-1366.png',1366),('recovery-390.png',390)]:
  b=(dest/name).read_bytes();check('actual screenshot:'+task+':'+name,b[:8]==b'\x89PNG\r\n\x1a\n'and struct.unpack('>II',b[16:24])[0]==width and struct.unpack('>II',b[16:24])[1]>=844)
 for f,expected in [('edition-http.json','PASS_LOCAL_EDITION_HTTP_BROWSER'),('teaching-http.json','PASS_LOCAL_TEACHING_HTTP_BROWSER'),('f0801-http.json','PASS_LOCAL_OPERATIONS_HTTP_BROWSER')]:
  p=load(dest/f);check('actual legacy HTTP:'+task+':'+f,p['verificationId']==rr['verificationId']and p['result']==expected)
candidate=load(here/'full-f02/f02-candidate.json');check('full package candidate no Gate',candidate['task']=='L2-F02'and candidate['sha']==fr['sha']and candidate['verificationId']==fr['verificationId']and candidate['sourceDigest']==fr['sourceDigest']and candidate['sourceBound']and candidate['packageComplete']and candidate['gate']=='NOT_RUN'and candidate['fullF03Workflow']==candidate['syncLatency']=='NOT_RUN')
for name,field,sha in [('predecessor-gate.json','predecessor','039cd7331af6616e2c1eb9e3745164743489be14'),('predecessor-f0201.json','continuationPredecessor','1e6c8d8d3bd4ecb8468d5a7579a87fb4a3df1dc9'),('predecessor-f0202.json','recoveryPredecessor','749aac46a6082a6ea02dc6caef29547fa74b3bb8')]:
 p=load(here/name);check('exact prerequisite:'+name,p['sha']==r[field]['sha']==fr[field]['sha']==sha and h((here/name).read_bytes())==r[field]['sha256']==fr[field]['sha256']and subprocess.run(['git','merge-base','--is-ancestor',sha,r['sha']],cwd=root).returncode==0)
gate=load(here/'predecessor-gate.json');check('original L1 Gate only',gate['result']=='PASS'and gate['admission']=='READY')
prior=load(here/'predecessor-f01.json');pc=load(here/'predecessor-f01-candidate.json');check('full F01 original scope',prior['sha']==pc['sha']==r['goalPredecessor']['sha']=='56cbe2d7bc5b086e81a73a9c27df7b57f61d53f0'and prior['sourceBound']and prior['packageComplete']and pc['gate']=='NOT_RUN'and h((here/'predecessor-f01.json').read_bytes())==r['goalPredecessor']['sha256']and h((here/'predecessor-f01-candidate.json').read_bytes())==r['goalPredecessor']['candidateSha256'])
check('explicit additive SQL022',(here/'forward-022.sql').read_bytes()==(app/'db/initialization/022-continuation-recovery.sql').read_bytes()and 'CREATE TABLE IF NOT EXISTS'in(here/'forward-022.sql').read_text())
client=load(here/'client-boundary.json');check('final source full build static boundary',client['result']=='PASS_STATIC_CLIENT_BOUNDARY_ONLY'and client['sha']==fr['sha']and client['verificationId']==fr['verificationId']and client['files']and all(not x['forbiddenMatches']for x in client['files']))
for x in client['files']:check('built client:'+x['file'],h((app/x['file']).read_bytes())==x['sha256'])
env=load(here/'environment.json');check('fixture and explicit not-run limits',not env['credentialSourcesLoaded']and not env['dependencyChanges']and env['nativePostgres']==env['cleanInstall']==env['targetContainer']==env['synchronizationLatency']==env['actualF03Workflow']=='NOT_RUN')
check('acceptance and handoff',meta['packageComplete']and meta['nextTask']=='L2-F03-01'and meta['gate']=='NOT_RUN'and load(here/'handoff.json')['packageComplete']and all(x['status']=='NOT_RUN'for x in load(here/'handoff.json')['items']))
old=load(here/'preserved-inputs.json');check('1947 old frozen inputs',len(old['inputs'])==1947)
for x in old['inputs']:check('preserved:'+x['file'],h((root/x['file']).read_bytes())==x['sha256'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F02：')[1].split('<a id="task-l2-f03">')[0];check('F02 all done with full evidence','- task_status：`DONE`'in card and all('"L2-F02-0'+str(i)+'":"DONE"'in card and '- [x] <a id="task-l2-f02-0'+str(i)+'">'in card for i in[1,2,3])and'下一可执行 **L2-F03-01**'in plan)
check('worktree planning counters','42个工作包'in plan and'126个执行子任务'in plan and'39个子任务DONE'in plan and'87个子任务NOT_STARTED'in plan and'十三包DONE、其余29包NOT_STARTED'in plan)
for d in load(here/'task-document-inputs.json'):check('live document:'+d['file'],h((root/d['file']).read_bytes())==d['worktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz')as archive:
 names=archive.getnames();check('all formal and development raw logs',all(prefix+'/formal/'+label+'.log'in names for prefix in['subtask','full-f02']for label in labels)and all(prefix+'/'+n+'-browser/server.log'in names for prefix in['subtask','full-f02']for n,_ in expectedBrowsers)and'development/l20203-formal.log'in names and any('development/verification/'in n and n.endswith('receipt.json')for n in names))
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('review link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('allowed change boundary',all(x.startswith('zhiqiranxyz/')for x in changed['files'])and'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md'not in changed['files'])
manifest=load(here/'manifest.json');check('recursive evidence coverage',{x['file']for x in manifest['files']}=={str(p.relative_to(here))for p in here.rglob('*')if p.is_file()and p not in[here/'manifest.json',here/'meta-checks.json']})
for x in manifest['files']:check('sealed:'+x['file'],h((here/x['file']).read_bytes())==x['sha256'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationIds':[r['verificationId'],fr['verificationId']],'testsEach':518,'taskAssertions':38,'packageAssertions':94,'packageComplete':True,'preservedFiles':1947,'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN','nextTask':'L2-F03-01'};(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
