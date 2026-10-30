import { validateProduction } from "./production-policy.mjs";
import { readFile } from "node:fs/promises";
process.env.NODE_ENV = "production";
let service;
try {
  validateProduction(process.env);
  const [command, arg, extra] = process.argv.slice(2);
  if (
    extra ||
    ![
      "inspect",
      "backup",
      "maintenance-once",
      "maintenance-run",
      "restore",
    ].includes(command)
  )
    throw Error("INVALID_OPERATIONS_COMMAND");
  const { createProductionOperations } =
    await import("../.output/package-worker/operations-admin.mjs");
  service = await createProductionOperations();
  if (command === "inspect") {
    if (arg) throw Error("INVALID_OPERATIONS_ARGUMENT");
    console.log(JSON.stringify(await service.inspect()));
  } else if (command === "restore") {
    if (!arg) throw Error("RESTORE_REQUEST_FILE_REQUIRED");
    const bytes = await readFile(arg);
    if (bytes.length > 16384) throw Error("INVALID_RESTORE_REQUEST");
    const request = JSON.parse(bytes);
    if (typeof request.backupId !== "string")
      throw Error("INVALID_RESTORE_REQUEST");
    console.log(
      JSON.stringify(await service.restore(request.backupId, request.approval)),
    );
  } else if (command === "backup") {
    if (arg) throw Error("INVALID_OPERATIONS_ARGUMENT");
    console.log(JSON.stringify(await service.backup()));
  } else {
    const worker = arg ?? process.env.LEARN_OPERATIONS_WORKER_ID;
    if (!worker) throw Error("OPERATIONS_WORKER_ID_REQUIRED");
    if (command === "maintenance-once")
      console.log(JSON.stringify(await service.maintenance(worker)));
    else {
      const controller = new AbortController();
      process.once("SIGTERM", () => controller.abort());
      process.once("SIGINT", () => controller.abort());
      await service.run(worker, controller.signal);
    }
  }
} catch (error) {
  console.error(
    JSON.stringify({
      result: "FAIL_CLOSED",
      code: /^[A-Z0-9_]+$/.test(error.code ?? error.message)
        ? (error.code ?? error.message)
        : "OPERATIONS_FAILED",
    }),
  );
  process.exitCode = 1;
} finally {
  try {
    await service?.close();
  } catch {
    console.error(
      JSON.stringify({
        result: "FAIL_CLOSED",
        code: "OPERATIONS_CLOSE_FAILED",
      }),
    );
    process.exitCode = 1;
  }
}
