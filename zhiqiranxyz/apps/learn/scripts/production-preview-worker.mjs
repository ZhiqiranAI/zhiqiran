import { validateProduction } from "./production-policy.mjs";
if (process.env.LEARN_FILE_PREVIEW_DISABLED === "true")
  throw new Error("FILE_PREVIEW_DISABLED");
process.env.NODE_ENV = "production";
validateProduction(process.env);
await import("../.output/package-worker/preview.mjs");
