import { validateProduction } from "./production-policy.mjs";
validateProduction(process.env);
await import("../.output/server/index.mjs");
