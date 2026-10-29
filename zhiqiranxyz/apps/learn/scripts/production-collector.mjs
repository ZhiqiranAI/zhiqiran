import { validateProduction } from "./production-policy.mjs";
process.env.NODE_ENV = "production";
validateProduction(process.env);
if (process.env.LEARN_COLLECTOR_ENABLED !== "true")
  throw new Error("COLLECTOR_NOT_ENABLED");
await import("../.output/package-worker/collector.mjs");
