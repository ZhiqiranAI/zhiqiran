import "../fixture-guard.mjs";
import { PGlite } from "@electric-sql/pglite";
import { createPublicKey } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { openLocalMaterials } from "./index.mjs";

const [directory, publicKey, action, actor, ...args] = process.argv.slice(2);
if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1" ||
  process.env.NODE_ENV === "production"
)
  throw Error("RV04_FIXTURE_REQUIRED");
if (
  !directory ||
  !publicKey ||
  !actor ||
  args.length !== { import: 1, review: 3, revoke: 1 }[action]
) {
  throw Error(
    "Usage: command.mjs <workspace> <issuer.pem> import <operator> <packet-directory> | review <reviewer> <selection.json> <file> <note> | revoke <operator> <permit-id>",
  );
}

async function readBounded(file, maxSize) {
  const st = await lstat(file);
  if (!st.isFile() || st.size > maxSize) throw Error("RV04_INPUT_FILE");
  return readFile(file);
}

const workspace = await realpath(directory);
const dbPath = path.join(workspace, "db");
if (!(await lstat(dbPath)).isDirectory()) throw Error("RV04_LOCAL_DB_REQUIRED");
const pg = new PGlite(dbPath);
try {
  await pg.waitReady;
  const trustedIssuer = createPublicKey(await readBounded(publicKey, 4096));
  const service = await openLocalMaterials(pg, workspace, trustedIssuer);
  let result;
  if (action === "import") {
    const packet = await realpath(args[0]);
    const manifest = await readBounded(
      path.join(packet, "permit.json"),
      131072,
    );
    const signature = await readBounded(path.join(packet, "permit.sig"), 64);
    const { materials } = JSON.parse(manifest.toString("utf8"));
    if (!Array.isArray(materials) || materials.length > 32)
      throw Error("RV04_INVALID_PERMIT");
    const files = new Map();
    for (const { id, format } of materials) {
      if (
        typeof id !== "string" ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(id) ||
        !["pdf", "docx", "txt"].includes(format)
      )
        throw Error("RV04_INVALID_MATERIAL");
      files.set(
        id,
        await readBounded(
          path.join(packet, id + "." + format),
          5 * 1024 * 1024,
        ),
      );
    }
    result = await service.importMaterials(actor, manifest, signature, files);
  } else if (action === "review") {
    const target = JSON.parse(
      (await readBounded(args[0], 4096)).toString("utf8"),
    );
    result = await service.offlineReview(
      actor,
      target,
      await readBounded(args[1], 5 * 1024 * 1024),
      args[2],
    );
  } else {
    result = { revoked: await service.revoke(actor, args[0]) };
  }
  console.log(JSON.stringify(result));
} finally {
  await pg.close();
}
