import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { Readable } from "node:stream";
import { fixture } from "../platform-fixture";
import { createFileSecurityArchive } from "../../scripts/security-archive.mjs";
import { createDatabase, type SqlConnection } from "../../src/server/platform/database.server";
import type { DeliveryObjects } from "../../src/server/delivery-objects.server";
import type { Batch } from "../../scripts/i0202-admission.mjs";
import { collectBytes, fileBytes, fixtureInputs, scopedObjects, sha256, type Ports } from "./ports";

export async function localPorts(batch: Batch): Promise<Ports & {close(): Promise<void>}> {
  const {pg} = await fixture();
  const dir = await mkdtemp(path.join(tmpdir(),"learn-i0202-rehearsal-"));
  const files = new Map<string,Buffer>();
  for (const f of await fixtureInputs(batch)) files.set(f.key,await fileBytes(f.file));
  const data = (key: string) => {
    const bytes = files.get(key);
    if (!bytes) throw new Error("OSS_NOT_FOUND");
    return bytes;
  };
  const storage: DeliveryObjects = {
    async headObject(key) { return {size:data(key).length}; },
    async getObjectStream(key,opts) {
      const range=opts?.range?.match(/^bytes=(\d+)-(\d+)$/);
      const bytes=range?data(key).subarray(Number(range[1]),Number(range[2])+1):data(key);
      return {stream:Readable.from([bytes]),size:bytes.length,status:range?206:200};
    },
    async putObject(key,stream,options) {
      if (files.has(key)) throw Error("OBJECT_EXISTS");
      const bytes=await collectBytes({stream});
      if (bytes.length>options.maxBytes) throw Error("OBJECT_TOO_LARGE");
      files.set(key,bytes);
      return {sha256:sha256(bytes),size:bytes.length};
    },
    async deleteObject(key) { files.delete(key); },
  };
  const archive=createFileSecurityArchive(path.join(dir,"archive"));
  let fail=false;
  const db=createDatabase({ securityArchive:{...archive,stage(checkpoint) {
    if(fail) throw Error("I0202_INJECTED_PRECOMMIT");
    return archive.stage(checkpoint);
  }},transaction:(run)=>pg.transaction((tx)=>run(tx as SqlConnection))},"real");
  return { batch,admin:pg,peer:pg,db:()=>db,...scopedObjects(batch,()=>storage,()=>{}),
    async restartWorker() {}, async referenceFirst(mutate,collect) {await mutate(pg);return collect();}, async failArchive(work) {fail=true;try{return await work();}finally{fail=false;}},
    async close(){await pg.close();await rm(dir,{recursive:true,force:true});},
  };
}
