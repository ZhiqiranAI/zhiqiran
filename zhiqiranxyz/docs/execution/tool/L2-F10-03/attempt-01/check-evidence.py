"""Local metadata and byte preservation check; emits a receipt, never signs a Gate."""
from pathlib import Path
import json,hashlib,subprocess,re,tarfile
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/tool';pkg=root/'zhiqiranxyz/packages/prompt-optimizer-adapter'
load=lambda p:json.loads(p.read_text());hash=lambda b:hashlib.sha256(b).hexdigest();checks=[]
def check(name,condition):
 if not condition:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');tests=load(here/'vitest.json');meta=load(here/'acceptance.json');candidate=load(here/'f10-candidate.json')
check('source-bound full F10',r['task']=='L2-F10' and r['stage']=='F' and r['mode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F_CONTROLLED')
check('all three subtasks and package only',r['selectedSubtasks']==['L2-F10-01','L2-F10-02','L2-F10-03'] and r['packageComplete'] is True and r['gate']=='NOT_RUN' and r['nextTask']=='L2-F11-01')
check('ten commands exit0',len(r['commands'])==10 and all(x['exit']==0 and x['signal'] is None for x in r['commands']))
check('137 tests,12 files,no skips',tests['success'] and tests['numTotalTests']==tests['numPassedTests']==137 and not tests['numFailedTests'] and not tests['numPendingTests'] and not tests['numTodoTests'] and len(tests['testResults'])==12)
registry={**load(app/'acceptance/f09-tests.json'),**load(app/'acceptance/f10-tests.json')}
names=[a['fullName'] for f in tests['testResults'] for a in f['assertionResults']]
check('exact nonempty registered assertions',len(names)==len(set(names))==137 and set(names)=={n for group in registry.values() for n in group} and all(a['status']=='passed' for f in tests['testResults'] for a in f['assertionResults']))
check('19 F1003 and118 regression',len(registry['L2-F10-03'])==19 and len(names)-len(registry['L2-F10-03'])==118)
mapping=load(here/'assertions.json')
check('assertion bindings',len(mapping)==137 and {a['testName'] for a in mapping}==set(names) and all(a['sha']==r['sha'] and a['verificationId']==r['verificationId'] and a['status']=='passed' for a in mapping))
inputs=load(here/'source-inputs.json')
check('sourceDigest exact',hash(json.dumps(inputs,separators=(',',':'),ensure_ascii=False).encode())==r['sourceDigest'])
for item in inputs:
 p=(app/item['file']).resolve();check('current:'+item['file'],hash(p.read_bytes())==item['sha256'])
 committed=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root)
 check('committed:'+item['file'],hash(committed)==item['sha256'])
