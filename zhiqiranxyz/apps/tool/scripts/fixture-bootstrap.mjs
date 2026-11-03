import { createHash } from "node:crypto";
// Imported only by the guarded F launcher. No env file or real credential read.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("TOOL_FIXTURE_BOOTSTRAP_REFUSED");
let db;
globalThis.__toolFixtureDriver = async () => {
  db ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const folder =
      process.env.TOOL_FIXTURE_DIRECTORY ??
      fileURLToPath(new URL("../.artifacts/development-db", import.meta.url));
    await mkdir(folder, { recursive: true });
    const sources = await Promise.all(
      [
        new URL(
          "../../../packages/ai-execution/db/001-execution.sql",
          import.meta.url,
        ),
        new URL("../db/forward/001-tool-runtime.sql", import.meta.url),
        new URL("../db/forward/002-control-lifecycle.sql", import.meta.url),
        new URL("../db/forward/003-engine-history.sql", import.meta.url),
        new URL("../db/forward/004-prompt-comparisons.sql", import.meta.url),
        new URL("../db/forward/005-prompt-assets.sql",import.meta.url),
        new URL("./fixture-seed.sql", import.meta.url),
        new URL("./fixture-seed-03.sql", import.meta.url),
        new URL("../db/forward/006-document-qa.sql", import.meta.url),
        new URL("./fixture-seed-qa.sql", import.meta.url),
        new URL("../db/forward/007-evidence-versions.sql",import.meta.url),
        new URL("../db/forward/008-identity-lifecycle.sql",import.meta.url),
      ].map((u) => readFile(u, "utf8")),
    );
    const sourceDigest = createHash("sha256")
      .update(sources.join("\n"))
      .digest("hex");
    let recorded;
    try {
      recorded = JSON.parse(
        await readFile(path.join(folder, "fixture-schema.json"), "utf8"),
      );
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    if (recorded && recorded.sourceDigest !== sourceDigest)
      throw Error("TOOL_FIXTURE_SCHEMA_REVIEW_REQUIRED");
    const pg = new PGlite(path.resolve(folder));
    await pg.waitReady;
    if (
      !(await pg.query("SELECT to_regclass('public.xyz_ai_control') name"))
        .rows[0].name
    ) {
      await pg.exec(
        await readFile(
          new URL(
            "../../../packages/ai-execution/db/001-execution.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      await pg.exec(
        await readFile(
          new URL("../db/forward/001-tool-runtime.sql", import.meta.url),
          "utf8",
        ),
      );
      await pg.exec(
        await readFile(
          new URL("../db/forward/002-control-lifecycle.sql", import.meta.url),
          "utf8",
        ),
      );
      await pg.exec(
        await readFile(
          new URL("../db/forward/003-engine-history.sql", import.meta.url),
          "utf8",
        ),
      );
      await pg.exec(
        await readFile(
          new URL("../db/forward/004-prompt-comparisons.sql", import.meta.url),
          "utf8",
        ),
      );
      await pg.exec(await readFile(new URL('../db/forward/005-prompt-assets.sql',import.meta.url),'utf8'));
      await pg.exec(
        await readFile(new URL("./fixture-seed.sql", import.meta.url), "utf8"),
      );
      await pg.exec(
        await readFile(
          new URL("./fixture-seed-03.sql", import.meta.url),
          "utf8",
        ),
      );
      await pg.exec(sources.at(-4));
      await pg.exec(sources.at(-3));
      await pg.exec(sources.at(-2));
      await pg.exec(sources.at(-1));
    } else if (!recorded) {
      await pg.close();
      throw Error("TOOL_FIXTURE_SCHEMA_REVIEW_REQUIRED");
    }
    await pg.syncToFs();
    await writeFile(
      path.join(folder, "fixture-schema.json"),
      JSON.stringify({ sourceDigest }) + "\n",
    );
    return pg;
  })();
  const pg = await db;
  return {
    transaction: (work) =>
      pg.transaction((c) => work({ query: (s, p = []) => c.query(s, p) })),
    close: () => pg.close(),
    sync: () => pg.syncToFs(),
  };
};
