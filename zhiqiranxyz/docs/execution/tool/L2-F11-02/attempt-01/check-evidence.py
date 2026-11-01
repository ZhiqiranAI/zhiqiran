"""Local evidence/byte verification; emits metadata only, never calls providers or signs Gate."""
from pathlib import Path
import json,hashlib,subprocess,re,tarfile,struct
here=Path(__file__).resolve().parent;root=here.parents[5];app=root/'zhiqiranxyz/apps/tool';pkg=root/'zhiqiranxyz/packages/prompt-optimizer-adapter'
load=lambda p:json.loads(p.read_text());hash=lambda b:hashlib.sha256(b).hexdigest();canonical=lambda v:json.dumps(v,separators=(',',':'),ensure_ascii=False,sort_keys=True);digest=lambda v:hash(canonical(v).encode());checks=[]
def check(name,condition):
 if not condition:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json');tests=load(here/'vitest.json');meta=load(here/'acceptance.json')
check('source-bound F1102 only',r['task']=='L2-F11-02' and r['selectedSubtasks']==['L2-F11-02'] and r['stage']=='F' and r['mode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F1102_CONTROLLED' and r['node']=='v24.22.1')
check('no full F11 or Gate promotion',r['packageComplete'] is False and r['gate']=='NOT_RUN' and r['nextTask']=='L2-F11-03')
check('13 commands exit0',len(r['commands'])==13 and all(x['exit']==0 and x['signal'] is None for x in r['commands']))
check('203 tests16 files no skips',tests['success'] and tests['numTotalTests']==tests['numPassedTests']==203 and not tests['numFailedTests'] and not tests['numPendingTests'] and not tests['numTodoTests'] and len(tests['testResults'])==16)
registry={**load(app/'acceptance/f09-tests.json'),**load(app/'acceptance/f10-tests.json'),**load(app/'acceptance/f11-tests.json')};names=[a['fullName'] for f in tests['testResults'] for a in f['assertionResults']]
check('exact registered assertions',len(names)==len(set(names))==203 and set(names)=={n for group in registry.values() for n in group} and all(a['status']=='passed' for f in tests['testResults'] for a in f['assertionResults']))
check('40 F1102 and163 regression',len(registry['L2-F11-02'])==40 and len(names)-len(registry['L2-F11-02'])==163 and len(r['assertions'])==1 and r['assertions'][0]['tests']==registry['L2-F11-02'])
mapping=load(here/'assertions.json');check('assertion bindings',len(mapping)==203 and {a['testName'] for a in mapping}==set(names) and all(a['sha']==r['sha'] and a['verificationId']==r['verificationId'] and a['status']=='passed' for a in mapping))
inputs=load(here/'source-inputs.json');check('sourceDigest exact',hash(json.dumps(inputs,separators=(',',':'),ensure_ascii=False).encode())==r['sourceDigest'])
for item in inputs:
 p=(app/item['file']).resolve();check('current:'+item['file'],hash(p.read_bytes())==item['sha256']);committed=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root);check('committed:'+item['file'],hash(committed)==item['sha256'])
