import { validateProduction } from "./production-policy.mjs";
import { readFile } from "node:fs/promises";
process.env.NODE_ENV = "production";
validateProduction(process.env);
if (!process.argv[2]) throw new Error("DOCUMENT_REQUEST_FILE_REQUIRED");
const input = await readFile(process.argv[2], "utf8");
if (Buffer.byteLength(input) > 16384) throw new Error("INVALID_DOCUMENT");
const { generateProductionDocument } =
  await import("../.output/package-worker/document.mjs");
console.log(
  JSON.stringify(await generateProductionDocument(JSON.parse(input))),
);