check('root/tool locks unchanged',hash((root/'pnpm-lock.yaml').read_bytes())==r['rootLockDigest'] and hash((app/'pnpm-lock.yaml').read_bytes())==r['appLockDigest'])
check('package-only frozen candidate',candidate['scope']=='F10_ENGINE_ADAPTER_PACKAGE_ONLY' and candidate['result']=='FROZEN_F10_CONTROLLED_CANDIDATE_ONLY' and candidate['gate']=='NOT_RUN' and candidate['sha']==r['sha'] and candidate['sourceDigest']==r['sourceDigest'] and candidate['verificationId']==r['verificationId'] and candidate['inputs']==inputs)
check('A reproduced offline',r['coreBuild']['result']=='PASS_FIXED_BUILD_REPRODUCED' and not r['coreBuild']['networkCalls'])
a=load(pkg/'releases/build.json');b=load(here/'candidate-b-receipt.json');record=load(here/'upgrade-record.json')
check('B reproduced offline and distinct',b['result']=='PASS_CONTROLLED_B_REPRODUCED' and b['controlledOnly'] and b['artifactSha256']!=a['artifactSha256'] and b['buildId']!=a['buildId'] and b['upstreamSha']==a['upstreamSha'] and not b['networkCalls'] and not b['modelCalls'])
check('build/adapter/adoption bindings',record['from']['engineBuild']==a['buildId'] and record['from']['artifactSha256']==a['artifactSha256'] and record['to']['engineBuild']==b['buildId'] and record['to']['artifactSha256']==b['artifactSha256'] and record['from']['adapterVersion']!=record['to']['adapterVersion'] and record['gate']=='NOT_RUN')
check('independent licenses unchanged',hash((pkg/'releases/THIRD_PARTY_NOTICES.json').read_bytes())==hash((pkg/'releases/candidate-b/THIRD_PARTY_NOTICES.json').read_bytes())==record['dependencies']['thirdPartyNoticeSha256'])
contracts=load(here/'read-contracts.json')
check('four frozen read schemas',contracts['schemas']==['tool-run-v0','tool-run-v1','prompt-asset-v0','prompt-asset-v1'] and len(contracts['fixtures'])==4)
for f in contracts['fixtures']:check('fixture:'+f['file'],hash((pkg/'contracts'/f['file']).read_bytes())==f['sha256'])
p=load(here/'upgrade-process.json');ph=p['phases']
check('same-run actual process test',p['verificationId']==r['verificationId'] and p['result']=='PASS_F1003_PERSISTENT_UPGRADE_ROLLBACK' and [x['phase'] for x in ph]==['seed','partial-crash','upgrade','rollback','unknown-crash','recover','reconcile'])
check('two actual crash boundaries',sum(x['signal']=='SIGKILL' for x in ph)==2 and ph[1]['checkpoint']=='A_COMMITTED_B_NOT_SENT' and ph[4]['checkpoint']=='PROVIDER_PENDING' and all(x['exit']==0 for x in ph if not x['signal']))
check('old queue/partial constraints',ph[2]['pairDeadlineUnchanged'] and ph[2]['aNotRepeated'] and ph[2]['oldSnapshotUnchanged'] and ph[2]['pairAttempts']==2 and ph[2]['leaseEpoch']>ph[1]['leaseEpoch'])
check('rollback keeps B and legacy history',ph[3]['bQueueBindingUnchanged'] and ph[3]['bHistoryReadable'] and ph[3]['legacyReadUnchanged'])
check('7 model HTTP and separate end query',p['actualLoopbackModelRequests']==len(p['modelHttpRequests'])==7 and p['fixtureEndQueries']==1 and ph[5]['attempts']==ph[6]['attempts']==7)
check('unknown holds and no retirement',ph[5]['parentState']=='uncertain' and ph[5]['providerSeats']==1 and ph[5]['costReserved']==100 and ph[5]['executionRetirementBlocked'])
check('end only settles accounting/readers retained',ph[6]['parentState']=='uncertain' and ph[6]['providerSeats']==0 and ph[6]['successes']==5 and ph[6]['costActual']==140 and ph[6]['readerRetained'] and not ph[6]['readersAfterDrain']['readerRemoved'] and not ph[6]['readersAfterDrain']['externalComplete'] and ph[6]['explicitExecutableRestore'])
proof=load(here/'prompt-http-worker.json');worker=load(here/'built-worker.json')
check('separate F1002 regression',proof['verificationId']==worker['verificationId']==r['verificationId'] and proof['result']=='PASS_F1002_FIXED_CORE_HTTP_WORKER' and proof['child']=={'code':0,'signal':None} and proof['actualLoopbackHttpRequests']==5 and worker['durableRuns']==3 and worker['attempts']==4 and worker['successes']==2 and worker['directCoreTestProbe']==1)
check('F1002 cancellation still conservative',worker['heldProviderSeats']==1 and worker['unknownCostReserved']==100 and worker['actualCost']==60)
check('client/core boundary',p['clientFilesChecked']==proof['clientFilesChecked']==7 and not p['coreInClient'] and not proof['coreInClient'] and proof['coreInWorker'] and proof['providerSdkRetries']==0)
check('zero real clouds/providers',not p['realCloudCalls'] and not p['realModelCalls'] and not proof['realCloudCalls'] and not proof['realModelCalls'] and not r['realCloudCalls'])
check('metadata current binding',meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'] and meta['packageComplete'] and meta['gate']=='NOT_RUN')
handoff=load(here/'handoff.json')['items']
check('nine future obligations',len(handoff)==9 and all(h['status']=='NOT_RUN' and h['sourceTask']=='L2-F10' and h['targetTask'] and h['missingPrerequisite'] for h in handoff))
old=load(here/'preserved-inputs.json')['inputs']
for item in old:
 check('old bytes:'+item['file'],hash((root/item['file']).read_bytes())==item['sha256'])
 blob=subprocess.check_output(['git','rev-parse',r['sha']+':'+item['file']],cwd=root,text=True).strip()
 check('old blob:'+item['file'],blob==item['blob'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F10：')[1].split('<a id="task-l2-f11">')[0]
check('all F10 tasks and package done','- task_status：`DONE`' in card and all('"L2-F10-0'+str(i)+'":"DONE"' in card and '- [x] <a id="task-l2-f10-0'+str(i)+'">' in card for i in range(1,4)))
f11=plan.split('#### L2-F11：')[1].split('#### ')[0]
check('only next F admission','task_status：`NOT_STARTED`' in f11 and 'stage_admission：`READY`（F10受控DONE；仅F，先01）' in f11 and '下一可执行 **L2-F11-01**' in plan)
with tarfile.open(here/'raw-logs.tar.gz') as archive:
 logs=archive.getnames();check('all formal command/process logs',all('formal/'+c['label']+'.log' in logs for c in r['commands']) and all('process-formal/'+p['phase']+'.log' in logs for p in ph))
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('report link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json')
check('authorized paths only',all(f.startswith('zhiqiranxyz/') for f in changed['files']) and 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md' not in changed['files'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':137,'f1003Tests':19,'packageComplete':True,'preservedFiles':len(old),'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN'}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
