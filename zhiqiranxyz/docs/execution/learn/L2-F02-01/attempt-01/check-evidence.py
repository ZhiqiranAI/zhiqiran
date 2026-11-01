# coding: utf-8
"""Source/evidence preservation only; not a real environment or Gate acceptance."""
from pathlib import Path
import json,hashlib,subprocess,re,struct,tarfile
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/learn';load=lambda p:json.loads(p.read_text());h=lambda b:hashlib.sha256(b).hexdigest();checks=[]
def check(name,v):
 if not v:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');meta=load(here/'acceptance.json');report=load(here/'vitest.json');req=load(here/'required-tests.json');mapping=load(here/'assertions.json')
check('source-bound manual F subtask only',r['task']=='L2-F02-01'and r['stage']=='F'and r['adapterMode']=='fixture'and r['sourceBound']and r['result']=='PASS_F_CONTROLLED'and r['packageComplete']is False and r['gateResult']=='NOT_RUN'and r['nextTask']=='L2-F02-02'and r['node']=='v24.22.1')
check('eight commands exit0',[x['label']for x in r['commands']]==['check','test','build','http','self-entitlements-browser','study-media-browser','prerequisites-browser','personal-goals-browser']and all(x['exit']==0 and x['signal']is None for x in r['commands']))
check('450 tests55 files no skipped',report['success']and report['numTotalTests']==report['numPassedTests']==r['testCount']==450 and len(report['testResults'])==55 and not report['numFailedTests']and not report['numPendingTests']and not report['numTodoTests'])
names=[a['fullName']for f in report['testResults']for a in f['assertionResults']]
check('26 exact applicable assertions',len(req)==len(set(req))==26 and set(req).issubset(names)and req==load(app/'acceptance/l20201-tests.json')and set(r['assertions'])=={n.split(' ')[0]for n in req})
check('450 cases source bound',len(mapping)==450 and len({x['caseId']for x in mapping})==450 and len(set(names))==446 and all(x['status']=='passed'and x['sha']==r['sha']and x['verificationId']==r['verificationId']for x in mapping)and sum(x['task']=='L2-F02-01'for x in mapping)==26 and sum(x['task']=='PREVIOUS_REGRESSION'for x in mapping)==424)
inputs=load(here/'source-inputs.json')
for x in inputs:
 p=(app/x['file']).resolve();check('current source:'+x['file'],h(p.read_bytes())==x['sha256']);check('committed source:'+x['file'],h(subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root))==x['sha256'])
source=[x for x in inputs if x['file']not in r['configDigests']];check('source digest exact',h('\n'.join(x['file']+':'+x['sha256']for x in source).encode())==r['sourceDigest'])
for f,d in r['configDigests'].items():check('config:'+f,h((app/f).read_bytes())==d)
check('lock untouched',h((root/'pnpm-lock.yaml').read_bytes())==r['lockDigest'])
gate=load(here/'predecessor-gate.json');check('original L1 Gate only',gate['sha']=='039cd7331af6616e2c1eb9e3745164743489be14'and gate['result']=='PASS'and gate['admission']=='READY'and h((here/'predecessor-gate.json').read_bytes())==r['predecessor']['sha256'])
prior=load(here/'predecessor-f01.json');candidate=load(here/'predecessor-f01-candidate.json');pr=r['goalPredecessor'];check('full F01 exact prerequisite',prior['sha']==candidate['sha']==pr['sha']=='56cbe2d7bc5b086e81a73a9c27df7b57f61d53f0'and prior['result']=='PASS_F_CONTROLLED'and prior['packageComplete']and prior['sourceBound']and candidate['gate']=='NOT_RUN'and candidate['verificationId']==prior['verificationId']==pr['verificationId']and h((here/'predecessor-f01.json').read_bytes())==pr['sha256']and h((here/'predecessor-f01-candidate.json').read_bytes())==pr['candidateSha256'])
check('acceptance bound no package promotion',meta['sha']==r['sha']and meta['verificationId']==r['verificationId']and meta['sourceDigest']==r['sourceDigest']and meta['packageComplete']is False and meta['gate']=='NOT_RUN'and meta['nextTask']=='L2-F02-02')
check('SQL020 additive exact',(here/'forward-020.sql').read_bytes()==(app/'db/initialization/020-personal-goal-plans.sql').read_bytes()and'CREATE TABLE IF NOT EXISTS'in(here/'forward-020.sql').read_text())
for f,expected in [('goals-browser.json','PASS_L20201_MANUAL_GOALS_BROWSER'),('self-browser.json','PASS_L20101_SELF_ENTITLEMENTS_BROWSER'),('study-browser.json','PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER'),('prerequisites-browser.json','PASS_L20103_PREREQUISITE_BROWSER')]:
 p=load(here/f);check('actual browser:'+f,p['result']==expected and p['verificationId']==r['verificationId']and len(p['checks'])==7 and not p['pageErrors']and not p['externalRequests']and not p.get('modelCalls')and not p.get('realModelCalls')and not p['realCloudCalls']and p['gate']=='NOT_RUN')
