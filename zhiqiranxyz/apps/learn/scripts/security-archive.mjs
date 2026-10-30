import { mkdir, open, readFile, rename, unlink, lstat } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
const sha = (b) => createHash("sha256").update(b).digest("hex");
async function durableWrite(file, body) {
  const h = await open(file, "wx", 0o600);
  try {
    await h.writeFile(body);
    await h.sync();
  } finally {
    await h.close();
  }
}
async function syncDirectory(root) {
  const h = await open(root, "r");
  try {
    await h.sync();
  } finally {
    await h.close();
  }
}
// Independent volume, not part of the business DB backup. One unresolved intent
// blocks subsequent writes/recovery until an operator reconciles the live DB.
export function createFileSecurityArchive(directory) {
  const root = path.resolve(directory),
    pending = path.join(root, "pending.json"),
    current = path.join(root, "current.json");
  return {
    async stage(checkpoint) {
      await mkdir(root, { recursive: true, mode: 0o700 });
      if ((await lstat(root)).isSymbolicLink())
        throw Error("SECURITY_ARCHIVE_UNSAFE");
      try {
        await lstat(pending);
        throw Error("SECURITY_ARCHIVE_UNCERTAIN");
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
      const head = sha(JSON.stringify(checkpoint));
      try {
        if (JSON.parse(await readFile(current, "utf8")).head === head)
          return null;
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
      const token = randomUUID();
      await durableWrite(pending, JSON.stringify({ token, head, checkpoint }));
      await syncDirectory(root);
      return token;
    },
    async committed(token) {
      if (token === null) return;
      const intent = JSON.parse(await readFile(pending, "utf8"));
      if (intent.token !== token) throw Error("SECURITY_ARCHIVE_UNCERTAIN");
      const temp = path.join(root, token + ".json");
      await durableWrite(
        temp,
        JSON.stringify({ head: intent.head, checkpoint: intent.checkpoint }),
      );
      await rename(temp, current);
      await syncDirectory(root);
      await unlink(pending);
      await syncDirectory(root);
    },
    async latest() {
      try {
        await lstat(pending);
        throw Error("SECURITY_ARCHIVE_UNCERTAIN");
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
      const result = JSON.parse(await readFile(current, "utf8"));
      if (sha(JSON.stringify(result.checkpoint)) !== result.head)
        throw Error("SECURITY_ARCHIVE_CORRUPT");
      return result;
    },
  };
}
