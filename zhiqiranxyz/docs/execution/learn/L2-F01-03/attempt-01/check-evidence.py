# coding: utf-8
"""Source/evidence/preservation audit only. No providers or Gate acceptance."""
from pathlib import Path
import json,hashlib,subprocess,re,struct,tarfile
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/learn';load=lambda p:json.loads(p.read_text());h=lambda b:hashlib.sha256(b).hexdigest();checks=[]
def check(name,v):
 if not v:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');full=load(here/'full-f01/receipt.json');meta=load(here/'acceptance.json')
check('03 and package are separate source-bound current F runs',r['task']=='L2-F01-03'and full['task']=='L2-F01'and r['sha']==full['sha']and r['sourceDigest']==full['sourceDigest']and r['verificationId']!=full['verificationId']and r['packageComplete']is False and full['packageComplete']is True)
for dest,q,n in [(here,r,23),(here/'full-f01',full,66)]:
 check('F-only scope:'+q['task'],q['result']=='PASS_F_CONTROLLED'and q['stage']=='F'and q['adapterMode']=='fixture'and q['sourceBound']and q['node']=='v24.22.1'and q['nextTask']=='L2-F02-01'and q['gateResult']=='NOT_RUN'and not q['realCloudCalls'])
 check('all seven commands:'+q['task'],[c['label']for c in q['commands']]==['check','test','build','http','self-entitlements-browser','study-media-browser','prerequisites-browser']and all(c['exit']==0 and c['signal']is None for c in q['commands']))
 tests=load(dest/'vitest.json');req=load(dest/'required-tests.json');mapping=load(dest/'assertions.json');names=[a['fullName']for f in tests['testResults']for a in f['assertionResults']]
 check('424 tests53 files no skips:'+q['task'],tests['success']and tests['numTotalTests']==tests['numPassedTests']==q['testCount']==424 and len(tests['testResults'])==53 and not tests['numFailedTests']and not tests['numPendingTests']and not tests['numTodoTests'])
 check('applicable assertions:'+q['task'],len(req)==len(set(req))==n and set(req).issubset(names)and len(q['assertions'])==n and set(q['assertions'])=={s.split(' ')[0]for s in req})
 check('all unique cases bound:'+q['task'],len(mapping)==424 and len({x['caseId']for x in mapping})==424 and len(set(names))==420 and all(x['status']=='passed'and x['sha']==q['sha']and x['verificationId']==q['verificationId']for x in mapping)and sum(x['task']==q['task']for x in mapping)==n)
 inputs=load(dest/'source-inputs.json')
 for x in inputs:
  p=(app/x['file']).resolve();check('current input:'+x['file'],h(p.read_bytes())==x['sha256']);check('source commit input:'+x['file'],h(subprocess.check_output(['git','show',q['sha']+':'+str(p.relative_to(root))],cwd=root))==x['sha256'])
 source=[x for x in inputs if x['file']not in q['configDigests']];check('source digest:'+q['task'],h('\n'.join(x['file']+':'+x['sha256']for x in source).encode())==q['sourceDigest'])
 for f,d in q['configDigests'].items():check('config:'+f,h((app/f).read_bytes())==d)
 check('lock unchanged:'+q['task'],h((root/'pnpm-lock.yaml').read_bytes())==q['lockDigest'])
 for f,expected in [('prerequisites-browser.json','PASS_L20103_PREREQUISITE_BROWSER'),('study-browser.json','PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER'),('self-browser.json','PASS_L20101_SELF_ENTITLEMENTS_BROWSER')]:
  proof=load(dest/f);check('actual browser:'+q['task']+f,proof['result']==expected and proof['verificationId']==q['verificationId']and len(proof['checks'])==7 and not proof['pageErrors']and not proof['externalRequests']and not proof.get('realCloudCalls')and not proof.get('modelCalls')and not proof.get('realModelCalls')and proof['gate']=='NOT_RUN')
 ledger=load(dest/'prerequisites-ledger.json');check('actual isolated typed ledger:'+q['task'],len(ledger['graphs'])==1 and len(ledger['receipts'])==3 and {x['kind']for x in ledger['receipts']}=={'submission','rule','mentor'}and all(x['enrollment_id']=='study-u1'and x['revoked']for x in ledger['receipts'])and ledger['legacyRows']==1 and ledger['downloads']==0 and not ledger['realCloudCalls']and not ledger['modelCalls'])
 self=load(dest/'self-ledger.json');check('personal no-class regression:'+q['task'],len(self['enrollments'])==2 and self['classes']==self['sessions']==0 and all(x['class_id']is None and x['active']for x in self['enrollments']))
 study=load(dest/'study-ledger.json');check('media regression:'+q['task'],len(study['maps'])==3 and study['taskOutcomes']==study['downloads']==0)
 for f,expected in [('edition-http.json','PASS_LOCAL_EDITION_HTTP_BROWSER'),('teaching-http.json','PASS_LOCAL_TEACHING_HTTP_BROWSER'),('f0801-http.json','PASS_LOCAL_OPERATIONS_HTTP_BROWSER')]:
  p=load(dest/f);check('legacy HTTP:'+q['task']+f,p['result']==expected and p['verificationId']==q['verificationId'])
 for name,width in [('prerequisites-1366.png',1366),('prerequisites-390.png',390)]:
  b=(dest/name).read_bytes();check('actual screenshot:'+q['task']+name,b[:8]==b'\x89PNG\r\n\x1a\n'and struct.unpack('>II',b[16:24])[0]==width and struct.unpack('>II',b[16:24])[1]>=844)
