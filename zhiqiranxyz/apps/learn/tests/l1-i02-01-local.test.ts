import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { fixture } from "./platform-fixture";
import { accountsSql, original, runJourney, setupSql, snapshotSql } from "./i02-journey";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createPackageWorker } from "../src/server/package-worker.server";
import { createDatabase, type SqlConnection } from "../src/server/platform/database.server";
import { createFileSecurityArchive } from "../scripts/security-archive.mjs";

it("I0201-LOCAL rehearses the formal business journey with local ports", async () => {
  const f = await fixture();
  const directory = await mkdtemp(path.join(tmpdir(), "learn-i0201-"));
  try {
    const bytes = await readFile(original);
    const name = createHash("sha256").update(bytes).digest("hex") + ".txt";
    await mkdir(path.join(directory, "local-edition-objects"));
    await writeFile(path.join(directory, "local-edition-objects", name), bytes);
    const objects = fixtureDeliveryObjects(directory);
    await f.pg.exec("CREATE ROLE learn_web_runtime NOLOGIN; CREATE ROLE learn_worker_runtime NOLOGIN; UPDATE learn_runtime_boundary SET allow_local_controlled=false WHERE id");
    await f.pg.exec(await readFile(new URL("../db/initialization/permissions.sql",import.meta.url),"utf8"));
    const archive = createFileSecurityArchive(path.join(directory,"checkpoint"));
    let failArchive = false;
    const db = (role: "learn_web_runtime"|"learn_worker_runtime") => createDatabase({
      securityArchive:{...archive,async stage(checkpoint) {
        if (failArchive) throw Error("I0201_INJECTED_BEFORE_COMMIT");
        return archive.stage(checkpoint);
      }},
      transaction: (work) => f.pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE " + role);
        return work(tx as SqlConnection);
      }),
    },"real");
    const database = db("learn_web_runtime");
    const workerDb = db("learn_worker_runtime");
    const worker = createPackageWorker(async () => workerDb, async () => objects);
    await f.pg.exec(await readFile(accountsSql, "utf8"));
    await runJourney({
      database, objects, key:"learn/local-editions/"+name, directory,
      seed:async (key, digest, size) => {
        await f.pg.exec(await readFile(setupSql, "utf8"));
        await f.pg.query(await readFile(new URL("./i02-asset.sql",import.meta.url),"utf8"), [key,digest,size]);
      },
      tick:async () => { expect(await worker.tick("i0201-local")).toEqual({state:"succeeded"}); },
      snapshot:async () => (await f.pg.query(snapshotSql)).rows,
      failLatePublish:async (write) => {
        failArchive=true;
        try { await write(); } finally { failArchive=false; }
      },
    });
  } finally {
    await f.pg.close();
    await rm(directory,{recursive:true,force:true});
  }
}, 45000);
