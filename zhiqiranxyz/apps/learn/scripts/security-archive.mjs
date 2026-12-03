import { mkdir, open, readFile, rename, unlink, lstat } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const writerWaitMs = 250;
const writerPollMs = 20;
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

// Shared durable volume reference implementation. Every production transaction
// acquires the same atomic directory lock, including its SQL commit and receipt.
export async function createProductionSecurityArchive(
  directory,
  { allowQuarantine = false, identity } = {},
) {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  const { realpath } = await import("node:fs/promises");
  const context = new AsyncLocalStorage(),
    archive = createFileSecurityArchive(directory),
    root = path.resolve(directory),
    lock = path.join(root, "writer.lock");
  async function absent(file, code) {
    try {
      await lstat(file);
      throw Error(code);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
  async function prepare() {
    await mkdir(root, { recursive: true, mode: 0o700 });
    const s = await lstat(root);
    if (s.isSymbolicLink() || !s.isDirectory() || (s.mode & 0o077) !== 0)
      throw Error("SECURITY_ARCHIVE_UNSAFE");
    if ((await realpath(root)) !== root) throw Error("SECURITY_ARCHIVE_UNSAFE");
    if (identity) {
      const file = path.join(root, "storage-identity.json");
      try {
        await durableWrite(file, JSON.stringify({ identity }));
        await syncDirectory(root);
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
        if (JSON.parse(await readFile(file, "utf8")).identity !== identity)
          throw Error("SECURITY_ARCHIVE_WRONG_STORAGE");
      }
    }
    if (!allowQuarantine)
      await absent(
        path.join(root, "restore-quarantine.json"),
        "RECOVERY_QUARANTINED",
      );
    await absent(path.join(root, "pending.json"), "SECURITY_ARCHIVE_UNCERTAIN");
  }
  async function acquireWriter() {
    const deadline = performance.now() + writerWaitMs;
    for (;;) {
      try {
        await mkdir(lock, { mode: 0o700 });
        return;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        const remaining = deadline - performance.now();
        if (remaining <= 0) throw Error("SECURITY_ARCHIVE_BUSY_OR_UNCERTAIN");
        // Wait only for the lock. SQL and archive confirmation are never replayed.
        await delay(Math.min(writerPollMs, remaining));
        if (performance.now() >= deadline) throw Error("SECURITY_ARCHIVE_BUSY_OR_UNCERTAIN");
      }
    }
  }
  return {
    ...archive,
    directory: root,
    async exclusive(work) {
      if (context.getStore()) return work();
      await prepare();
      await acquireWriter();
      try {
        await prepare();
        return await context.run(true, work);
      } finally {
        // A SQL/confirmation unknown leaves pending. Never clear it or its lock.
        let pending = false;
        try {
          await lstat(path.join(root, "pending.json"));
          pending = true;
        } catch (e) {
          if (e.code !== "ENOENT") pending = true;
        }
        if (!pending) {
          await (await import("node:fs/promises")).rmdir(lock);
          await syncDirectory(root);
        }
      }
    },
  };
}
