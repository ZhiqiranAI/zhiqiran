"""Local evidence/preservation verification; emits metadata, never calls services or signs Gate."""
from pathlib import Path
import json,hashlib,subprocess,re,tarfile,struct
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/tool';pkg=root/'zhiqiranxyz/packages/prompt-optimizer-adapter'
load=lambda p:json.loads(p.read_text());hash=lambda b:hashlib.sha256(b).hexdigest();checks=[]
def check(name,condition):
 if not condition:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');tests=load(here/'vitest.json');meta=load(here/'acceptance.json')
check('source-bound F1101 only',r['task']=='L2-F11-01' and r['selectedSubtasks']==['L2-F11-01'] and r['stage']=='F' and r['mode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F1101_CONTROLLED')
check('no package or Gate promotion',r['packageComplete'] is False and r['gate']=='NOT_RUN' and r['nextTask']=='L2-F11-02')
check('eleven commands exit0',len(r['commands'])==11 and all(x['exit']==0 and x['signal'] is None for x in r['commands']))
check('163 tests14 files no skips',tests['success'] and tests['numTotalTests']==tests['numPassedTests']==163 and not tests['numFailedTests'] and not tests['numPendingTests'] and not tests['numTodoTests'] and len(tests['testResults'])==14)
registry={**load(app/'acceptance/f09-tests.json'),**load(app/'acceptance/f10-tests.json'),**load(app/'acceptance/f11-tests.json')};names=[a['fullName'] for f in tests['testResults'] for a in f['assertionResults']]
check('exact registered assertions',len(names)==len(set(names))==163 and set(names)=={n for group in registry.values() for n in group} and all(a['status']=='passed' for f in tests['testResults'] for a in f['assertionResults']))
check('26 F1101 and137 regression',len(registry['L2-F11-01'])==26 and len(names)-len(registry['L2-F11-01'])==137)
mapping=load(here/'assertions.json');check('assertion bindings',len(mapping)==163 and {a['testName'] for a in mapping}==set(names) and all(a['sha']==r['sha'] and a['verificationId']==r['verificationId'] and a['status']=='passed' for a in mapping))
inputs=load(here/'source-inputs.json');check('sourceDigest exact',hash(json.dumps(inputs,separators=(',',':'),ensure_ascii=False).encode())==r['sourceDigest'])
for item in inputs:
 p=(app/item['file']).resolve();check('current:'+item['file'],hash(p.read_bytes())==item['sha256']);committed=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root);check('committed:'+item['file'],hash(committed)==item['sha256'])
check('root and tool locks unchanged',hash((root/'pnpm-lock.yaml').read_bytes())==r['rootLockDigest'] and hash((app/'pnpm-lock.yaml').read_bytes())==r['appLockDigest'])
check('source-bound full F10 predecessor unchanged',r['predecessors']==['L1-G-F','L2-F09','L2-F10'])
check('A and B rebuilt offline',r['coreBuild']['result']=='PASS_FIXED_BUILD_REPRODUCED' and not r['coreBuild']['networkCalls'] and load(here/'candidate-b-receipt.json')['result']=='PASS_CONTROLLED_B_REPRODUCED')
p=load(here/'workshop-browser.json');ledger=load(here/'ledger.json')
check('same-run Chromium proof',p['verificationId']==r['verificationId'] and p['result']=='PASS_F1101_BROWSER_WORKSHOP' and p['browser'] and len(p['checks'])==6 and not p['pageErrors'] and not p['externalRequests'])
check('five actual browser model requests',p['actualLoopbackModelRequests']==len(p['requests'])==5 and [q['kind'] for q in p['requests']]==['optimize','iterate','optimize','empty','cancel'])
check('locked output quota on actual wire',all(q['maxOutputTokens']==4096 and q['messages'] for q in p['requests']))
check('durable browser outcomes',ledger['attempts']==5 and ledger['successes']==3 and ledger['sourceEdges']==1 and ledger['runs']==[{'state':'canceled','n':1},{'state':'failed','n':1},{'state':'succeeded','n':3}])
check('cancellation not zero cost or provider end',ledger['providerSeats']==1 and ledger['costReserved']==100 and ledger['costActual']==80)
cfg=ledger['configuration'];model=cfg['prompt']['model']
check('explicit conservative model budget',model['contextWindowTokens']==131072 and model['maxOutputTokens']==4096 and model['tokenBudgetVersion']=='utf8-bytes-v1')
canonical=lambda v:json.dumps(v,separators=(',',':'),ensure_ascii=False,sort_keys=True)
check('model/template snapshot hashes',hash(canonical(model).encode())==cfg['modelConfigDigest'] and hash(canonical(cfg['prompt']['templates']).encode())==cfg['templateVersion'])
for f,w in [('workshop-1366.png',1366),('workshop-390.png',390)]:
 b=(here/f).read_bytes();check('actual PNG:'+f,b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])[0]==w and struct.unpack('>II',b[16:24])[1]>800)
