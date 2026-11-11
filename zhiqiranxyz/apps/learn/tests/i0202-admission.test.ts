import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { it, expect } from "vitest";
import { readI0202, scopeI0202 } from "../scripts/i0202-admission.mjs";
const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const packet = new URL("../acceptance/i0202/",import.meta.url);
const bytes = (name:string)=>readFileSync(new URL(name,packet));

it.each(["B", "C"] as const)("I0202 admits only independent batch %s", (batch)=>{
  const dir=mkdtempSync(path.join(tmpdir(),"i0202-admission-test-"));
  const candidateSha="1".repeat(40), slice="N-"+batch;
  const target=scopeI0202.batches.find(b=>b.batch===batch)!;
  const put=(name:string,value:unknown)=>{
    const data=Buffer.isBuffer(value)?value:Buffer.from(JSON.stringify(value));
    writeFileSync(path.join(dir,name),data,{mode:0o600});return hash(data);
  };
  try{
    const scopeSha256=hash(bytes("scope.json"));
    const planSha256=hash(bytes("plan.json"));
    const environmentDigest=hash(JSON.stringify({scopeSha256,batch}));
    const startsAt="2026-11-11T12:00:00Z",endsAt="2026-11-11T13:00:00Z",runnerStopsAt="2026-11-11T12:40:00Z";
    const window={startsAt,endsAt,runnerStopsAt};
    const task="L1-I02-02";
    const approval={result:"APPROVED",task,candidateSha,batch,slice,...window,planSha256,scopeSha256,actions:["RDS_PREFLIGHT","SCRATCH_INIT_AND_SEED","EXACT_OSS","INDEPENDENT_SLICE_ASSERTIONS","CLEANUP"]};
    const preflight={batch,slice,result:"PASS_APPROVED_SCOPE_READONLY",database:target.database,bucket:scopeI0202.bucket,versioning:"DISABLED",initialAbsent:target.keys};
    const previousSha=put("previous.json",bytes("predecessor/receipt.json"));
    put("previous-runner.json",bytes("predecessor/formal-runner-receipt.json"));
    const caSha256=put("ca.pem",Buffer.from("synthetic CA bytes, no connection"));
    put("secrets.json",{testOnly:true});
    const localBundleDigest=put("l1-candidate.json",{synthetic:true});
    const gate={id:"L1-G-F",scope:task,result:"PASS",sha:candidateSha,bundle:"."};
    const gateDigest=put("gate.json",gate);
    function writeInputs(changes: {approval?: object; preflight?: object; gate?: object}={}) {
      const configDigest=put("manifest.json",{batch,slice,candidateSha,...window,planSha256,
        approval:"approval.json",approvalSha256:put("approval.json",changes.approval??approval),
        preflight:"preflight.json",preflightSha256:put("preflight.json",changes.preflight??preflight),
        previous:"previous.json",previousRunner:"previous-runner.json",ca:"ca.pem",caSha256,secrets:"secrets.json"});
      const i01={id:"L1-I01",result:"DONE",sha:candidateSha,batch,environmentDigest,configDigest,localBundleDigest,
        resourceVerification:preflight.result,predecessorSha256:previousSha};
      put("admission.json",{version:1,task,stage:"I",candidateSha,environmentDigest,configDigest,releaseScope:task+"/"+slice,
        i0202:{manifest:"manifest.json",localBundleDigest},receipts:{
          "L1-G-F":{evidence:"gate.json",evidenceDigest:changes.gate?put("gate.json",changes.gate):gateDigest},
          "L1-I01":{evidence:"i01.json",evidenceDigest:put("i01.json",i01)},
        }});
    }
    const context={admission:path.join(dir,"admission.json"),sha:candidateSha,env:{LEARN_ADAPTER_MODE:"real"},
      verifyFrozen:()=>({sourceSha:candidateSha}),isAncestor:()=>true,now:Date.parse("2026-11-11T12:10:00Z")};
    writeInputs();
    expect(readI0202(context).batch.batch).toBe(batch);
    expect(()=>readI0202({...context,now:Date.parse(runnerStopsAt)})).toThrow("I0202_WINDOW");
    expect(()=>readI0202({...context,sha:"2".repeat(40)})).toThrow("I0202_SHA");
    expect(()=>readI0202({...context,isAncestor:()=>false})).toThrow("I0202_BASELINE");
    writeInputs({approval:{...approval,batch:"A"}});
    expect(()=>readI0202(context)).toThrow("I0202_APPROVAL");
    writeInputs({preflight:{...preflight,initialAbsent:[]}});
    expect(()=>readI0202(context)).toThrow("I0202_PREFLIGHT_RECEIPT");
    writeInputs({gate:{...gate,scope:"L1-I02-01"}});
    expect(()=>readI0202(context)).toThrow("I0202_GATE");
    put("gate.json",gate);writeInputs();
    chmodSync(path.join(dir,"secrets.json"),0o644);
    expect(()=>readI0202(context)).toThrow("I0202_SECRETS_MODE");
    put("previous-runner.json",{});
    expect(()=>readI0202(context)).toThrow("I0202_DIGEST");
  }finally{rmSync(dir,{recursive:true,force:true});}
});