check('root/tool locks unchanged',hash((root/'pnpm-lock.yaml').read_bytes())==r['rootLockDigest'] and hash((app/'pnpm-lock.yaml').read_bytes())==r['appLockDigest'])
check('source-bound F1101 predecessor',r['predecessors']==['L1-G-F','L2-F09','L2-F10','L2-F11-01'])
check('A/B reproduced offline',r['coreBuild']['result']=='PASS_FIXED_BUILD_REPRODUCED' and not r['coreBuild']['networkCalls'] and load(here/'candidate-b-receipt.json')['result']=='PASS_CONTROLLED_B_REPRODUCED')
check('SQL004 exact and additive',(here/'forward-004.sql').read_bytes()==(app/'db/forward/004-prompt-comparisons.sql').read_bytes() and 'CREATE TABLE IF NOT EXISTS' in (here/'forward-004.sql').read_text() and 'purged boolean' in (here/'forward-004.sql').read_text())
p=load(here/'comparison-browser.json');ledger=load(here/'comparison-ledger.json');state=load(here/'business-state.json');process=load(here/'comparison-process.json')
check('same-run Chromium proof',p['verificationId']==r['verificationId'] and p['result']=='PASS_F1102_COMPARISON_BROWSER' and p['browser'] and len(p['checks'])==6 and not p['pageErrors'] and not p['externalRequests'] and not p['coreInClient'])
check('9 browser HTTP requests',p['actualLoopbackModelRequests']==len(p['requests'])==9 and [q['side'] for q in p['requests']]==['source','A','B']*3)
check('browser atomic totals',ledger['attempts']==9 and ledger['successes']==5 and ledger['sourceEdges']==3 and ledger['providerSeats']==0 and ledger['costReserved']==0 and ledger['costActual']==180)
check('2 complete comparisons1 partial',len(ledger['comparisons'])==3 and sum(c['comparison'] is not None for c in ledger['comparisons'])==2 and ledger['runs']==[{'state':'failed','n':1},{'state':'succeeded','n':5}])
for kind in ['system','user','partial']:
 wires=[q for q in p['requests'] if q['kind']==kind and q['side']!='source'];check('two sequential sides:'+kind,len(wires)==2 and [q['side'] for q in wires]==['A','B'])
 check('one model and params:'+kind,[(q['model'],q['temperature'],q['maxOutputTokens']) for q in wires]==[('fixture-workshop',0.2,4096)]*2)
 record=next(c for c in ledger['comparisons'] if ('BROWSER-'+kind.upper()) in c['spec']['source']['originalPrompt']);spec=record['spec']
 check('spec digest:'+kind,digest(spec)==record['spec_digest'] and spec['contract']==record['assembly_version']=='prompt-workshop-ab-v1' and 'source' in spec)
 for side,wire in zip(['A','B'],wires):
  check('exact core wire:'+kind+side,wire['messages']==[{'role':'system','content':spec[side]['systemPrompt']},{'role':'user','content':spec[side]['userPrompt']}] and digest(wire['messages'])==spec['messagesDigest'][side] and spec[side]['literalMessages'] is True)
 if kind=='user':
  check('user fixed system and explicit empty case',wires[0]['messages'][0]==wires[1]['messages'][0] and spec['testInput']=='' and wires[0]['messages'][1]['content'].endswith('--- 同条件测试输入（JSON字符串） ---\n""') and wires[1]['messages'][1]['content'].endswith('--- 同条件测试输入（JSON字符串） ---\n""'))
 else:check('system same literal case:'+kind,wires[0]['messages'][1]==wires[1]['messages'][1] and wires[0]['messages'][1]['content']==spec['testInput'])
 if kind=='system':check('value never recursively expanded','literal {{opaque}} $&' in wires[0]['messages'][0]['content'] and '{{name}}' in spec['testInput'])
 if kind=='partial':check('partial has no completed comparison',record['comparison'] is None and record['comparison_digest'] is None)
 else:
  comparison=record['comparison'];check('atomic comparison hash:'+kind,digest(comparison)==record['comparison_digest'] and comparison['runId']==record['run_id'] and comparison['messagesDigest']==spec['messagesDigest'] and comparison['conditionsDigest']==digest(spec['conditions']) and comparison['qualityAssessment']=='NOT_ASSESSED' and comparison['outputs']==[{'step':side,'outputDigest':digest({'text':kind.upper()+' answer '+side})} for side in ['A','B']])
model=ledger['configuration']['prompt']['model'];check('approved conservative context and output',model['contextWindowTokens']==131072 and model['maxOutputTokens']==4096 and model['tokenBudgetVersion']=='utf8-bytes-v1' and digest(model)==ledger['configuration']['modelConfigDigest'])
check('separate business process same run',process['verificationId']==r['verificationId'] and process['result']=='PASS_F1102_BUSINESS_PROCESS_RESTART' and process['actualLoopbackModelRequests']==len(process['requests'])==3)
ph=process['phases'];check('3 actual phases1 SIGKILL',[q['phase'] for q in ph]==['seed','crash-after-A','resume-B'] and ph[0]['exit']==ph[2]['exit']==0 and ph[1]['signal']=='SIGKILL' and ph[1]['checkpoint']=='BUSINESS_A_COMMITTED_B_NOT_SENT')
check('resume only B deadline/spec immutable',ph[2]['aNotRepeated'] and ph[2]['deadlineUnchanged'] and ph[2]['specUnchanged'] and ph[2]['comparisonPersisted'] and ph[2]['attempts']==2 and ph[2]['comparisonSuccessCharges']==1 and ph[2]['totalSuccesses']==2 and ph[2]['providerSeats']==0 and ph[2]['costActual']==60 and [q['step'] for q in process['requests']]==['source','A','B'])
check('original A and deadline in state',state['result']['run']['steps'][0]['output']==state['a']['output'] and state['result']['run']['executionDeadline']==int(state['before']['execution_deadline']) and state['result']['comparison']['completed'])
for side,wire in zip(['A','B'],process['requests'][1:]):check('business process wire:'+side,digest(wire['messages'])==state['spec']['messagesDigest'][side])
for f,width in [('comparison-1366.png',1366),('comparison-390.png',390)]:
 b=(here/f).read_bytes();check('actual full PNG:'+f,b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])[0]==width and struct.unpack('>II',b[16:24])[1]>1000)