check('23 current names exact',load(here/'required-tests.json')==load(app/'acceptance/l20103-tests.json'))
check('66 full names exact',load(here/'full-f01/required-tests.json')==sum([load(app/('acceptance/l201'+s+'-tests.json'))for s in ['01','02','03']],[]))
candidate=load(here/'full-f01/f01-candidate.json');check('local scoped candidate only',candidate['sha']==r['sha']and candidate['verificationId']==full['verificationId']and candidate['sourceDigest']==r['sourceDigest']and candidate['sourceBound']and candidate['packageComplete']and candidate['result']=='PASS_F_CONTROLLED'and candidate['gate']=='NOT_RUN'and candidate['fullF03Workflow']=='NOT_RUN')
gate=load(here/'predecessor-gate.json');check('original Gate only',gate['sha']=='039cd7331af6616e2c1eb9e3745164743489be14'and gate['result']=='PASS'and gate['admission']=='READY'and h((here/'predecessor-gate.json').read_bytes())==r['predecessor']['sha256'])
for f,key,sha in [('entitlement-predecessor.json','entitlementPredecessor','1a13d191609eabba59e5bccd9c542d6678a8a883'),('media-predecessor.json','mediaPredecessor','b79ce55761b891ebb34b8124c5ad36fd06db9f46')]:
 prior=load(here/f);check('source-bound predecessor:'+f,prior['sha']==r[key]['sha']==full[key]['sha']==sha and prior['sourceBound']and prior['result']=='PASS_F_CONTROLLED'and prior['packageComplete']is False and h((here/f).read_bytes())==r[key]['sha256']==full[key]['sha256'])
check('SQL019 exact additive',(here/'forward-019.sql').read_bytes()==(app/'db/initialization/019-personal-prerequisites.sql').read_bytes()and'CREATE TABLE IF NOT EXISTS'in(here/'forward-019.sql').read_text())
check('acceptance same source scope',meta['sha']==r['sha']and meta['verificationId']==r['verificationId']and meta['sourceDigest']==r['sourceDigest']and meta['fullPackage']['verificationId']==full['verificationId']and meta['packageComplete']is False and meta['fullPackage']['packageComplete']is True and meta['gate']=='NOT_RUN')
env=load(here/'environment.json');check('no credentials/cloud/real producer or install acceptance',not env['credentialSourcesLoaded']and not env['dependencyChanges']and env['actualF03Producers']==env['productionRoleProvisioning']==env['nativePostgres']==env['cleanInstall']=='NOT_RUN')
check('all handoffs not run',all(x['status']=='NOT_RUN'for x in load(here/'handoff.json')['items']))
failed=load(here/'prior-attempts.json')['attempts'];check('initial423/424 failure preserved',any(x['sha'].startswith('a2b241a')and x['result']=='FAIL'and x['passed']==423 and x['total']==424 and any(n.startswith('F0402-FIXTURE')for n in x['failures'])for x in failed))
client=load(here/'client-boundary.json');check('static client same package build',client['result']=='PASS_STATIC_CLIENT_BOUNDARY_ONLY'and client['sha']==r['sha']and client['verificationId']==full['verificationId']and client['files']and all(not x['forbiddenMatches']for x in client['files']))
for x in client['files']:check('built client:'+x['file'],h((app/x['file']).read_bytes())==x['sha256'])
old=load(here/'preserved-inputs.json');check('1803 old inputs',len(old['inputs'])==1803)
for x in old['inputs']:check('preserved:'+x['file'],h((root/x['file']).read_bytes())==x['sha256'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F01：')[1].split('<a id="task-l2-f02">')[0]
check('F01 complete and nextF02', '- task_status：`DONE`'in card and all('"L2-F01-0'+str(i)+'":"DONE"'in card and '- [x] <a id="task-l2-f01-0'+str(i)+'">'in card for i in [1,2,3])and'下一可执行 **L2-F02-01**'in plan)
check('parallel draft current counters','42个工作包'in plan and'126个执行子任务'in plan and'36个子任务DONE'in plan and'90个子任务NOT_STARTED'in plan and'十二包DONE、其余30包NOT_STARTED'in plan)
for d in load(here/'task-document-inputs.json'):check('current document:'+d['file'],h((root/d['file']).read_bytes())==d['worktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz')as archive:
 names=archive.getnames();check('all formal and failed logs',all('formal/'+prefix+c['label']+'.log'in names for prefix in['','full-f01/']for c in r['commands'])and any(n.startswith('prior-attempts/')and n.endswith('/vitest.json')for n in names)and'development/l20103-fixture-fix.log'in names)
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('review link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('authorized scope',all(f.startswith('zhiqiranxyz/')for f in changed['files'])and'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md'not in changed['files'])
manifest=load(here/'manifest.json');check('all evidence enumerated',{x['file']for x in manifest['files']}=={str(p.relative_to(here))for p in here.rglob('*')if p.is_file()and p not in[here/'manifest.json',here/'meta-checks.json']})
for x in manifest['files']:check('sealed:'+x['file'],h((here/x['file']).read_bytes())==x['sha256'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'fullVerificationId':full['verificationId'],'sourceBound':True,'testsPerRun':424,'taskTests':23,'fullTaskTests':66,'packageComplete':True,'preservedFiles':1803,'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN'};(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
