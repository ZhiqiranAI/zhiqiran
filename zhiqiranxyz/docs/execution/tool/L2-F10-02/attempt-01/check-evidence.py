"""Read-only local metadata/preservation verification; never executes providers or signs Gate."""
from pathlib import Path
import json,hashlib,subprocess,re,tarfile
here=Path(__file__).resolve().parent
root=here.parents[5]
app=root/'zhiqiranxyz/apps/tool'
load=lambda p:json.loads(p.read_text())
hash=lambda b:hashlib.sha256(b).hexdigest()
checks=[]
def check(name,condition):
 if not condition:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');tests=load(here/'vitest.json');meta=load(here/'acceptance.json')
check('source-bound F1002',r['task']=='L2-F10-02' and r['stage']=='F' and r['mode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F1002_CONTROLLED')
check('no package/Gate promotion',r['packageComplete'] is False and r['gate']=='NOT_RUN' and r['nextTask']=='L2-F10-03')
check('eight commands exit0',len(r['commands'])==8 and all(x['exit']==0 and x['signal'] is None for x in r['commands']))
check('118 tests,11 files,no skips',tests['success'] and tests['numTotalTests']==tests['numPassedTests']==118 and not tests['numFailedTests'] and not tests['numPendingTests'] and not tests['numTodoTests'] and len(tests['testResults'])==11)
registry={**load(app/'acceptance/f09-tests.json'),**load(app/'acceptance/f10-tests.json')}
names=[a['fullName'] for f in tests['testResults'] for a in f['assertionResults']]
check('exact nonempty registered assertions',len(names)==len(set(names))==118 and set(names)=={n for group in registry.values() for n in group} and all(a['status']=='passed' for f in tests['testResults'] for a in f['assertionResults']))
check('30 F1002 cases',len(registry['L2-F10-02'])==30)
mapping=load(here/'assertions.json')
check('all assertion bindings',len(mapping)==118 and {a['testName'] for a in mapping}==set(names) and all(a['sha']==r['sha'] and a['verificationId']==r['verificationId'] and a['status']=='passed' for a in mapping))
inputs=load(here/'source-inputs.json')
check('sourceDigest exact',hash(json.dumps(inputs,separators=(',',':'),ensure_ascii=False).encode())==r['sourceDigest'])
for item in inputs:
 p=(app/item['file']).resolve();check('current:'+item['file'],hash(p.read_bytes())==item['sha256'])
 committed=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root)
 check('committed:'+item['file'],hash(committed)==item['sha256'])
check('root/tool locks unchanged',hash((root/'pnpm-lock.yaml').read_bytes())==r['rootLockDigest'] and hash((app/'pnpm-lock.yaml').read_bytes())==r['appLockDigest'])
check('F1001 core reproduced',r['coreBuild']['result']=='PASS_FIXED_BUILD_REPRODUCED' and not r['coreBuild']['networkCalls'])
proof=load(here/'prompt-http-worker.json');worker=load(here/'built-worker.json')
check('same-run actual built Worker',proof['verificationId']==worker['verificationId']==r['verificationId'] and proof['result']=='PASS_F1002_FIXED_CORE_HTTP_WORKER' and proof['child']=={'code':0,'signal':None})
check('separate physical attempts/user successes/direct probe',proof['actualLoopbackHttpRequests']==5 and len(proof['requests'])==5 and worker['durableRuns']==3 and worker['attempts']==4 and worker['dispatches']==4 and worker['successes']==2 and worker['directCoreTestProbe']==1 and worker['directProbeIsUserRun'] is False)
check('abort keeps provider seat and unknown bill',worker['heldProviderSeats']==1 and worker['unknownCostReserved']==100 and worker['actualCost']==60)
check('client/core/credential boundary',proof['clientFilesChecked']==7 and proof['coreInWorker'] and proof['coreInClient'] is False and proof['providerSdkRetries']==0)
check('zero real clouds/providers',not proof['realCloudCalls'] and not proof['realModelCalls'] and not worker['realCloudCalls'] and not worker['realModelCalls'] and not r['realCloudCalls'])
check('metadata current binding',meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'])
handoff=load(here/'handoff.json')
check('future obligations retained',len(handoff)==9 and all(h['status']=='NOT_RUN' and h['sourceTask']=='L2-F10-02' and h['targetTask'] and h['missingPrerequisite'] for h in handoff))
old=load(here/'preserved-inputs.json')['inputs']
for item in old:
 check('old bytes:'+item['file'],hash((root/item['file']).read_bytes())==item['sha256'])
 blob=subprocess.check_output(['git','rev-parse',r['sha']+':'+item['file']],cwd=root,text=True).strip()
 check('old blob:'+item['file'],blob==item['blob'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text()
card=plan.split('#### L2-F10：')[1].split('<a id="task-l2-f11">')[0]
check('task 01/02 done only', '- task_status：`IN_PROGRESS`' in card and '"L2-F10-02":"DONE"' in card and '"L2-F10-03":"NOT_STARTED"' in card and '- [x] <a id="task-l2-f10-02">' in card)
with tarfile.open(here/'raw-logs.tar.gz') as archive:
 logs=archive.getnames();check('actual formal logs retained',all('formal/'+c['label']+'.log' in logs for c in r['commands']))
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('report link:'+target,(here/target.split('#')[0]).exists())
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':118,'f1002Tests':30,'preservedFiles':len(old),'realCloudCalls':0,'gate':'NOT_RUN'}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