for f in ['comparison-panel-1366.png','comparison-panel-390.png']:check('actual panel PNG:'+f,(here/f).read_bytes()[:8]==b'\x89PNG\r\n\x1a\n')
client=load(here/'client-boundary.json');check('client markers',client['sha']==r['sha'] and client['verificationId']==r['verificationId'] and client['clientFilesChecked']==len(client['files'])==7 and not client['coreAInClient'] and not client['coreBInClient'] and not client['fixtureCredentialInClient'])
for f in client['files']:check('actual client:'+f['file'],hash((app/'.output/public'/f['file']).read_bytes())==f['sha256'])
oldhttp=load(here/'prompt-http-worker.json');oldworker=load(here/'built-worker.json');upgrade=load(here/'upgrade-process.json');workshop=load(here/'workshop-browser.json');workshopledger=load(here/'workshop-ledger.json')
check('legacy independent Worker regression',oldhttp['verificationId']==oldworker['verificationId']==r['verificationId'] and oldhttp['actualLoopbackHttpRequests']==5 and oldworker['attempts']==4 and oldworker['successes']==2 and oldworker['heldProviderSeats']==1 and oldworker['unknownCostReserved']==100 and oldhttp['coreInClient'] is False)
check('legacy upgrade recovery',upgrade['verificationId']==r['verificationId'] and len(upgrade['phases'])==7 and sum(x['signal']=='SIGKILL' for x in upgrade['phases'])==2 and upgrade['actualLoopbackModelRequests']==7 and upgrade['fixtureEndQueries']==1 and upgrade['phases'][2]['aNotRepeated'] and upgrade['phases'][2]['pairDeadlineUnchanged'] and upgrade['phases'][-1]['parentState']=='uncertain')
check('F1101 browser regression separate ledger',workshop['verificationId']==r['verificationId'] and workshop['result']=='PASS_F1101_BROWSER_WORKSHOP' and workshop['actualLoopbackModelRequests']==5 and workshopledger['attempts']==5 and workshopledger['successes']==3 and workshopledger['providerSeats']==1 and workshopledger['costReserved']==100 and workshopledger['costActual']==80)
check('zero real services',all(not proof.get('realCloudCalls') and not proof.get('realModelCalls') for proof in [r,p,ledger,process,oldhttp,oldworker,upgrade,workshop,workshopledger]))
check('metadata binding',meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'] and meta['packageComplete'] is False and meta['gate']=='NOT_RUN')
handoff=load(here/'handoff.json')['items'];check('7 future obligations retained',len(handoff)==7 and all(h['status']=='NOT_RUN' and h['sourceTask']=='L2-F11-02' and h['targetTask'] and h['missingPrerequisite'] for h in handoff))
old=load(here/'preserved-inputs.json')['inputs']
for item in old:
 check('old bytes:'+item['file'],hash((root/item['file']).read_bytes())==item['sha256']);blob=subprocess.check_output(['git','rev-parse',r['sha']+':'+item['file']],cwd=root,text=True).strip();check('old blob:'+item['file'],blob==item['blob'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F11：')[1].split('<a id="task-l2-f01">')[0]
check('F11 state only01/02 complete','- task_status：`IN_PROGRESS`' in card and all('"L2-F11-0'+str(i)+'":"DONE"' in card for i in [1,2]) and '"L2-F11-03":"NOT_STARTED"' in card and '- [x] <a id="task-l2-f11-02">' in card and '- [ ] <a id="task-l2-f11-03">' in card and '下一可执行 **L2-F11-03**' in plan)
for item in load(here/'task-document-inputs.json'):check('task document:'+item['file'],hash((root/item['file']).read_bytes())==item['currentWorktreeSha256'])
with tarfile.open(here/'raw-logs.tar.gz') as archive:
 logs=archive.getnames();check('formal raw logs retained',all('formal/'+c['label']+'.log' in logs for c in r['commands']) and 'comparison-browser-formal/server.log' in logs and 'workshop-browser-formal/server.log' in logs and all('business-process-formal/'+p['phase']+'.log' in logs for p in ph) and all('legacy-upgrade-formal/'+p['phase']+'.log' in logs for p in upgrade['phases']))
for target in re.findall(r'\]\(([^)]+)\)',(here/'review.md').read_text()):
 if not re.match(r'\w+://',target):check('report link:'+target,(here/target.split('#')[0]).exists())
changed=load(here/'changed-files.json');check('authorized paths only',all(f.startswith('zhiqiranxyz/') for f in changed['files']) and 'zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md' not in changed['files'])
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'tests':203,'f1102Tests':40,'packageComplete':False,'preservedFiles':len(old),'changedFiles':len(changed['files']),'realCloudCalls':0,'gate':'NOT_RUN'}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