client=load(here/'client-boundary.json');check('client markers',client['sha']==r['sha'] and client['verificationId']==r['verificationId'] and client['clientFilesChecked']==len(client['files'])>0 and not client['coreAInClient'] and not client['coreBInClient'] and not client['fixtureCredentialInClient'])
for f in client['files']:check('actual client:'+f['file'],hash((app/'.output/public'/f['file']).read_bytes())==f['sha256'])
oldhttp=load(here/'prompt-http-worker.json');oldworker=load(here/'built-worker.json');upgrade=load(here/'upgrade-process.json')
check('F10 current independent Worker regression',oldhttp['verificationId']==oldworker['verificationId']==r['verificationId'] and oldhttp['actualLoopbackHttpRequests']==5 and oldworker['attempts']==4 and oldworker['successes']==2 and oldworker['heldProviderSeats']==1 and oldworker['unknownCostReserved']==100 and oldhttp['coreInClient'] is False)
check('F10 current upgrade/restart/rollback',upgrade['verificationId']==r['verificationId'] and upgrade['result']=='PASS_F1003_PERSISTENT_UPGRADE_ROLLBACK' and len(upgrade['phases'])==7 and sum(x['signal']=='SIGKILL' for x in upgrade['phases'])==2 and upgrade['actualLoopbackModelRequests']==7 and upgrade['fixtureEndQueries']==1 and upgrade['phases'][2]['aNotRepeated'] and upgrade['phases'][2]['pairDeadlineUnchanged'])
check('unknown remains uncertain after end evidence',upgrade['phases'][-1]['parentState']=='uncertain' and upgrade['phases'][-1]['providerSeats']==0 and upgrade['phases'][-1]['readerRetained'])
check('zero real services',all(not proof.get('realCloudCalls') and not proof.get('realModelCalls') for proof in [r,p,ledger,oldhttp,oldworker,upgrade]))
check('metadata binding',meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'] and meta['packageComplete'] is False and meta['gate']=='NOT_RUN')
handoff=load(here/'handoff.json')['items'];check('eight future obligations retained',len(handoff)==8 and all(h['status']=='NOT_RUN' and h['sourceTask']=='L2-F11-01' and h['targetTask'] and h['missingPrerequisite'] for h in handoff))
old=load(here/'preserved-inputs.json')['inputs']
for item in old:
 check('old bytes:'+item['file'],hash((root/item['file']).read_bytes())==item['sha256']);blob=subprocess.check_output(['git','rev-parse',r['sha']+':'+item['file']],cwd=root,text=True).strip();check('old blob:'+item['file'],blob==item['blob'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F11：')[1].split('<a id="task-l2-f01">')[0]
check('F11 state only01 complete','- task_status：`IN_PROGRESS`' in card and '"L2-F11-01":"DONE"' in card and '"L2-F11-02":"NOT_STARTED"' in card and '"L2-F11-03":"NOT_STARTED"' in card and '- [x] <a id="task-l2-f11-01">' in card and '- [ ] <a id="task-l2-f11-02">' in card and '下一可执行 **L2-F11-02**' in plan)
for item in load(here/'task-document-inputs.json'):check('task document:'+item['file'],hash((root/item['file']).read_bytes())==item['currentWorktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz') as archive:
 logs=archive.getnames();check('formal raw logs retained',all('formal/'+c['label']+'.log' in logs for c in r['commands']) and 'browser-formal/server.log' in logs and all('process-formal/'+p['phase']+'.log' in logs for p in upgrade['phases']))
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('report link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('authorized paths only',all(f.startswith('zhiqiranxyz/') for f in changed['files']) and 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md' not in changed['files'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':163,'f1101Tests':26,'packageComplete':False,'preservedFiles':len(old),'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN'}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
