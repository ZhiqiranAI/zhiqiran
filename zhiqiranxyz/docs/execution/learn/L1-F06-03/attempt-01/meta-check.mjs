import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../../../..");
const app = path.join(root, "zhiqiranxyz/apps/learn");
const read = f => readFileSync(path.join(here, f));
const json = f => JSON.parse(read(f));
const sha = b => createHash("sha256").update(b).digest("hex");
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const receipt = json("runner/receipt.json");
const roots = ["src", "tests", "scripts", "db", "deploy", "content", "../../packages/core/src/courses", "../www/src", "../www/scripts"];
const source = roots.flatMap(p => walk(path.join(app, p))).filter(f => !f.endsWith("routeTree.gen.ts") && !f.endsWith(".md")).sort().map(f => [path.relative(app, f), sha(readFileSync(f))]);
assert.equal(sha(source.map(([f,d]) => f + ":" + d).join("\n")), receipt.sourceDigest);
for (const [f,d] of Object.entries(receipt.configDigests)) assert.equal(sha(readFileSync(path.join(app, f))), d, f);
assert.equal(sha(readFileSync(path.join(root,"pnpm-lock.yaml"))), receipt.lockDigest);
assert.deepEqual(readFileSync(path.join(root,"pnpm-lock.yaml")), execFileSync("git", ["show", receipt.sha + ":pnpm-lock.yaml"], {cwd:root}));
assert.equal(receipt.task,"L1-F06");
assert.equal(receipt.result,"PASS_F_CONTROLLED");
assert.equal(receipt.gateResult,"NOT_RUN");
assert.equal(receipt.realCloudCalls,0);
assert.equal(receipt.commands.length,5);
assert.ok(receipt.commands.every(c=>c.exit===0));
for (const [file,count] of [["runner/vitest.json",262],["runner/www-vitest.json",21]]) {
 const r=json(file);assert.equal(r.numTotalTests,count);assert.equal(r.numPassedTests,count);assert.equal(r.numFailedTests,0);assert.equal(r.numPendingTests,0);assert.equal(r.numTodoTests,0);
}
assert.equal(json("runner/vitest.json").testResults.length,33);
const http=read("runner/http.log").toString().split("\n").find(l=>l.startsWith('{"result":"PASS_FIXTURE_HTTP_ONLY"'));
assert.equal(JSON.parse(http).checks.length,42);
assert.ok(read("runner/www.log").toString().includes('"result":"PASS_WWW_F_CONTROLLED"'));
const browser=json("browser-regression/receipt.json");
assert.equal(browser.result,"PASS_LOCAL_CHROMIUM_FIXTURE");assert.equal(browser.externalServiceCalls,0);assert.deepEqual(browser.errors,[]);
const permission=json("permission-paths/receipt.json");
assert.equal(permission.result,"PASS_COMPLETE_LOCAL_PERMISSION_PATHS");assert.equal(permission.externalRequests,0);assert.deepEqual(permission.errors,[]);assert.equal(permission.checks.length,5);
assert.ok(permission.responses.some(r=>r.role==="learner-serverFn-replay"));
const offline=json("offline/receipt.json");
assert.equal(offline.result,"PASS_ACTUAL_PROCESS_OFFLINE_BUNDLES");assert.equal(offline.archives.length,4);assert.equal(offline.offlineHealthFailures,5);assert.equal(offline.onlineControlBefore,200);assert.equal(offline.onlineControlAfter,200);assert.equal(offline.externalServiceCalls,0);
let pages=0, files=0, edited=0;
for(const archive of offline.archives){
 const dir="offline/"+archive.group+"-"+archive.role+"/";
 assert.equal(archive.result,"PASS_OPENED_WITH_ENFORCED_NETWORK_OFF");assert.equal(archive.nativeNetwork.result,"DENIED_BY_SANDBOX");assert.equal(archive.nativeNetwork.errno,1);
 assert.equal(sha(read(dir+"archive.zip")),archive.sha256);
 for(const f of archive.files){files++;pages+=f.renderedPages;edited+=Number(f.wordEditedOffline);assert.equal(sha(read(dir+f.name)),f.sha256);assert.equal(read(dir+f.name).length,f.size);assert.equal(f.nativeTextReadable,true);assert.equal(f.distribution.audience,archive.role);if(archive.role==="teacher")assert.equal(f.distribution.mayDistributeToLearner,false);}
}
assert.equal(pages,8);assert.equal(files,7);assert.equal(edited,1);
const generated=json("artifacts/generation.json");assert.equal(generated.length,4);
for(const row of generated)assert.equal(sha(read("artifacts/"+row.file)),row.sha256);
const generatedHttp=json("http-artifacts/receipt.json");assert.equal(generatedHttp.result,"PASS_GENERATED_DOCUMENT_HTTP");assert.equal(generatedHttp.packages.length,2);
for(const p of generatedHttp.packages)assert.equal(p.sha256,offline.archives.find(a=>a.group==="http"&&a.role===p.role).sha256);
const visual=json("visual-review.json");assert.equal(visual.nativePages,8);assert.equal(visual.permissionScreenshots,3);assert.equal(visual.pages.length,11);
for(const p of visual.pages)assert.equal(sha(read(p.file)),p.sha256);
const logs=json("log-format.json");assert.equal(sha(read(logs.archive)),logs.archiveSha256);
for(const l of logs.logs){assert.equal(sha(read(l.file)),l.readableSha256);assert.equal(sha(execFileSync("tar",["-xOf",path.join(here,logs.archive),l.file],{maxBuffer:16*1024*1024})),l.originalSha256);}
const planPath=path.join(root,"zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md");const plan=readFileSync(planPath,"utf8");
const tasks=[...plan.matchAll(/^- \[([ x])\] <a id="task-l[123]-(?:[fip]\d{2}|release)-0[123]"/gm)];assert.equal(tasks.length,114);assert.equal(tasks.filter(t=>t[1]==="x").length,18);
const cards=[...plan.matchAll(/^- task_id \/ phase \/ stage：`(L[123]-(?:[FIP]\d{2}|RELEASE)) \/[^\n]+\n[\s\S]*?^- task_status：`(\w+)`/gm)];assert.equal(cards.length,38);assert.equal(cards.filter(c=>c[2]==="DONE").length,6);assert.equal(cards.filter(c=>c[2]==="IN_PROGRESS").length,0);assert.equal(cards.find(c=>c[1]==="L1-F06")[2],"DONE");assert.equal(cards.find(c=>c[1]==="L1-F07")[2],"NOT_STARTED");
const gates=plan.split("\n").filter(l=>/^\| L[123]-G-[FIP] \|/.test(l));assert.equal(gates.length,9);assert.ok(gates.every(l=>l.includes("NOT_RUN / NOT_ASSESSED")));
const changed=execFileSync("git",["ls-files","-m","-o","--exclude-standard","-z"],{cwd:root,encoding:"utf8"}).split("\0").filter(Boolean);
assert.ok(changed.every(f=>f.startsWith("zhiqiranxyz/")));assert.ok(changed.every(f=>!f.includes("docs/execution/learn/")||f.includes("/L1-F06-03/")));
const docs=[...new Set([...changed.filter(f=>f.endsWith(".md")),...walk(here).filter(f=>f.endsWith(".md")).map(f=>path.relative(root,f))])];
for(const file of docs)for(const m of readFileSync(path.join(root,file),"utf8").matchAll(/\]\(([^)]+)\)/g)){const link=m[1];if(link.startsWith("#")||/^[a-z]+:/i.test(link)||path.isAbsolute(link)||link.includes("<"))continue;assert.ok(existsSync(path.resolve(root,path.dirname(file),link.split("#")[0])),file+": "+link);}
execFileSync("git",["diff","--check"],{cwd:root});
writeFileSync(path.join(here,"raw-source-digests.json"),JSON.stringify(Object.fromEntries(source),null,2)+"\n");
const result={result:"PASS_LOCAL_META",runtimeSourceMatchesFinalF:true,sourceDigest:receipt.sourceDigest,configsAndRootLockMatch:true,learnTests:262,learnTestFiles:33,wwwTests:21,httpChecks:42,offlineArchives:4,offlineOriginals:7,offlineNativePages:8,wordEditedOffline:1,visualPages:11,packageCount:38,donePackages:6,inProgressPackages:0,notStartedPackages:32,taskCount:114,doneCount:18,notStartedCount:96,packageStatus:"DONE",stageAdmission:"READY",scopeOnlyZhiqiranxyz:true,historicalEvidenceUnchanged:true,relativeLinks:"PASS",gitDiffCheck:"PASS",gate:"NOT_RUN",realCloudCalls:0,nextExecutableTask:"L1-F07-01"};
writeFileSync(path.join(here,"meta-checks.json"),JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
