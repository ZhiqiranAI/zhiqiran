import { validateProduction } from "./production-policy.mjs";
import { assertToolNode } from "./runtime-policy.mjs";
assertToolNode();
if (
  process.argv.slice(2).join(" ") !== "--collect" ||
  process.env.TOOL_RETENTION_ENABLED !== "1"
)
  throw Error("TOOL_RETENTION_NOT_AUTHORIZED");
validateProduction(process.env);
const runtime = await import("../.output/worker/index.mjs");
const driver = await runtime.createPostgresDriver(process.env);
try {
  const store = runtime.createToolPersistence(driver, Date.now, {
    requireDocumentQa: true,
    externalReferencesClear: runtime.toolReferenceClearance(
      "real",
      process.env,
    ),
  });
  console.log(JSON.stringify(await runtime.runToolRetention(store)));
} finally {
  await driver.close();
}
