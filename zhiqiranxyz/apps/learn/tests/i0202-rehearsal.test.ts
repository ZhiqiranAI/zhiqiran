import { it } from "vitest";
import { scopeI0202 } from "../scripts/i0202-admission.mjs";
import { localPorts } from "./i0202/local";
import { cases } from "./i0202/registry";

for (const batch of scopeI0202.batches) {
  it(`I0202 rehearsal batch ${batch.batch} on PGlite and isolated local objects`, async () => {
    const p=await localPorts(batch);
    try { for(const run of Object.values(cases[batch.batch])) await run(p); }
    finally { await p.close(); }
  }, 150_000);
}