initial=load(here/'goals-initial.json');first=load(here/'goals-first-baseline.json');restart=load(here/'goals-restarted.json');final=load(here/'goals-ledger.json')
check('independent goal before any enrollment',len(initial['goals'])==1 and not initial['enrollments']and not initial['baselines']and initial['goals'][0]['enrollment_id']is None and initial['goals'][0]['minutes_per_week']is None)
original=first['baselines'][0];check('single unknown-response original',len(first['baselines'])==1 and original['entry_method']=='self_reported_manual'and original['state']=='incomplete'and original['elapsed_minutes']is None and original['work'].startswith('本人原始首版\n<img')and original['goal_snapshot']['objective']=='MANUAL_GOAL 原始目标'and original['goal_snapshot']['minutesPerWeek']is None)
check('original survives edits and restart',len(restart['baselines'])==len(final['baselines'])==2 and restart['baselines'][0]==final['baselines'][0]==original and restart['goals'][0]['minutes_per_week']==45 and final['goals'][0]['minutes_per_week']==0 and final['goals'][0]['objective']=='MANUAL_GOAL 调整后的目标')
check('unable honest no passing',final['baselines'][1]['state']=='unable'and final['baselines'][1]['work']==''and final['baselines'][1]['elapsed_minutes']is None and final['taskOutcomes']==final['prerequisiteReceipts']==0 and final['commands']==6)
check('course revoke preserves person not invented right',len(final['goals'])==len(final['enrollments'])==1 and final['goals'][0]['user_id']==final['enrollments'][0]['user_id']=='fixture-other'and final['goals'][0]['enrollment_id']==final['enrollments'][0]['id']and final['enrollments'][0]['active']is False and final['enrollments'][0]['class_id']is None and final['classes']==final['sessions']==0 and not final['realCloudCalls']and not final['modelCalls'])
check('prior entitlement media typed contract regressions',len(load(here/'self-ledger.json')['enrollments'])==2 and load(here/'self-ledger.json')['classes']==load(here/'self-ledger.json')['sessions']==0 and len(load(here/'study-ledger.json')['maps'])==3 and load(here/'study-ledger.json')['taskOutcomes']==load(here/'study-ledger.json')['downloads']==0 and len(load(here/'prerequisites-ledger.json')['receipts'])==3 and all(x['revoked']for x in load(here/'prerequisites-ledger.json')['receipts']))
for name,width in [('goals-1366.png',1366),('goals-390.png',390)]:
 b=(here/name).read_bytes();check('actual screenshot:'+name,b[:8]==b'\x89PNG\r\n\x1a\n'and struct.unpack('>II',b[16:24])[0]==width and struct.unpack('>II',b[16:24])[1]>=844)
for f,expected in [('edition-http.json','PASS_LOCAL_EDITION_HTTP_BROWSER'),('teaching-http.json','PASS_LOCAL_TEACHING_HTTP_BROWSER'),('f0801-http.json','PASS_LOCAL_OPERATIONS_HTTP_BROWSER')]:
 p=load(here/f);check('legacy HTTP:'+f,p['verificationId']==r['verificationId']and p['result']==expected)
client=load(here/'client-boundary.json');check('static boundary same run',client['result']=='PASS_STATIC_CLIENT_BOUNDARY_ONLY'and client['sha']==r['sha']and client['verificationId']==r['verificationId']and client['files']and all(not x['forbiddenMatches']for x in client['files']))
for x in client['files']:check('built client:'+x['file'],h((app/x['file']).read_bytes())==x['sha256'])
env=load(here/'environment.json');check('fixture not actual provenance or target',not env['credentialSourcesLoaded']and not env['dependencyChanges']and env['nativePostgres']==env['cleanInstall']==env['targetContainer']=='NOT_RUN'and env['provenanceVerification']=='SELF_REPORTED_ONLY')
check('handoff remains open',load(here/'handoff.json')['packageComplete']is False and all(x['status']=='NOT_RUN'for x in load(here/'handoff.json')['items']))
old=load(here/'preserved-inputs.json');check('1860 pre-task inputs',len(old['inputs'])==1860)
for x in old['inputs']:check('preserved:'+x['file'],h((root/x['file']).read_bytes())==x['sha256'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F02：')[1].split('<a id="task-l2-f03">')[0]
check('only F0201 done', '- task_status：`IN_PROGRESS`'in card and '"L2-F02-01":"DONE"'in card and '- [x] <a id="task-l2-f02-01">'in card and all('"L2-F02-0'+str(i)+'":"NOT_STARTED"'in card and '- [ ] <a id="task-l2-f02-0'+str(i)+'">'in card for i in[2,3])and'下一可执行 **L2-F02-02**'in plan)
check('parallel draft counters','42个工作包'in plan and'126个执行子任务'in plan and'37个子任务DONE'in plan and'89个子任务NOT_STARTED'in plan and'十二包DONE、L2-F02一包IN_PROGRESS、其余29包NOT_STARTED'in plan)
for d in load(here/'task-document-inputs.json'):check('current doc:'+d['file'],h((root/d['file']).read_bytes())==d['worktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz')as archive:
 names=archive.getnames();check('all raw logs',all('formal/'+x['label']+'.log'in names for x in r['commands'])and all(n+'-browser/server.log'in names for n in['goals','self','study','prerequisites'])and'development/l20201-tests1.log'in names)
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('review link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('scope only',all(x.startswith('zhiqiranxyz/')for x in changed['files'])and'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md'not in changed['files'])
manifest=load(here/'manifest.json');check('evidence coverage',{x['file']for x in manifest['files']}=={p.name for p in here.iterdir()if p.is_file()and p.name not in['manifest.json','meta-checks.json']})
for x in manifest['files']:check('sealed:'+x['file'],h((here/x['file']).read_bytes())==x['sha256'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':450,'taskTests':26,'packageComplete':False,'preservedFiles':1860,'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN','nextTask':'L2-F02-02'};(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
