import { validateProduction } from "./production-policy.mjs";
import { assertToolNode } from './runtime-policy.mjs';
assertToolNode();
validateProduction(process.env);
await import("../.output/server/index.mjs");
