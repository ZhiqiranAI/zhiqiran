import { validateProduction } from "./production-policy.mjs";
// Validate before importing SSR, reading CA files, opening pools or probing SSO.
process.env.NODE_ENV = "production";
validateProduction(process.env);
await import("../.output/server/index.mjs");
