import { validateProduction } from "./production-policy.mjs";
process.env.NODE_ENV = "production";
validateProduction(process.env);
await import("../.output/learn-worker/preview.mjs");
