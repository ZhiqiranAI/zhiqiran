"""Read-only evidence checks; does not run services, tests, Gate or rebind receipts."""
from pathlib import Path
import hashlib,json,subprocess,re
here=Path(__file__).resolve().parent
root=here.parents[5]
app=root/'zhiqiranxyz/apps/tool'
load=lambda p:json.loads(p.read_text())
hash=lambda b:hashlib.sha256(b).hexdigest()
checks=[]
def check(name, condition):
 if not condition:raise AssertionError(name)
 checks.append(name)
r=load(here/'receipt.json'); tests=load(here/'vitest.json'); meta=load(here/'acceptance.json'); assertions=load(here/'assertions.json')
check('source-bound task/stage/mode',r['task']=='L2-F10-01' and r['stage']=='F' and r['mode']=='fixture' and r['sourceBound'] and r['result']=='PASS_F1001_CONTROLLED')
check('no whole-package or Gate promotion',r['packageComplete'] is False and r['gate']=='NOT_RUN' and r['nextTask']=='L2-F10-02')
check('six commands exit0',len(r['commands'])==6 and all(c['exit']==0 and c['signal'] is None for c in r['commands']))
check('88 tests, no skips or failures',tests['success'] and tests['numTotalTests']==tests['numPassedTests']==88 and not tests['numFailedTests'] and not tests['numPendingTests'] and not tests['numTodoTests'] and len(tests['testResults'])==9)
registered={**load(app/'acceptance/f09-tests.json'),**load(app/'acceptance/f10-tests.json')}
names=[a['fullName'] for f in tests['testResults'] for a in f['assertionResults']]
check('exact registered nonempty assertions',len(names)==len(set(names))==88 and set(names)=={n for group in registered.values() for n in group} and all(a['status']=='passed' for f in tests['testResults'] for a in f['assertionResults']))
check('mapping preserves names/current binding',len(assertions)==88 and {a['testName'] for a in assertions}==set(names) and all(a['sha']==r['sha'] and a['verificationId']==r['verificationId'] and a['status']=='passed' for a in assertions))
inputs=load(here/'source-inputs.json')
check('input digest',hash(json.dumps(inputs,separators=(',',':'),ensure_ascii=False).encode())==r['sourceDigest'])
for item in inputs:
 p=(app/item['file']).resolve();check('current input:'+item['file'],hash(p.read_bytes())==item['sha256'])
 committed=subprocess.check_output(['git','show',r['sha']+':'+str(p.relative_to(root))],cwd=root)
 check('committed input:'+item['file'],hash(committed)==item['sha256'])
check('root/tool locks unchanged',hash((root/'pnpm-lock.yaml').read_bytes())==r['rootLockDigest'] and hash((app/'pnpm-lock.yaml').read_bytes())==r['appLockDigest'])
build=load(here/'build.json'); adapter=root/'zhiqiranxyz/packages/prompt-optimizer-adapter'
check('fixed artifact/notice/type bytes',hash((adapter/'releases/core.cjs.gz').read_bytes())==build['artifactSha256'] and hash((adapter/'releases/THIRD_PARTY_NOTICES.json').read_bytes())==build['noticesSha256'] and hash((adapter/'releases/server.d.ts').read_bytes())==build['typesSha256'])
check('build reproduced and no real calls',r['coreBuild']['result']=='PASS_FIXED_BUILD_REPRODUCED' and not r['coreBuild']['networkCalls'] and not r['realCloudCalls'] and not r['workerModelCalls'])
check('metadata matches receipt',meta['sha']==r['sha'] and meta['sourceDigest']==r['sourceDigest'] and meta['verificationId']==r['verificationId'])
handoff=load(here/'handoff.json');check('all future duties explicit NOT_RUN',len(handoff)==9 and all(h['status']=='NOT_RUN' and h['sourceTask']=='L2-F10-01' and h['targetTask'] and h['missingPrerequisite'] for h in handoff))
for item in load(here/'preserved-inputs.json')['inputs']:
 p=root/item['file'];check('historical byte preservation:'+item['file'],hash(p.read_bytes())==item['sha256'])
 blob=subprocess.check_output(['git','rev-parse',r['sha']+':'+item['file']],cwd=root,text=True).strip()
 check('historical source blob:'+item['file'],blob==item['blob'])
plan=(root/'zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md').read_text();card=plan.split('#### L2-F10：')[1].split('<a id="task-l2-f11">')[0]
check('task state correctly split', '- task_status：`IN_PROGRESS`' in card and '"L2-F10-01":"DONE"' in card and '"L2-F10-02":"NOT_STARTED"' in card and '- [x] <a id="task-l2-f10-01">' in card)
check('local Node upgrade verified',load(here/'node-upgrade.json')['nvmDefault']=='24.22.1' and load(here/'node-upgrade.json')['freshLoginShell'][0]=='v24.22.1')
# Validate local links in the task's hand-written report.
report=(here/'review.md').read_text()
for target in re.findall(r'\]\(([^)]+)\)',report):
 if not re.match(r'\w+://',target):check('report link:'+target,(here/target.split('#')[0]).exists())
result={'result':'PASS_METADATA_AND_PRESERVATION_ONLY','checks':len(checks),'sha':r['sha'],'verificationId':r['verificationId'],'sourceBound':True,'testCount':88,'preservedFiles':len(load(here/'preserved-inputs.json')['inputs']),'gate':'NOT_RUN','realCloudCalls':0}
(here/'meta-checks.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
