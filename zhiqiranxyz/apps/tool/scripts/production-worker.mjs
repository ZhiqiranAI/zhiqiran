import { validateProduction } from "./production-policy.mjs";
validateProduction(process.env);
await import("../.output/worker/index.mjs");
