import { validateProduction } from "./production-policy.mjs";
process.env.NODE_ENV = "production";
validateProduction(process.env);
if (process.env.LEARN_DOCUMENT_PREVIEW === "disabled")
  throw new Error("PREVIEW_WORKER_DISABLED");
await import("../.output/package-worker/preview.mjs");
